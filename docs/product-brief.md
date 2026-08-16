# Product Brief

## Goal

Demonstrate a reliable multi-agent orchestration technique: decompose a user requirement, give each subagent only the relevant context, validate their work, and synthesize a traceable final answer.

## MVP demonstration flow

```text
User requirement
  -> Lead agent: clarify, form master brief, delegate
  -> Specialist agents: marketing | communication | design
  -> Governance agent: validate claims and policy boundaries
  -> Lead agent: synthesize executive summary
  -> Human: approve or request revision
```

The workflow completes automatically after governance validation. The CEO observes the entire trace in the UI: decomposition, context slices, agent prompts, streamed intermediate outputs, validation, and final result.

The marketing-team roles below are an illustrative scenario for the demo. The orchestration pattern must remain independent of those roles.

## Demo agent responsibilities

| Agent | Responsibility | Output |
| --- | --- | --- |
| Lead | Task decomposition, context routing, final synthesis | Master brief and executive summary |
| Marketing | Product value, audience, market positioning | Campaign brief, CEPs, competitive analysis |
| Communication | Verbal identity, voice, story | Key messages, copy, content audit |
| Design | Visual direction and touchpoint rules | Visual brief, layout direction |
| Governance | Evidence, claims, policy, and category checks | Approval or requested changes |

## Product principles

- Keep the user in one chat, while showing delegated work and status.
- Preserve the master brief and each agent's evidence trail.
- Do not present a final deliverable as approved until governance and a human approve it.
- Make delegation, context slices, validation, and synthesis visible in the chat.

## First release boundary

The first release should support a free-form chat, one fixed demonstration team, visible delegated steps, streamed status, and an automatic final summary. Configurable teams, persistence, sign-in, external actions, and production governance are out of scope.

## Runtime decision

- Audience: CEO demonstration.
- User experience: single-user chat.
- Model routing: local 9Router instance.
- Completion: automatic after governance validation.
- Required before live use: 9Router endpoint, API key, and selected model/combo.
