// src/workflows/summary.ts
// Minimal Workflow that summarizes a session history and stores a rolling summary.
import type { Env } from "../index";

export class SummaryWorkflow {
  async run(event: any, step: WorkflowStep, env: Env) {
    const sessionId = event.params.sessionId as string;
    const stub = env.SESSIONS.get(env.SESSIONS.idFromName(sessionId));

    // Pull a larger context window for summary
    const histRes = await step.do("load history", async () => {
      const r = await stub.fetch("https://do/history?limit=60");
      return await r.json();
    });

    const messages = histRes.messages as { role: string, content: string }[];
    const prompt = [
      { role:"system", content: "Summarize the conversation into a crisp brief. Keep it under 150 words and include action items if present." },
      { role:"user", content: messages.map(m => `${m.role}: ${m.content}`).join("\n") }
    ];

    const summary = await step.do("call LLM", async () => {
      const r = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: prompt });
      return r?.response ?? JSON.stringify(r);
    });

    await step.do("save summary", async () => {
      await stub.fetch("https://do/summary", { method:"POST", body: JSON.stringify({ summary }) });
      return "ok";
    });
  }
}
