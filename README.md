# Agents Orchestrator

A chat application that demonstrates multi-agent orchestration: a lead agent decomposes a requirement, delegates focused work, validates results, and synthesizes the answer.

The supplied marketing-team structure is the demonstration flow, not the product boundary:

1. A lead agent clarifies the request, creates a master brief, and delegates work.
2. Marketing, communication, and design agents work from focused context slices.
3. A governance agent validates claims and policy boundaries.
4. The lead agent synthesizes an executive summary for human approval.

## Status

Single-user CEO demo. The UI is a free-form chat that automatically runs the full workflow and exposes the plan, prompts, intermediate outputs, validation, and final synthesis.

## Model runtime

The demo will call a local 9Router instance through its OpenAI-compatible endpoint. Before the live implementation can run, start 9Router and provide the API key it issues. The local endpoint and credentials must stay server-side.

## Documentation

- [Product brief](docs/product-brief.md)
- [MVP milestones](docs/mvp-milestones.md)
- [System specification](docs/system-spec.md)
- [Open questions](docs/open-questions.md)

## Next step

Answer the questions in `docs/open-questions.md`; the answers will define the first usable chat flow and the smallest appropriate technical stack.
