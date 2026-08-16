# Agents Orchestrator

A Next.js demo that renders a trace-first, six-stage orchestration workflow. The existing server-side 9Router chat route is ready for the live model connection in M2.

## Run locally

1. Install and start the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Submit a requirement to render the fixed Lead → Marketing → Communication → Design → Governance → Synthesis trace. Live 9Router calls are reserved for M2.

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
