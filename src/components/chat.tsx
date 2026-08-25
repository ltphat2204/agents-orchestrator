"use client";

import { useState } from "react";
import { ArrowDown, Check, CircleAlert, CircleDot, Clock3, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

type StageId = "lead" | "marketing" | "communication" | "design" | "governance" | "synthesis";
type StageStatus = "pending" | "running" | "complete" | "failed";
type GovernanceDecision = "approved" | "needs_revision" | "rejected";
type HumanDecision = "pending" | "approved" | "approved_with_conditions" | "revision_requested";

type StageAttempt = {
  attempt: number;
  status: StageStatus;
  systemPrompt: string;
  prompt: string;
  output: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
};

type TraceStage = {
  id: StageId;
  name: string;
  responsibility: string;
  context: string;
  deliverables?: string;
  status: StageStatus;
  systemPrompt: string;
  prompt: string;
  output: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
  attempts: StageAttempt[];
};

type StageEvent = {
  eventType: "stage";
  stage: StageId;
  status: "started" | "streaming" | "complete" | "failed";
  attempt: number;
  prompt: string;
  systemPrompt?: string;
  output?: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
};

type HandoffEvent = {
  eventType: "handoff";
  from: StageId;
  to: StageId;
  kind: "assignment" | "result" | "revision";
  message: string;
  attempt: number;
};

type WorkflowCheckpoint = {
  masterBrief: string;
  specialistOutputs: Record<"marketing" | "communication" | "design", string>;
  governanceOutput: string;
  attempts: Record<StageId, number>;
};

type InputRequiredEvent = {
  eventType: "input_required";
  questions: string[];
  checkpoint: WorkflowCheckpoint;
};

type ApprovalReadyEvent = {
  eventType: "approval_ready";
  checkpoint: WorkflowCheckpoint;
};

type OrchestrationEvent = StageEvent | HandoffEvent | InputRequiredEvent | ApprovalReadyEvent;

type InputRequest = {
  questions: string[];
  checkpoint: WorkflowCheckpoint;
};

const stageDefinitions: Array<Omit<TraceStage, "status" | "systemPrompt" | "prompt" | "output" | "durationSeconds" | "error" | "attempts">> = [
  { id: "lead", name: "Lead / Orchestrator", responsibility: "Assess brand fit, form the master brief, own handoffs, and delegate contracts.", context: "User requirement + brand direction" },
  { id: "marketing", name: "Marketing", responsibility: "Define audience, value, and market positioning.", context: "Master brief + marketing slice only", deliverables: "Campaign brief, CEP, three forces" },
  { id: "communication", name: "Communication", responsibility: "Shape the verbal identity, story, and key messages.", context: "Master brief + communication slice only", deliverables: "Key messages, copy, content audit" },
  { id: "design", name: "Design", responsibility: "Set visual direction and touchpoint rules.", context: "Master brief + design slice only", deliverables: "Visual brief, master layout, look, touchpoint rules" },
  { id: "governance", name: "Governance", responsibility: "Check evidence, claims, policy, and category boundaries.", context: "Master brief + all specialist outputs" },
  { id: "synthesis", name: "Lead synthesis", responsibility: "Turn validated work into an executive summary deck.", context: "Validated outputs + governance decision" },
];

const statusLabels: Record<StageStatus, string> = {
  pending: "Waiting",
  running: "Running",
  complete: "Complete",
  failed: "Failed",
};

const governanceDecisionLabels: Record<GovernanceDecision, string> = {
  approved: "Governance approved",
  needs_revision: "Revision required",
  rejected: "Governance rejected",
};

const humanDecisionLabels: Record<HumanDecision, string> = {
  pending: "Pending human review",
  approved: "Approved by human",
  approved_with_conditions: "Approved with conditions / Caveats accepted",
  revision_requested: "Revision requested",
};

const sampleRequirement = "Launch a privacy-first productivity product for small creative teams.";

function createTrace(): TraceStage[] {
  return stageDefinitions.map((stage) => ({
    ...stage,
    status: "pending",
    systemPrompt: "",
    prompt: "",
    output: "",
    attempts: [],
  }));
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => <h3 className="mb-2 text-base font-semibold">{children}</h3>,
        h2: ({ children }) => <h4 className="mb-2 text-sm font-semibold">{children}</h4>,
        h3: ({ children }) => <h5 className="mb-1 text-sm font-semibold">{children}</h5>,
        p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
        ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
        ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
        pre: ({ children }) => <pre className="mb-3 overflow-x-auto rounded-lg bg-black/5 p-3 last:mb-0">{children}</pre>,
        code: ({ children, className, ...props }) => <code className={`${className ?? ""} rounded bg-black/5 px-1 py-0.5 font-mono text-[0.9em]`} {...props}>{children}</code>,
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function AgentNode({ stage, selected, onSelect }: { stage: TraceStage; selected: boolean; onSelect: () => void }) {
  const Icon = stage.status === "complete" ? Check : stage.status === "failed" ? CircleAlert : stage.status === "running" ? CircleDot : Clock3;

  return (
    <button
      type="button"
      className={`agent-node w-full rounded-2xl border p-4 text-left ${selected ? "agent-node-selected" : ""}`}
      onClick={onSelect}
      aria-label={`Inspect ${stage.name} agent`}
      aria-pressed={selected}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-sky-300"><Icon className={`size-5 ${stage.status === "running" ? "animate-pulse" : ""}`} /></span>
        <span className={`mt-1.5 size-2.5 rounded-full ${stage.status === "complete" ? "bg-emerald-400" : stage.status === "failed" ? "bg-red-400" : stage.status === "running" ? "bg-sky-400 animate-pulse" : "bg-slate-500"}`} />
      </div>
      <span className="mt-4 block font-semibold">{stage.name}</span>
      <span className="mt-1 block text-sm text-slate-400">{statusLabels[stage.status]}</span>
    </button>
  );
}

function FlowConnector({ direction }: { direction: "fan-out" | "fan-in" | "single" }) {
  return (
    <div className="h-10" aria-hidden="true">
      <svg className="size-full" viewBox="0 0 600 40" fill="none" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`flow-gradient-${direction}`} x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#38bdf8" stopOpacity="0.8" />
            <stop offset="1" stopColor="#a78bfa" stopOpacity="0.8" />
          </linearGradient>
          <marker id={`flow-arrow-${direction}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0 0L8 4L0 8Z" fill="#a78bfa" />
          </marker>
        </defs>
        {direction === "fan-out" && <>
          <path d="M300 0V10C300 22 100 22 100 40" stroke="url(#flow-gradient-fan-out)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-out)" />
          <path d="M300 0V40" stroke="url(#flow-gradient-fan-out)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-out)" />
          <path d="M300 10C300 22 500 22 500 40" stroke="url(#flow-gradient-fan-out)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-out)" />
        </>}
        {direction === "fan-in" && <>
          <path d="M100 0C100 18 300 18 300 40" stroke="url(#flow-gradient-fan-in)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-in)" />
          <path d="M300 0V40" stroke="url(#flow-gradient-fan-in)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-in)" />
          <path d="M500 0C500 18 300 18 300 40" stroke="url(#flow-gradient-fan-in)" strokeWidth="2" markerEnd="url(#flow-arrow-fan-in)" />
        </>}
        {direction === "single" && <path d="M300 0V40" stroke="url(#flow-gradient-single)" strokeWidth="2" markerEnd="url(#flow-arrow-single)" />}
      </svg>
    </div>
  );
}

export function Chat() {
  const [input, setInput] = useState("");
  const [requirement, setRequirement] = useState("");
  const [trace, setTrace] = useState<TraceStage[]>([]);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [humanDecision, setHumanDecision] = useState<HumanDecision>("pending");
  const [revisionNote, setRevisionNote] = useState("");
  const [selectedStageId, setSelectedStageId] = useState<StageId | null>(null);
  const [handoffs, setHandoffs] = useState<HandoffEvent[]>([]);
  const [inputRequest, setInputRequest] = useState<InputRequest | null>(null);
  const [feedback, setFeedback] = useState("");
  const [approvalCheckpoint, setApprovalCheckpoint] = useState<WorkflowCheckpoint | null>(null);

  function applyEvent(event: OrchestrationEvent) {
    if (event.eventType === "handoff") {
      setHandoffs((currentHandoffs) => [...currentHandoffs, event]);
      return;
    }
    if (event.eventType === "input_required") {
      setInputRequest({ questions: event.questions, checkpoint: event.checkpoint });
      return;
    }
    if (event.eventType === "approval_ready") {
      setApprovalCheckpoint(event.checkpoint);
      setInputRequest(null);
      return;
    }

    setTrace((currentTrace) =>
      currentTrace.map((stage) =>
        stage.id !== event.stage ? stage : (() => {
          const existingAttempt = stage.attempts.find((attempt) => attempt.attempt === event.attempt);
          const nextAttempt: StageAttempt = {
            attempt: event.attempt,
            status: event.status === "started" || event.status === "streaming" ? "running" : event.status,
            systemPrompt: event.systemPrompt || existingAttempt?.systemPrompt || "",
            prompt: event.prompt || existingAttempt?.prompt || "",
            output: event.output ?? existingAttempt?.output ?? "",
            durationSeconds: event.durationSeconds ?? existingAttempt?.durationSeconds,
            error: event.error ?? existingAttempt?.error,
            governanceDecision: event.governanceDecision ?? (event.status === "started" ? undefined : existingAttempt?.governanceDecision),
          };
          const attempts = [...stage.attempts.filter((attempt) => attempt.attempt !== event.attempt), nextAttempt].sort((left, right) => left.attempt - right.attempt);
          return { ...stage, ...nextAttempt, attempts };
        })(),
      ),
    );
  }

  async function runRequirement(nextRequirement: string, resume?: { feedback: string; checkpoint: WorkflowCheckpoint }) {
    setError("");
    if (!resume) {
      setTrace(createTrace());
      setHandoffs([]);
      setRequirement(nextRequirement);
      setInput("");
      setApprovalCheckpoint(null);
    }
    setHumanDecision("pending");
    setRevisionNote("");
    setInputRequest(null);
    setFeedback("");
    setRunning(true);

    try {
      const response = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resume ? { requirement: nextRequirement, ...resume } : { requirement: nextRequirement }),
      });

      if (!response.ok) throw new Error(await response.text());
      if (!response.body) throw new Error("The orchestration stream was empty.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.trim()) applyEvent(JSON.parse(line) as OrchestrationEvent);
        }

        if (done) break;
      }

      if (buffer.trim()) applyEvent(JSON.parse(buffer) as OrchestrationEvent);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The orchestration failed.");
    } finally {
      setRunning(false);
    }
  }

  function submitRequirement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextRequirement = input.trim();
    if (nextRequirement && !running) void runRequirement(nextRequirement);
  }

  function submitFeedback(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextFeedback = feedback.trim();
    if (inputRequest && nextFeedback && !running) void runRequirement(requirement, { feedback: nextFeedback, checkpoint: inputRequest.checkpoint });
  }

  const [activeReviewTab, setActiveReviewTab] = useState<"deck" | "brief" | "marketing" | "communication" | "design" | "governance">("deck");

  const finalStage = trace.find((stage) => stage.id === "synthesis");
  const finalSummary = finalStage?.output || (finalStage?.status === "failed" ? `Synthesis failed: ${finalStage.error || "The model was unavailable."}` : finalStage?.status === "complete" ? "The Lead completed synthesis but returned no text. Run the orchestration again." : "");
  const selectedStage = trace.find((stage) => stage.id === selectedStageId);
  const selectedStageResponse = selectedStage?.output || selectedStage?.error || (selectedStage?.status === "running" ? "Generating response…" : selectedStage?.status === "pending" ? "Waiting for this agent to run." : "No response was returned.");
  const stageFor = (stageId: StageId) => trace.find((stage) => stage.id === stageId)!;
  const governanceStage = trace.find((stage) => stage.id === "governance");
  const governanceDecision = governanceStage?.governanceDecision;
  const showFinal = Boolean(finalSummary && !running);
  const canApprove = Boolean(showFinal && approvalCheckpoint && humanDecision !== "approved" && humanDecision !== "approved_with_conditions");

  function approveFinal() {
    if (canApprove) setHumanDecision("approved");
  }

  function approveWithConditions() {
    if (canApprove) setHumanDecision("approved_with_conditions");
  }

  function requestRevision() {
    if (approvalCheckpoint && !running) {
      setHumanDecision("revision_requested");
      setInputRequest({ questions: ["What should change in the executive summary or underlying plan?"], checkpoint: approvalCheckpoint });
      setRevisionNote("Describe the requested changes so the Lead can revise and resubmit the work to Governance.");
    }
  }

  const reviewTabContent: Record<string, { title: string; content: string }> = {
    deck: { title: "Executive summary deck", content: finalSummary },
    brief: { title: "Lead master brief", content: stageFor("lead")?.output || "Master brief not yet generated." },
    marketing: { title: "Marketing deliverable", content: stageFor("marketing")?.output || "Marketing deliverable not yet generated." },
    communication: { title: "Communication deliverable", content: stageFor("communication")?.output || "Communication deliverable not yet generated." },
    design: { title: "Design deliverable", content: stageFor("design")?.output || "Design deliverable not yet generated." },
    governance: { title: "Governance audit & validation report", content: governanceStage?.output || "Governance review not yet generated." },
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-foreground)]">Agents Orchestrator</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Trace the work, not just the answer.</h1>
        <p className="mt-3 max-w-2xl text-[var(--muted-foreground)]">Submit a requirement to see the lead, specialist, governance, and synthesis stages work together.</p>
      </header>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
        <form className="border-b border-[var(--border)] p-4 sm:p-6" onSubmit={submitRequirement}>
          <label htmlFor="requirement" className="mb-2 block text-sm font-medium">Requirement</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <textarea
              id="requirement"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Plan a launch for a new productivity product."
              rows={2}
              className="min-h-12 flex-1 resize-none rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none transition focus:border-[var(--accent-foreground)] focus:ring-2 focus:ring-blue-100"
            />
            <div className="flex gap-2 self-end sm:self-center">
              <Button type="button" variant="outline" disabled={running} onClick={() => void runRequirement(sampleRequirement)}>Run sample</Button>
              <Button type="submit" disabled={!input.trim() || running}>Run orchestration</Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--muted-foreground)]">Press Enter to run. Shift+Enter for a new line.</p>
        </form>

        <div className="space-y-5 p-4 sm:p-6" aria-live="polite">
          {trace.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--muted-foreground)]">Your six-stage orchestration trace will appear here.</div>
          ) : (
            <>
              <div className="rounded-xl bg-[var(--muted)] p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Submitted requirement</p>
                <p className="text-sm leading-6">{requirement}</p>
              </div>

              {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

              <section className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#101827] p-4 text-white shadow-xl sm:p-6" aria-label="Agent call graph">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">Live agent graph</p>
                    <p className="mt-1 text-sm text-slate-400">Click a node to inspect its context and response.</p>
                  </div>
                  <span className="hidden items-center gap-1.5 text-xs text-slate-400 sm:flex"><ArrowDown className="size-3.5" /> top-down flow</span>
                </div>
                <div className="mx-auto min-w-[36rem] max-w-3xl">
                  <div className="mx-auto max-w-48"><AgentNode stage={stageFor("lead")} selected={selectedStageId === "lead"} onSelect={() => setSelectedStageId("lead")} /></div>
                  <FlowConnector direction="fan-out" />
                  <div className="grid grid-cols-3 gap-3">
                    {(["marketing", "communication", "design"] as const).map((stageId) => (
                      <AgentNode key={stageId} stage={stageFor(stageId)} selected={selectedStageId === stageId} onSelect={() => setSelectedStageId(stageId)} />
                    ))}
                  </div>
                  <FlowConnector direction="fan-in" />
                  <div className="mx-auto max-w-48"><AgentNode stage={stageFor("governance")} selected={selectedStageId === "governance"} onSelect={() => setSelectedStageId("governance")} /></div>
                  <FlowConnector direction="single" />
                  <div className="mx-auto max-w-48"><AgentNode stage={stageFor("synthesis")} selected={selectedStageId === "synthesis"} onSelect={() => setSelectedStageId("synthesis")} /></div>
                </div>
              </section>

              {handoffs.length > 0 && <section className="rounded-xl border border-[var(--border)] p-4" aria-labelledby="handoff-timeline">
                <div className="mb-3">
                  <p id="handoff-timeline" className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Lead handoff timeline</p>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">All specialist communication routes through the Lead / Orchestrator.</p>
                </div>
                <ol className="space-y-2">
                  {handoffs.map((handoff, index) => <li key={`${handoff.from}-${handoff.to}-${handoff.kind}-${handoff.attempt}-${index}`} className="rounded-lg bg-[var(--muted)] px-3 py-2 text-sm leading-5">
                    <span className="font-medium capitalize">{handoff.from}</span><span className="mx-1 text-[var(--muted-foreground)]">→</span><span className="font-medium capitalize">{handoff.to}</span><span className="mx-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]">{handoff.kind} · attempt {handoff.attempt}</span>{handoff.message}
                  </li>)}
                </ol>
              </section>}

              <Drawer direction="right" open={Boolean(selectedStage)} onOpenChange={(open) => !open && setSelectedStageId(null)}>
                {selectedStage && <DrawerContent className="w-full max-w-lg overflow-y-auto sm:max-w-lg">
                  <DrawerHeader className="border-b border-[var(--border)] pr-12">
                    <DrawerTitle className="text-xl">{selectedStage.name}</DrawerTitle>
                    <DrawerDescription>{selectedStage.responsibility}</DrawerDescription>
                    <DrawerClose asChild>
                      <button type="button" className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]" aria-label="Close agent details"><X className="size-4" /></button>
                    </DrawerClose>
                  </DrawerHeader>
                  <div className="space-y-5 p-5 text-sm">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Context slice</p>
                      <p className="rounded-xl bg-[var(--muted)] p-3 leading-6">{selectedStage.context}</p>
                      {selectedStage.deliverables && <p className="mt-2 rounded-xl bg-[var(--muted)] p-3 leading-6"><span className="font-medium">Deliverables:</span> {selectedStage.deliverables}</p>}
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Response</p>
                      <div className="rounded-xl border border-[var(--border)] p-3 leading-6"><MarkdownContent content={selectedStageResponse} /></div>
                    </div>
                    <details className="rounded-xl border border-[var(--border)] p-3">
                      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">System prompt</summary>
                      <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-[var(--muted-foreground)]">{selectedStage.systemPrompt || "Waiting for this agent to start."}</p>
                    </details>
                    {selectedStage.attempts.length > 1 && <details className="rounded-xl border border-[var(--border)] p-3">
                      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Earlier attempts</summary>
                      <div className="mt-3 space-y-3">
                        {selectedStage.attempts.slice(0, -1).map((attempt) => <div key={attempt.attempt} className="rounded-lg bg-[var(--muted)] p-3"><p className="mb-2 text-xs font-medium">Attempt {attempt.attempt} · {statusLabels[attempt.status]}</p><MarkdownContent content={attempt.output || attempt.error || "No response was returned."} /></div>)}
                      </div>
                    </details>}
                    {selectedStage.governanceDecision && <p className={`rounded-xl p-3 text-sm font-medium ${selectedStage.governanceDecision === "approved" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{selectedStage.output ? governanceDecisionLabels[selectedStage.governanceDecision] : "No governance response was returned. Approval remains blocked until rerun."}</p>}
                  </div>
                </DrawerContent>}
              </Drawer>

              {inputRequest && <section className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5 text-sm leading-6" aria-labelledby="input-required">
                <p id="input-required" className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-800">Your input is needed</p>
                <p className="text-amber-900">The Lead needs your direction to resolve open items. You can review the synthesized deck below and submit your feedback to resume the workflow.</p>
                <ol className="mt-4 list-decimal space-y-2 pl-5 text-amber-950">{inputRequest.questions.map((question, index) => <li key={`${question}-${index}`}>{question}</li>)}</ol>
                <form className="mt-5 space-y-3" onSubmit={submitFeedback}>
                  <label htmlFor="workflow-feedback" className="block text-sm font-medium text-amber-950">Your description or decision</label>
                  <textarea id="workflow-feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} rows={5} required placeholder="Provide the missing facts, preference, evidence, or requested changes." className="w-full resize-y rounded-xl border border-amber-300 bg-white px-4 py-3 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200" />
                  <Button type="submit" disabled={!feedback.trim() || running}>Continue workflow</Button>
                </form>
                {revisionNote && <p className="mt-4 rounded-lg bg-white/70 p-3 text-amber-900" role="status">{revisionNote}</p>}
              </section>}

              {showFinal && (
                <section className="rounded-2xl border-2 border-slate-700 bg-[var(--card)] p-5 shadow-lg sm:p-6 text-sm leading-6" aria-labelledby="final-review-package">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <p id="final-review-package" className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-foreground)]">Final review package</p>
                      <h2 className="mt-1 text-lg font-semibold text-[var(--foreground)]">Executive Deliverables & Verification</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {governanceDecision && (
                        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${governanceDecision === "approved" ? "bg-emerald-100 text-emerald-800" : governanceDecision === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                          {governanceDecisionLabels[governanceDecision]}
                        </span>
                      )}
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${humanDecision === "approved" ? "bg-emerald-100 text-emerald-800" : humanDecision === "approved_with_conditions" ? "bg-sky-100 text-sky-800" : humanDecision === "revision_requested" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                        {humanDecisionLabels[humanDecision]}
                      </span>
                    </div>
                  </div>

                  <nav className="mt-4 flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3" aria-label="Review package tabs">
                    {[
                      { id: "deck", label: "Executive Deck" },
                      { id: "brief", label: "Master Brief" },
                      { id: "marketing", label: "Marketing" },
                      { id: "communication", label: "Communication" },
                      { id: "design", label: "Design" },
                      { id: "governance", label: "Governance Audit" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveReviewTab(tab.id as typeof activeReviewTab)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${activeReviewTab === tab.id ? "bg-[var(--accent-foreground)] text-white shadow-sm" : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </nav>

                  <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--muted)]/50 p-4 sm:p-5">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{reviewTabContent[activeReviewTab].title}</p>
                    <MarkdownContent content={reviewTabContent[activeReviewTab].content} />
                  </div>

                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Human sign-off</p>
                        <p className="mt-1 font-medium">{humanDecisionLabels[humanDecision]}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" disabled={running} onClick={requestRevision}>Request revision</Button>
                        {governanceDecision !== "approved" && (
                          <Button type="button" variant="secondary" disabled={!canApprove || humanDecision === "approved_with_conditions"} onClick={approveWithConditions}>Approve with conditions</Button>
                        )}
                        <Button type="button" disabled={!canApprove || humanDecision === "approved"} onClick={approveFinal}>Approve</Button>
                      </div>
                    </div>
                    {revisionNote && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{revisionNote}</p>}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
