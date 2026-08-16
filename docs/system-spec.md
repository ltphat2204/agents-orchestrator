# System Specification

## Purpose

Provide a single-user chat demo that turns a free-form requirement into a visible, sequential multi-agent workflow. The system proves delegation, isolated context, governance, and synthesis; it is not a production agent platform.

## Components

| Component | Responsibility |
| --- | --- |
| Chat UI | Collect a requirement and render each streamed orchestration event. |
| Orchestrator API | Creates the master brief, runs agents in order, emits trace events, and handles failures. |
| Agent runner | Calls 9Router with one role prompt and its assigned context. |
| 9Router | Local OpenAI-compatible model gateway. |
| Model | `oc/deepseek-v4-flash-free` for all MVP agent calls. |

## Workflow

1. The user submits a free-form requirement.
2. The lead agent returns a master brief and delegated tasks.
3. Marketing, communication, and design agents run sequentially with their own context slice plus the master brief.
4. Governance receives the brief and specialist outputs, then returns approval or revision notes.
5. The lead agent synthesizes the approved result or incorporates governance notes.
6. The API streams each stage's prompt, status, output, duration, and failure state to the chat UI.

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

    loop Marketing, communication, design
        API->>Router: Specialist prompt + context slice
        Router->>Model: Generate specialist output
        Model-->>Router: Output
        Router-->>API: Specialist output
        API-->>UI: Event: specialist complete
    end

    API->>Router: Governance prompt + all outputs
    Router->>Model: Validate result
    Model-->>Router: Approval or revision notes
    Router-->>API: Governance result
    API-->>UI: Event: governance complete

    API->>Router: Synthesis prompt + validated outputs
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

Response: a streamed sequence of JSON events.

```json
{
  "stage": "marketing",
  "status": "complete",
  "prompt": "...",
  "output": "...",
  "durationMs": 1200
}
```

`stage` is one of `lead`, `marketing`, `communication`, `design`, `governance`, or `synthesis`. `status` is `started`, `complete`, or `failed`.

## Constraints

- The browser never receives the 9Router API key.
- The API reads `NINE_ROUTER_API_KEY`, `NINE_ROUTER_BASE_URL`, and `NINE_ROUTER_MODEL` only from the server environment.
- Agent calls are sequential in the MVP so the trace is easy to follow and reproduce.
- No user accounts, persistence, or external tools.
