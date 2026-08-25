# Product Brief

## Goal

Turn a brand owner's strategic directive into an auditable brand decision flow: evaluate brand fit, form a master brief, route focused work to marketing, communication, and design, validate claims and boundaries, then produce an executive summary deck for human approval.

## MVP demonstration flow

```text
User requirement
  -> Lead agent: clarify, form master brief, delegate
  -> Lead / Orchestrator: assign bounded work to specialists
  -> Specialist agents in parallel: marketing | communication | design
  -> Lead / Orchestrator: collect results and submit the package to Governance
  -> Governance agent: validate claims and policy boundaries
  -> Lead / Orchestrator: route targeted revisions until approved or the three-review limit
  -> Human: answer targeted questions when owner input is required
  -> Lead / Orchestrator: resume from the answer, then synthesize after Governance approval
  -> Human: approve or request revision
```

The workflow pauses when it needs owner input instead of presenting a non-approved result as final. The CEO observes the entire trace in the UI: decomposition, context slices, typed Lead handoffs, streamed intermediate outputs, validation, revision attempts, targeted questions, and final result. Specialists never communicate directly.

The marketing-team roles below are an illustrative scenario for the demo. The orchestration pattern must remain independent of those roles.

## Demo agent responsibilities

| Agent | Responsibility | Output |
| --- | --- | --- |
| Lead / Orchestrator | Task decomposition, context routing, handoffs, revision routing, final synthesis | Master brief, handoff trail, and executive summary |
| Marketing | Product value, audience, market positioning | Campaign brief, CEPs, competitive analysis |
| Communication | Verbal identity, voice, story | Key messages, copy, content audit |
| Design | Visual direction and touchpoint rules | Visual brief, layout direction |
| Governance | Evidence, claims, policy, and category checks | Approval or requested changes |

## Product principles

- Keep the user in one chat, while showing delegated work and status.
- Preserve the master brief and each agent's evidence trail.
- Route all specialist assignments and results through the Lead / Orchestrator.
- Do not present a final deliverable as approved until governance and a human approve it.
- Ask the human only for facts, preferences, evidence, or business decisions that the agents cannot infer.
- Make delegation, context slices, validation, and synthesis visible in the chat.

## First release boundary

The first release should support a free-form chat, one fixed demonstration team, visible delegated steps, streamed status, and an automatic final summary. Configurable teams, persistence, sign-in, external actions, and production governance are out of scope.

## Runtime decision

- Audience: CEO demonstration.
- User experience: single-user chat.
- Model routing: local 9Router instance.
- Completion: automatic after governance validation.
- Required before live use: 9Router endpoint, API key, and selected model/combo.
