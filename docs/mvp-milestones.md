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

## M5 — Lead brand-fit brief

Make the lead explicitly assess brand fit and return a structured master brief containing the objective, audience, positioning, constraints, success criteria, and one delegated task for each specialist.

**Ship:** The trace shows the brand-fit decision and the exact task contract passed to Marketing, Communication, and Design.

**Check:** Submit the sample request and confirm the lead output contains all required brief fields and three specialist tasks.

## M6 — Specialist deliverable contracts

Give each specialist a small, explicit output contract: Marketing returns a campaign brief, CEP, and three forces; Communication returns key messages, copy, and an audit; Design returns a visual brief, master layout, look, and touchpoint rules.

**Ship:** Each specialist card displays its assigned context and required deliverables, with no work delegated to another specialist.

**Check:** Run the sample and confirm each output contains its required headings and its prompt contains only the master brief plus its assigned slice.

## M7 — Structured governance gate

Have Governance return a structured decision with Fact-vs-Claim tagging, proof-system checks, language policy, category codes, touchpoint types, and revision notes.

**Ship:** Synthesis cannot be marked approved when Governance rejects or requests changes.

**Check:** Run one clean sample and one sample containing an unsupported claim; confirm the first passes and the second produces visible revision notes without an approved result.

## M8 — Executive summary deck

Change synthesis from a generic final response into a compact executive summary deck with sections for decision, rationale, specialist recommendations, risks, governance notes, and next actions.

**Ship:** The final card renders a stable, executive-readable deck structure while preserving caveats and governance status.

**Check:** Submit the sample request and confirm all required sections appear in the synthesis output.

## M9 — Human approval loop

Add explicit Approve and Request revision actions after synthesis. Keep the result pending until the human approves; a revision request must be visible in the trace and prevent an approved state.

**Ship:** The complete target flow ends in a clear human decision rather than an automatically approved deliverable.

**Check:** Approve once and confirm the status changes to approved; run again and request revision, then confirm the status changes to revision requested.

## M10 — Lead-orchestrated agent collaboration

Make the Lead the visible hub for every assignment, specialist result, governance review, and targeted revision loop. Run independent specialists concurrently after the Lead creates the master brief.

**Ship:** The trace shows typed handoffs, concurrent specialist work, retained revision attempts, and no specialist-to-specialist communication.

**Check:** Run a revision sample and confirm only Governance-named specialists rerun until Governance approves or three reviews have completed; confirm the handoff timeline routes every specialist exchange through the Lead.

## M11 — Human clarification and resumable approval

Pause the workflow when Governance needs owner facts, preferences, evidence, or decisions. Collect the human response in chat, resume from the in-session checkpoint, and submit the revised package to Governance again.

**Ship:** A rejected package either repairs itself through targeted specialist work or asks the human concrete questions; it never ends with a dead-end revision deck.

**Check:** Run a sample that needs owner input, submit a response, and confirm the workflow resumes to an approved executive summary that still requires human approval.

## Not in this MVP

Authentication, persistence, configurable teams, parallel execution, external tools, and production deployment.
