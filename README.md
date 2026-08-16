# Agents Orchestrator

A Next.js chat foundation connected to a local 9Router OpenAI-compatible endpoint. The multi-agent orchestration flow can be added on top of the existing server-side chat route.

## Run locally

1. Start 9Router at `http://localhost:20128/v1`.
2. Copy `.env.example` to `.env.local` and set `NINE_ROUTER_API_KEY`.
3. Install and start the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The browser talks to `POST /api/chat`; the 9Router URL, model, and API key stay server-side. The current model defaults to `oc/deepseek-v4-flash-free`.

## Checks

```bash
npm run lint
npm run build
```

## Project structure

- `src/app/page.tsx` — chat entry point
- `src/components/chat.tsx` — streaming chat UI
- `src/app/api/chat/route.ts` — server-only 9Router connection
- `src/components/ui/button.tsx` — shadcn/ui Button
- `docs/` — orchestration product and MVP specifications
