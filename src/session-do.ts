// src/session-do.ts
import type { Env } from "./index";

export class SessionDO {
  state: DurableObjectState;
  storage: DurableObjectStorage;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.storage = state.storage;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/append") && req.method === "POST") {
      const msg = await req.json<{ role: "user" | "assistant", content: string }>();
      const arr = (await this.storage.get<{role:string, content:string}[]>("messages")) || [];
      arr.push({ role: msg.role, content: msg.content });
      await this.storage.put("messages", arr);
      return new Response("ok");
    }

    if (url.pathname.endsWith("/history")) {
      const limit = Number(new URL(req.url).searchParams.get("limit") || "50");
      const arr = (await this.storage.get<{role:string, content:string}[]>("messages")) || [];
      const start = Math.max(0, arr.length - limit);
      return Response.json({ messages: arr.slice(start) });
    }

    if (url.pathname.endsWith("/summary") && req.method === "POST") {
      const { summary } = await req.json<{ summary: string }>();
      await this.storage.put("summary", summary);
      return new Response("ok");
    }

    if (url.pathname.endsWith("/summary") && req.method === "GET") {
      const summary = (await this.storage.get<string>("summary")) || "";
      return Response.json({ summary });
    }

    return new Response("not found", { status: 404 });
  }
}
