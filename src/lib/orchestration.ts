export type SpecialistId = "marketing" | "communication" | "design";
export type StageId = "lead" | SpecialistId | "governance" | "synthesis";
export type ActorId = StageId;
export type StageStatus = "started" | "streaming" | "complete" | "failed";
export type GovernanceDecision = "approved" | "needs_revision" | "rejected";
export type StageAttempts = Record<StageId, number>;

export type WorkflowCheckpoint = {
  masterBrief: string;
  specialistOutputs: Record<SpecialistId, string>;
  governanceOutput: string;
  attempts: StageAttempts;
};

export type StageEvent = {
  eventType: "stage";
  stage: StageId;
  status: StageStatus;
  attempt: number;
  prompt: string;
  systemPrompt?: string;
  output?: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
};

export type HandoffEvent = {
  eventType: "handoff";
  from: ActorId;
  to: ActorId;
  kind: "assignment" | "result" | "revision";
  message: string;
  attempt: number;
};

export type InputRequiredEvent = {
  eventType: "input_required";
  questions: string[];
  checkpoint: WorkflowCheckpoint;
};

export type ApprovalReadyEvent = {
  eventType: "approval_ready";
  checkpoint: WorkflowCheckpoint;
};

export type OrchestrationEvent = StageEvent | HandoffEvent | InputRequiredEvent | ApprovalReadyEvent;

export type AgentRunner = (input: {
  stage: StageId;
  prompt: string;
  systemPrompt: string;
  onDelta: (delta: string) => void;
}) => Promise<string>;

type WorkflowState = WorkflowCheckpoint;

const specialistSlices = {
  marketing: { context: "Audience, value proposition, market positioning, and competitive framing.", contract: "# Campaign brief\n# CEP\n# Three forces" },
  communication: { context: "Verbal identity, voice, story, key messages, and content direction.", contract: "# Key messages\n# Copy\n# Content audit" },
  design: { context: "Visual direction, layout principles, and priority touchpoints.", contract: "# Visual brief\n# Master layout\n# Look\n# Touchpoint rules" },
} as const;

const specialists = Object.keys(specialistSlices) as SpecialistId[];
const maxGovernanceReviews = 3;
const systemPrompt = "You are one stage in a lead-orchestrated multi-agent workflow. Be specific, concise, and label assumptions.";
const leadSystemPrompt = "You are the Lead / Orchestrator. Own delegation, handoffs, revision routing, human clarification, and final synthesis. Be specific, concise, and label assumptions.";

function emptyAttempts(): StageAttempts {
  return { lead: 0, marketing: 0, communication: 0, design: 0, governance: 0, synthesis: 0 };
}

function elapsedSeconds(startedAt: number) {
  return Math.round((Date.now() - startedAt) / 100) / 10;
}

function parseGovernanceDecision(output: string): GovernanceDecision {
  const decision = output.match(/decision\s*:\s*(approved|needs[_ -]revision|rejected)/i)?.[1].toLowerCase();
  if (decision === "approved") return "approved";
  if (decision === "rejected") return "rejected";
  return "needs_revision";
}

function assignedSpecialists(output: string) {
  return specialists.filter((stage) => {
    const line = output.match(new RegExp(`^\\s*${stage}\\s*:\\s*(.+)$`, "im"))?.[1].trim();
    return line && !/^none\b/i.test(line) && !/^not required\b/i.test(line);
  });
}

function assignmentNotes(output: string, targets: SpecialistId[]) {
  return Object.fromEntries(targets.map((stage) => [stage, output.match(new RegExp(`^\\s*${stage}\\s*:\\s*(.+)$`, "im"))?.[1].trim() ?? "Address the Lead's request."])) as Partial<Record<SpecialistId, string>>;
}

