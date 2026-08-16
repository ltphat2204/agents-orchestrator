# MVP Milestones

Each milestone is independently demoable. Ship in order and stop after any milestone if it already proves the orchestration technique.

## M1 — Trace-first chat shell

Build a single-page chat UI that accepts a free-form requirement and renders a fixed six-stage orchestration trace: lead, marketing, communication, design, governance, synthesis.

**Ship:** CEO can enter a requirement and see every step, prompt, context slice, and status in one screen.

**Check:** Submit a sample request and confirm all six stages render in the intended order.

## M2 — Live single-agent connection

Call 9Router from a server-only route using `oc/deepseek-v4-flash-free`. Return one streamed lead-agent response to the chat.

**Ship:** The demo uses the configured model without exposing credentials to the browser.

**Check:** Submit a request; confirm a response streams and browser source/network payloads contain no API key.

## M3 — Sequential orchestration

Replace the fixed trace with real calls: lead creates a master brief, three specialists receive context slices, governance validates their outputs, then lead synthesizes the final result.

**Ship:** One free-form request produces a complete, traceable multi-agent result.

**Check:** Submit a request and confirm every specialist prompt includes only its assigned context slice; confirm synthesis uses all validated outputs.

## M4 — CEO-ready demo flow

Make the trace easy to inspect: collapsible agent cards, durations, errors, prompts, outputs, and a clear final summary. Add one replayable sample requirement.

**Ship:** A CEO can understand the team workflow without technical explanation.

**Check:** Run the sample from a fresh browser session; every stage completes or displays a useful failure state.

## Not in this MVP

Authentication, persistence, configurable teams, parallel execution, external tools, and production deployment.
