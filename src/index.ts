// src/index.ts
// Minimal Worker that serves a chat UI and an /api/chat endpoint with memory in Durable Objects.
// LLM: Workers AI @cf/meta/llama-3.3-70b-instruct-fp8-fast
// Workflow: SummaryWorkflow to roll up long histories
// State: SessionDO

import { SessionDO } from "./session-do";
import { SummaryWorkflow } from "./workflows/summary";

export { SessionDO, SummaryWorkflow };

export interface Env {
  AI: Ai;
  SESSIONS: DurableObjectNamespace;
  SUMMARY: Workflow;
}

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

function html() {
  return `<!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>cf_ai_edge_memory_chat</title>
    <style>
      body{font-family:system-ui,Segoe UI,Arial,sans-serif;margin:0;padding:24px;max-width:820px}
      h1{margin:0 0 8px 0}
      #chat{border:1px solid #ddd;border-radius:8px;padding:12px;height:420px;overflow:auto;white-space:pre-wrap}
      .msg-user{color:#0b60d1}
      .msg-assistant{color:#333}
      footer{margin-top:12px;font-size:12px;color:#666}
      input,button{font-size:16px}
      #row{display:flex;gap:8px;margin-top:8px}
      #row input{flex:1;padding:8px;border-radius:6px;border:1px solid #ccc}
      #row button{padding:8px 12px;border-radius:6px;border:1px solid #0b60d1;background:#0b60d1;color:white;cursor:pointer}
    </style>
  </head>
  <body>
    <h1>Edge Memory Chat</h1>
    <div id="chat"></div>
    <div id="row">
      <input id="text" placeholder="Type a message and hit Enter"/>
      <button id="send">Send</button>
    </div>
    <footer>
      LLM: @cf/meta/llama-3.3-70b-instruct-fp8-fast &middot;
      Memory: Durable Object &middot;
      Background: Workflows summary
    </footer>
    <script type="module">
      const chat = document.getElementById('chat');
      const input = document.getElementById('text');
      const btn = document.getElementById('send');
      const sessionKey = localStorage.getItem('sessionKey') || crypto.randomUUID();
      localStorage.setItem('sessionKey', sessionKey);

      function append(role, text){
        const div = document.createElement('div');
        div.className = role === 'user' ? 'msg-user' : 'msg-assistant';
        div.textContent = (role === 'user' ? 'You: ' : 'AI: ') + text;
        chat.appendChild(div);
        chat.scrollTop = chat.scrollHeight;
      }

      async function loadHistory(){
        const r = await fetch('/api/history?session=' + sessionKey);
        const j = await r.json();
        for(const m of j.messages) append(m.role, m.content);
      }
      await loadHistory();

      async function send(){
        const text = input.value.trim();
        if(!text) return;
        input.value = '';
        append('user', text);
        const r = await fetch('/api/chat?session=' + sessionKey, {
          method:'POST', headers:{'content-type':'application/json'},
          body: JSON.stringify({ message: text })
        });
        const j = await r.json();
        append('assistant', j.reply);
      }
      btn.onclick = send;
      input.addEventListener('keydown', e => { if(e.key === 'Enter') send(); });
    </script>
  </body>
  </html>`;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/") return new Response(html(), { headers: { "content-type":"text/html; charset=utf-8" }});

    if (url.pathname === "/api/history") {
      const session = url.searchParams.get("session") ?? "default";
      const stub = env.SESSIONS.get(env.SESSIONS.idFromName(session));
      const r = await stub.fetch("https://do/history");
      return r;
    }

    if (url.pathname === "/api/chat" && req.method === "POST") {
      const session = url.searchParams.get("session") ?? "default";
      const input = await req.json<{ message: string }>();
      const stub = env.SESSIONS.get(env.SESSIONS.idFromName(session));

      // 1) Save user message
      await stub.fetch("https://do/append", { method:"POST", body: JSON.stringify({ role:"user", content: input.message }) });

      // 2) Pull recent context
      const histRes = await stub.fetch("https://do/history?limit=12");
      const histJson = await histRes.json<{ messages: {role:string, content:string}[] }>();

      const system = { role: "system", content: "You are a helpful, concise assistant. Keep replies brief." };
      const messages = [system, ...histJson.messages, { role:"user", content: input.message }];

      // 3) Call Workers AI
      const result = await env.AI.run(MODEL, { messages });
      const reply = result?.response ?? (typeof result === "string" ? result : JSON.stringify(result));

      // 4) Save assistant reply
      await stub.fetch("https://do/append", { method:"POST", body: JSON.stringify({ role:"assistant", content: reply }) });

      // 5) Kick off summary workflow every N messages
      const count = histJson.messages.length + 1;
      if (count % 8 === 0) {
        // fire and forget
        ctx.waitUntil(env.SUMMARY.start({ sessionId: session }).catch(()=>{}));
      }

      return Response.json({ reply });
    }

    return new Response("Not found", { status: 404 });
  }
} satisfies ExportedHandler<Env>;
