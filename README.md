# Agents Orchestrator

A Next.js demo that renders a trace-first, six-stage orchestration workflow through a server-side 9Router connection.

## Run locally

1. Install and start the app:

```bash
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

Submit a requirement to run the Lead → Marketing → Communication → Design → Governance → Synthesis workflow. The browser receives streamed stage events; the 9Router credentials stay on the server.

## Checks

```bash
bun run lint
bun run build
```

## Project structure

- `src/app/page.tsx` — chat entry point
- `src/components/chat.tsx` — streaming chat UI
- `src/app/api/orchestrate/route.ts` — server-only sequential orchestration
- `src/components/ui/button.tsx` — shadcn/ui Button
- `docs/` — orchestration product and MVP specifications
