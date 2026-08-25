# System Specification

## Purpose

Provide a single-user chat demo that turns a free-form requirement into a visible, Lead-orchestrated multi-agent workflow. The system proves delegation, isolated context, governance, and synthesis; it is not a production agent platform.

## Components

| Component | Responsibility |
| --- | --- |
| Chat UI | Collect a requirement and render each streamed orchestration event. |
| Orchestrator API | Runs the Lead-led workflow, emits stage and handoff events, and isolates specialist failures. |
| Agent runner | Calls 9Router with one role prompt and its assigned context. |
| 9Router | Local OpenAI-compatible model gateway. |
| Model | `oc/deepseek-v4-flash-free` for all MVP agent calls. |

## Workflow

1. The user submits a free-form requirement.
2. The lead agent returns a master brief and delegated tasks.
3. The Lead emits an assignment handoff to Marketing, Communication, and Design; the three specialists run concurrently with only their own context slice plus the master brief.
4. Each specialist returns its result to the Lead, which submits the collected package to Governance.
5. Governance returns approval, agent-owned revision assignments, and any required human questions.
6. The Lead reruns only named specialists for up to three reviews. If owner input is required, work repeats, or no specialist can resolve the blocker, the API emits an in-session checkpoint and pauses.
7. The user supplies a description or decision; the Lead updates the brief, reruns only impacted specialists, and begins a fresh three-review cycle.
8. The Lead synthesizes only a Governance-approved package. The user then approves it or requests another governed revision.
9. The API streams each stage's prompt, status, output, duration, handoff, pause, and approval-ready events to the chat UI.

## Sequence Diagram

```mermaid
sequenceDiagram
    actor CEO
    participant UI as Chat UI
    participant API as Orchestrator API
    participant Router as 9Router
    participant Model as DeepSeek V4 Flash

    CEO->>UI: Submit requirement
    UI->>API: POST /api/orchestrate
    API->>Router: Lead prompt + requirement
    Router->>Model: Generate master brief
    Model-->>Router: Brief and task plan
    Router-->>API: Lead output
    API-->>UI: Event: lead complete

    par Marketing, communication, design
        API->>Router: Specialist prompt + Lead assignment + context slice
        Router->>Model: Generate specialist output
        Model-->>Router: Output
        Router-->>API: Specialist output
        API-->>UI: Event: specialist complete
    and
        API->>Router: Specialist prompt + Lead assignment + context slice
    and
        API->>Router: Specialist prompt + Lead assignment + context slice
    end

    API->>Router: Governance prompt + Lead-collected outputs
    Router->>Model: Validate result
    Model-->>Router: Approval or revision notes
    Router-->>API: Governance result
    API-->>UI: Event: governance complete

    API->>Router: Lead synthesis prompt + validated outputs
    Router->>Model: Generate final response
    Model-->>Router: Executive summary
    Router-->>API: Final response
    API-->>UI: Event: final complete
```

## API Contract

`POST /api/orchestrate`

Request:

```json
{ "requirement": "Launch product X in Q3" }
```

Resume request:

```json
{
  "requirement": "Launch product X in Q3",
  "feedback": "Use the audited encryption report as the launch proof.",
  "checkpoint": { "masterBrief": "...", "specialistOutputs": { "marketing": "...", "communication": "...", "design": "..." }, "governanceOutput": "...", "attempts": { "lead": 2, "marketing": 1, "communication": 1, "design": 1, "governance": 1, "synthesis": 0 } }
}
```

Response: a streamed sequence of NDJSON stage and handoff events.

```json
{
  "eventType": "stage",
  "stage": "marketing",
  "status": "complete",
  "attempt": 1,
  "prompt": "...",
  "output": "...",
  "durationMs": 1200
}
```

```json
{
  "eventType": "handoff",
  "from": "lead",
  "to": "marketing",
  "kind": "assignment",
  "attempt": 1,
  "message": "Lead assigned this specialist's bounded deliverable."
}
```

`stage` is one of `lead`, `marketing`, `communication`, `design`, `governance`, or `synthesis`. `status` is `started`, `streaming`, `complete`, or `failed`. Handoff `kind` is `assignment`, `result`, or `revision`.

When input is needed, the stream emits an `input_required` event with Lead-authored questions and a checkpoint. When Governance approves and synthesis completes, it emits `approval_ready` with a checkpoint for a possible human-requested revision.

## Constraints

- The browser never receives the 9Router API key.
- The API reads `NINE_ROUTER_API_KEY`, `NINE_ROUTER_BASE_URL`, and `NINE_ROUTER_MODEL` only from the server environment.
- The three independent specialist calls run concurrently; all other workflow stages remain ordered.
- Specialists never communicate directly. The Lead owns every assignment, result handoff, and revision route.
- The revision loop stops on approval, no assigned specialists, repeated revision instructions, or after three Governance reviews. Any unresolved result pauses for human input; it is not synthesized as a final deliverable.
- Checkpoints exist only in browser memory for the current session. A refreshed page starts a new workflow.
- A specialist failure is passed to Governance as unavailable work without cancelling siblings. Lead or Governance failure ends the run without an approvable result.
- No user accounts, persistence, or external tools.