function governanceQuestions(output: string) {
  const section = output.match(/# Human input required\s*\n([\s\S]*?)(?=\n# |$)/i)?.[1] ?? "";
  if (!/decision\s*:\s*yes/i.test(section)) return [];
  return section.split("\n").map((line) => line.replace(/^\s*[-*]\s*/, "").trim()).filter((line) => line && !/^decision\s*:/i.test(line) && !/^questions\s*:/i.test(line));
}

function specialistMasterBrief(masterBrief: string) {
  return masterBrief.split(/^# Delegated task contracts\s*$/im)[0].trim();
}

function delegatedTask(masterBrief: string, stage: SpecialistId) {
  const contracts = masterBrief.match(/# Delegated task contracts\s*\n([\s\S]*)/i)?.[1] ?? "";
  const task = contracts.split(/^##\s+/m).find((section) => new RegExp(`^${stage}\\b`, "i").test(section));
  return task?.replace(new RegExp(`^${stage}\\b\\s*`, "i"), "").trim() || "Complete your stated deliverable contract.";
}

function specialistPrompt(stage: SpecialistId, masterBrief: string, revisionNote?: string) {
  const revision = revisionNote ? `\n\nLead revision request:\n${revisionNote}\nRevise only this specialist deliverable.` : "";
  return `Use only the master brief, your delegated task, and your assigned context slice. Do not solve another specialist's work or delegate work. Return exactly these headings:\n${specialistSlices[stage].contract}\n\nMaster brief:\n${specialistMasterBrief(masterBrief)}\n\nYour delegated task:\n${delegatedTask(masterBrief, stage)}\n\nAssigned context slice:\n${specialistSlices[stage].context}${revision}`;
}

function governancePrompt(state: WorkflowState) {
  return `Validate the master brief and all specialist outputs. Return exactly these headings:\n\n# Governance decision\nDecision: APPROVED, NEEDS_REVISION, or REJECTED\n\n# Fact-vs-Claim tagging\nTag material statements as FACT, CLAIM, or ASSUMPTION.\n\n# Proof-system checks\nList evidence required for each material claim.\n\n# Language policy\nList language that must be kept, softened, or removed.\n\n# Category codes\nList applicable category codes or NONE.\n\n# Touchpoint types\nList affected touchpoints or NONE.\n\n# Revision assignments\nMarketing: REQUIRED <specific agent-owned change> or NONE\nCommunication: REQUIRED <specific agent-owned change> or NONE\nDesign: REQUIRED <specific agent-owned change> or NONE\n\n# Human input required\nDecision: YES or NO\nQuestions:\n- Ask only for missing owner facts, preferences, evidence, or business decisions that agents cannot infer.\n\n# Revision notes\nList required changes or NONE. If human input is required, set Decision: YES and do not request agent revisions that depend on the answer.\n\nMaster brief:\n${state.masterBrief}\n\nMarketing:\n${state.specialistOutputs.marketing}\n\nCommunication:\n${state.specialistOutputs.communication}\n\nDesign:\n${state.specialistOutputs.design}`;
}

function cloneCheckpoint(state: WorkflowState): WorkflowCheckpoint {
  return { masterBrief: state.masterBrief, specialistOutputs: { ...state.specialistOutputs }, governanceOutput: state.governanceOutput, attempts: { ...state.attempts } };
}

function parseLeadQuestions(output: string) {
  return output.split("\n").map((line) => line.replace(/^\s*[-*]\s*/, "").trim()).filter((line) => line && !/^#\s*questions/i.test(line));
}

function parseUpdatedMasterBrief(output: string) {
  const brief = output.split(/^# Impacted specialist assignments\s*$/im)[0].replace(/^# Updated master brief\s*$/im, "").trim();
  return brief || output.trim();
}

export function isWorkflowCheckpoint(value: unknown): value is WorkflowCheckpoint {
  if (!value || typeof value !== "object") return false;
  const checkpoint = value as Record<string, unknown>;
  const outputs = checkpoint.specialistOutputs as Record<string, unknown> | undefined;
  const attempts = checkpoint.attempts as Record<string, unknown> | undefined;
  const strings = [checkpoint.masterBrief, checkpoint.governanceOutput, outputs?.marketing, outputs?.communication, outputs?.design];
  return strings.every((item) => typeof item === "string" && item.length <= 100_000)
    && Boolean(attempts)
    && (["lead", "marketing", "communication", "design", "governance", "synthesis"] as StageId[]).every((stage) => Number.isInteger(attempts?.[stage]) && Number(attempts?.[stage]) >= 0 && Number(attempts?.[stage]) <= 100);
}

export async function orchestrate({ requirement, runAgent, emit, resume }: { requirement: string; runAgent: AgentRunner; emit: (event: OrchestrationEvent) => void; resume?: { checkpoint: WorkflowCheckpoint; feedback: string } }) {
  const state: WorkflowState = resume ? cloneCheckpoint(resume.checkpoint) : { masterBrief: "", specialistOutputs: { marketing: "", communication: "", design: "" }, governanceOutput: "", attempts: emptyAttempts() };

  async function runStage(
    stage: StageId,
    prompt: string,
    stageSystemPrompt = systemPrompt,
    maxRetries = 2
  ): Promise<{ output: string; ok: boolean; attempt: number }> {
    let lastError = "Unknown error";

    for (let retryIndex = 0; retryIndex <= maxRetries; retryIndex += 1) {
      const attempt = state.attempts[stage] + 1;
      state.attempts[stage] = attempt;
      const startedAt = Date.now();
      let output = "";

      emit({
        eventType: "stage",
        stage,
        status: "started",
        attempt,
        prompt,
        systemPrompt: stageSystemPrompt,
      });

      try {
        output = await runAgent({
          stage,
          prompt,
          systemPrompt: stageSystemPrompt,
          onDelta: (delta) => {
            output += delta;
            emit({ eventType: "stage", stage, status: "streaming", attempt, prompt: "", output });
          },
        });

        const finalOutput = output.trim();
        if (!finalOutput) {
          throw new Error("The agent received an empty or failed response from the model provider.");
        }

        const governanceDecision = stage === "governance" ? parseGovernanceDecision(finalOutput) : undefined;
        emit({
          eventType: "stage",
          stage,
          status: "complete",
          attempt,
          prompt: "",
          output: finalOutput,
          durationSeconds: elapsedSeconds(startedAt),
          governanceDecision,
        });

        return { output: finalOutput, ok: true, attempt };
      } catch (error) {
        lastError = error instanceof Error ? error.message : "The agent failed unexpectedly.";

        emit({
          eventType: "stage",
          stage,
          status: "failed",
          attempt,
          prompt: "",
          output: "",
          error: retryIndex < maxRetries ? `${lastError} (retrying attempt ${retryIndex + 2}/${maxRetries + 1}...)` : lastError,
          durationSeconds: elapsedSeconds(startedAt),
        });

        if (retryIndex < maxRetries) {
          emit({
            eventType: "handoff",
            from: "lead",
            to: stage,
            kind: "revision",
            attempt: attempt + 1,
            message: `Attempt ${attempt} encountered an issue (${lastError}). Retrying automatically (attempt ${retryIndex + 2}/${maxRetries + 1})...`,
          });
          const delayMs = Math.min(1000 * Math.pow(2, retryIndex), 4000);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    return { output: `UNAVAILABLE: ${lastError}`, ok: false, attempt: state.attempts[stage] };
  }

  async function askForHumanInput(reason: string, suggestedQuestions: string[]) {
    const lead = await runStage("lead", `Ask the human only for the information needed to resolve this workflow blocker. Return exactly:\n# Questions\n- One to three concrete questions\n\nBlocker:\n${reason}\n\nGovernance suggested questions:\n${suggestedQuestions.map((question) => `- ${question}`).join("\n") || "- NONE"}\n\nCurrent master brief:\n${state.masterBrief}`, leadSystemPrompt);
    const questions = lead.ok ? parseLeadQuestions(lead.output) : [];
    emit({ eventType: "input_required", questions: questions.length ? questions : ["Please provide the missing facts, preferences, evidence, or decision needed to resolve Governance's blockers."], checkpoint: cloneCheckpoint(state) });
  }

  async function runSpecialists(targets: SpecialistId[], revisionNotes?: Partial<Record<SpecialistId, string>>) {
    for (const stage of targets) {
      emit({
        eventType: "handoff",
        from: "lead",
        to: stage,
        kind: revisionNotes ? "revision" : "assignment",
        attempt: state.attempts[stage] + 1,
        message: revisionNotes?.[stage] ?? "Lead assigned this specialist's bounded deliverable.",
      });
    }

    const results: Array<{ stage: SpecialistId; result: { output: string; ok: boolean; attempt: number } }> = [];
    for (const stage of targets) {
      const result = await runStage(stage, specialistPrompt(stage, state.masterBrief, revisionNotes?.[stage]));
      results.push({ stage, result });
    }

    for (const { stage, result } of results) {
      state.specialistOutputs[stage] = result.output;
      emit({
        eventType: "handoff",
        from: stage,
        to: "lead",
        kind: "result",
        attempt: result.attempt,
        message: result.ok
          ? "Specialist deliverable returned to Lead."
          : `Specialist failed after ${result.attempt} attempts; Lead forwarded failure to Governance.`,
      });
    }
  }

  async function reviewUntilResolved(): Promise<{ approved: boolean; questions: string[]; reason?: string }> {
    let previousRevisionPlan = "";
    for (let review = 1; review <= maxGovernanceReviews; review += 1) {
      emit({ eventType: "handoff", from: "lead", to: "governance", kind: "result", attempt: state.attempts.governance + 1, message: review === 1 ? "Lead submitted the assembled specialist package for review." : "Lead submitted targeted revisions for another review." });
      const governance = await runStage("governance", governancePrompt(state));
      if (!governance.ok) return { approved: false, questions: ["Governance review could not be completed. Please review specialist outputs and provide direction."] };
      state.governanceOutput = governance.output;
      if (parseGovernanceDecision(governance.output) === "approved") return { approved: true, questions: [] };

      const questions = governanceQuestions(governance.output);
      if (questions.length) {
        return { approved: false, questions, reason: "Governance needs owner input before work can continue." };
      }

      const targets = assignedSpecialists(governance.output);
      const notes = assignmentNotes(governance.output, targets);
      const revisionPlan = targets.map((stage) => `${stage}:${notes[stage]}`).join("|");
      if (!targets.length || revisionPlan === previousRevisionPlan || review === maxGovernanceReviews) {
        return { approved: false, questions: [], reason: "Automatic revisions cannot resolve the remaining Governance blockers." };
      }
      previousRevisionPlan = revisionPlan;
      await runSpecialists(targets, notes);
    }
    return { approved: false, questions: [] };
  }

  if (resume) {
    const lead = await runStage("lead", `Incorporate the human feedback into the previous master brief. Return exactly these headings:\n# Updated master brief\nInclude Objective, Audience, Positioning, Constraints, Success criteria, and Delegated task contracts.\n\n# Impacted specialist assignments\nMarketing: REQUIRED <change> or NONE\nCommunication: REQUIRED <change> or NONE\nDesign: REQUIRED <change> or NONE\n\nPrevious master brief:\n${state.masterBrief}\n\nGovernance blockers:\n${state.governanceOutput}\n\nHuman feedback:\n${resume.feedback}`, leadSystemPrompt);
    if (!lead.ok) return;
    state.masterBrief = parseUpdatedMasterBrief(lead.output);
    const targets = assignedSpecialists(lead.output);
    await runSpecialists(targets, assignmentNotes(lead.output, targets));
  } else {
    const lead = await runStage("lead", `Assess brand fit before delegating work. Return exactly these headings:\n\n# Brand-fit decision\nState FIT, FIT WITH CONDITIONS, or NOT A FIT, with a one-sentence reason.\n\n# Master brief\n## Objective\n## Audience\n## Positioning\n## Constraints\n## Success criteria\n\n# Delegated task contracts\n## Marketing\nState the exact marketing question and required deliverables.\n## Communication\nState the exact communication question and required deliverables.\n## Design\nState the exact design question and required deliverables.\n\nRequirement:\n${requirement}`, leadSystemPrompt);
    if (!lead.ok) return;
    state.masterBrief = lead.output;
    await runSpecialists(specialists);
  }

  const reviewResult = await reviewUntilResolved();

  const synthesis = await runStage("synthesis", `Create a compact executive summary deck as the Lead / Orchestrator. Return exactly these headings:\n\n# Decision\nState the overall strategic recommendation (APPROVED, CONDITIONAL APPROVAL, or ACTION REQUIRED FOR LAUNCH) with a concise rationale.\n\n# Rationale\n\n# Specialist recommendations\n## Marketing\n## Communication\n## Design\n\n# Risks\n\n# Governance notes\nSummarize governance verification, tagged assumptions/claims, and any open policy or evidence requirements.\n\n# Next actions\nList concrete immediate next steps or required human decisions.\n\nPreserve caveats, highlight any open governance decisions, and make actions concrete.\n\nMaster brief:\n${state.masterBrief}\n\nMarketing:\n${state.specialistOutputs.marketing}\n\nCommunication:\n${state.specialistOutputs.communication}\n\nDesign:\n${state.specialistOutputs.design}\n\nGovernance:\n${state.governanceOutput}`, leadSystemPrompt);

  if (synthesis.ok) {
    emit({ eventType: "approval_ready", checkpoint: cloneCheckpoint(state) });
  }

  if (!reviewResult.approved) {
    const leadQuestions = reviewResult.questions.length
      ? reviewResult.questions
      : (reviewResult.reason
        ? (await runStage("lead", `Ask the human only for the information needed to resolve this workflow blocker. Return exactly:\n# Questions\n- One to three concrete questions\n\nBlocker:\n${reviewResult.reason}\n\nCurrent master brief:\n${state.masterBrief}`, leadSystemPrompt)).ok
          ? parseLeadQuestions(state.masterBrief)
          : []
        : []);
    emit({
      eventType: "input_required",
      questions: leadQuestions.length ? leadQuestions : ["Please review the governance notes and provide missing facts, evidence, or strategic direction."],
      checkpoint: cloneCheckpoint(state),
    });
  }
}
