# cf_ai_edge_memory_chat

An original Cloudflare-native AI chat app that satisfies the optional assignment:

- **LLM**: Workers AI using **@cf/meta/llama-3.3-70b-instruct-fp8-fast**  
- **Workflow/coordination**: Cloudflare **Workflows** summarizer
- **User input**: Browser chat UI served by the Worker
- **Memory/state**: **Durable Object** per session, storing chat history and rolling summaries

> Repo name is prefixed with `cf_ai_` as required.

## Demo

🚀 **Live Demo**: [https://cf_ai_edge_memory_chat.saroj-baruah123.workers.dev/](https://cf_ai_edge_memory_chat.saroj-baruah123.workers.dev/)

Local dev works out of the box as well.

## Architecture

```
Browser (index.html) ──> Worker /api/chat ──> Workers AI (Llama 3.3)
                         │
                         ├─> Durable Object (SessionDO) for chat history + summaries
                         └─> Workflows (SummaryWorkflow) for background rolling summaries
```

## Quick start

1) Install prerequisites
- Node 18+
- `npm i -g wrangler` or use `npx wrangler`
- Cloudflare account and `npx wrangler login`

2) Install
```bash
npm install
```

3) Run locally
```bash
npx wrangler dev
```

4) Deploy
```bash
npx wrangler deploy
```

## What this app demonstrates

- Calling Workers AI with `env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages })`
- Storing and retrieving conversation memory in a Durable Object
- Triggering a Workflow to summarize long chats in the background

## Configuration

- `wrangler.jsonc` already includes `ai` binding, Durable Object bindings with migrations, and a Workflow binding.
- No 3rd party keys are required for the core flow.

## Originality

All code and docs here are written from scratch for this submission.
