"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  CornerDownLeft,
  FileText,
  History,
  Layers,
  Loader2,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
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
  role: string;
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
  { id: "lead", name: "Lead Orchestrator", role: "Stage 01 · Orchestrator", responsibility: "Assesses requirement, forms master brief, and delegates contracts.", context: "User requirement + brand direction" },
  { id: "marketing", name: "Marketing", role: "Stage 02 · Specialist", responsibility: "Defines audience, value proposition, and market positioning.", context: "Master brief + marketing slice", deliverables: "Campaign brief, CEP, three forces" },
  { id: "communication", name: "Communication", role: "Stage 02 · Specialist", responsibility: "Shapes verbal identity, story, and key messages.", context: "Master brief + communication slice", deliverables: "Key messages, copy, content audit" },
  { id: "design", name: "Design", role: "Stage 02 · Specialist", responsibility: "Sets visual direction and touchpoint rules.", context: "Master brief + design slice", deliverables: "Visual brief, master layout, look, touchpoint rules" },
  { id: "governance", name: "Governance & Review", role: "Stage 03 · Audit", responsibility: "Checks claims, policy compliance, and quality boundaries.", context: "Master brief + all specialist deliverables" },
  { id: "synthesis", name: "Executive Synthesis", role: "Stage 04 · Synthesis", responsibility: "Consolidates validated outputs into an executive summary deck.", context: "Validated outputs + governance decision" },
];

const statusLabels: Record<StageStatus, string> = {
  pending: "Waiting",
  running: "Running",
  complete: "Done",
  failed: "Failed",
};

const governanceDecisionLabels: Record<GovernanceDecision, string> = {
  approved: "Governance Approved",
  needs_revision: "Revision Required",
  rejected: "Governance Rejected",
};

const humanDecisionLabels: Record<HumanDecision, string> = {
  pending: "Pending Review",
  approved: "Approved",
  approved_with_conditions: "Approved with Conditions",
  revision_requested: "Revision Requested",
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
        h1: ({ children }) => <h3 className="mb-3 mt-6 text-base font-semibold text-foreground first:mt-0">{children}</h3>,
        h2: ({ children }) => <h4 className="mb-2 mt-5 text-sm font-semibold text-foreground first:mt-0">{children}</h4>,
        h3: ({ children }) => <h5 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground first:mt-0">{children}</h5>,
        p: ({ children }) => <p className="mb-3 text-sm leading-relaxed text-foreground/90 last:mb-0">{children}</p>,
        ul: ({ children }) => <ul className="mb-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90 last:mb-0">{children}</ul>,
        ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90 last:mb-0">{children}</ol>,
        li: ({ children }) => <li>{children}</li>,
        blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-border pl-3 text-sm italic text-muted-foreground">{children}</blockquote>,
        pre: ({ children }) => <pre className="my-3 overflow-x-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs text-foreground/90 last:mb-0">{children}</pre>,
        code: ({ children, className, ...props }) => (
          <code className={`${className ?? ""} rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground`} {...props}>
            {children}
          </code>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function FlowConnector({ direction }: { direction: "fan-out" | "fan-in" | "single" }) {
  return (
    <div className="relative my-1 flex h-8 items-center justify-center" aria-hidden="true">
      <svg className="h-full w-full max-w-2xl text-border" viewBox="0 0 600 32" fill="none" preserveAspectRatio="none">
        <defs>
          <marker id={`flow-arrow-${direction}`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0 0.5L5 3L0 5.5Z" fill="currentColor" />
          </marker>
        </defs>
        {direction === "fan-out" && (
          <>
            <path d="M300 0V8C300 20 100 14 100 32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
            <path d="M300 0V32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
            <path d="M300 8C300 20 500 14 500 32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
          </>
        )}
        {direction === "fan-in" && (
          <>
            <path d="M100 0C100 18 300 12 300 32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
            <path d="M300 0V32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
            <path d="M500 0C500 18 300 12 300 32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
          </>
        )}
        {direction === "single" && (
          <path d="M300 0V32" stroke="currentColor" strokeWidth="1" markerEnd={`url(#flow-arrow-${direction})`} />
        )}
      </svg>
    </div>
  );
}

function FlowNode({
  stage,
  selected,
  onSelect,
  onRetry,
}: {
  stage: TraceStage;
  selected: boolean;
  onSelect: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={onSelect}
        className={`group relative flex w-full flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-150 ${
          selected
            ? "border-foreground bg-accent/40 shadow-xs ring-1 ring-foreground"
            : stage.status === "failed"
            ? "border-destructive/40 bg-destructive/5 hover:border-destructive/70"
            : "border-border/80 bg-card hover:border-foreground/40 hover:bg-muted/30"
        }`}
        aria-label={`Inspect ${stage.name}`}
        aria-pressed={selected}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{stage.role}</span>
          <div className="flex items-center gap-1.5">
            {stage.durationSeconds !== undefined && stage.status === "complete" && (
              <span className="font-mono text-[10px] text-muted-foreground">{stage.durationSeconds.toFixed(1)}s</span>
            )}
            {stage.status === "running" && <Loader2 className="size-3.5 animate-spin text-foreground" />}
            {stage.status === "complete" && <Check className="size-3.5 text-foreground" />}
            {stage.status === "failed" && <CircleAlert className="size-3.5 text-destructive" />}
            {stage.status === "pending" && <span className="size-1.5 rounded-full bg-border" />}
          </div>
        </div>

        <div className="mt-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-sm font-medium text-foreground">{stage.name}</span>
            <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{stage.responsibility}</p>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[11px]">
          <span
            className={`font-medium ${
              stage.status === "complete"
                ? "text-foreground"
                : stage.status === "running"
                ? "text-foreground"
                : stage.status === "failed"
                ? "text-destructive"
                : "text-muted-foreground"
            }`}
          >
            {statusLabels[stage.status]}
          </span>
          {stage.attempts.length > 1 && (
            <span className="font-mono text-muted-foreground">
              {stage.attempts.length} {stage.attempts.length === 1 ? "attempt" : "attempts"}
            </span>
          )}
        </div>
      </button>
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
  const [activeReviewTab, setActiveReviewTab] = useState<"deck" | "brief" | "marketing" | "communication" | "design" | "governance">("deck");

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
        stage.id !== event.stage
          ? stage
          : (() => {
              const existingAttempt = stage.attempts.find((attempt) => attempt.attempt === event.attempt);
              const nextAttempt: StageAttempt = {
                attempt: event.attempt,
                status: event.status === "started" || event.status === "streaming" ? "running" : event.status,
                systemPrompt: event.systemPrompt || existingAttempt?.systemPrompt || "",
                prompt: event.prompt || existingAttempt?.prompt || "",
                output: event.output ?? existingAttempt?.output ?? "",
                durationSeconds: event.durationSeconds ?? existingAttempt?.durationSeconds,
                error: event.error ?? existingAttempt?.error,
                governanceDecision:
                  event.governanceDecision ?? (event.status === "started" ? undefined : existingAttempt?.governanceDecision),
              };
              const attempts = [
                ...stage.attempts.filter((attempt) => attempt.attempt !== event.attempt),
                nextAttempt,
              ].sort((left, right) => left.attempt - right.attempt);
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
    if (inputRequest && nextFeedback && !running) {
      void runRequirement(requirement, { feedback: nextFeedback, checkpoint: inputRequest.checkpoint });
    }
  }

  const finalStage = trace.find((stage) => stage.id === "synthesis");
  const finalSummary =
    finalStage?.output ||
    (finalStage?.status === "failed"
      ? `Synthesis failed: ${finalStage.error || "The model was unavailable."}`
      : finalStage?.status === "complete"
      ? "The Lead completed synthesis but returned no text. Run the orchestration again."
      : "");
  const selectedStage = trace.find((stage) => stage.id === selectedStageId);
  const selectedStageResponse =
    selectedStage?.output ||
    selectedStage?.error ||
    (selectedStage?.status === "running"
      ? "Generating response…"
      : selectedStage?.status === "pending"
      ? "Waiting for this agent to execute."
      : "No response was returned.");
  const stageFor = (stageId: StageId) => trace.find((stage) => stage.id === stageId)!;
  const governanceStage = trace.find((stage) => stage.id === "governance");
  const governanceDecision = governanceStage?.governanceDecision;
  const showFinal = Boolean(finalSummary && !running);
  const canApprove = Boolean(
    showFinal && approvalCheckpoint && humanDecision !== "approved" && humanDecision !== "approved_with_conditions",
  );

  function approveFinal() {
    if (canApprove) setHumanDecision("approved");
  }

  function approveWithConditions() {
    if (canApprove) setHumanDecision("approved_with_conditions");
  }

  function requestRevision() {
    if (approvalCheckpoint && !running) {
      setHumanDecision("revision_requested");
      setInputRequest({
        questions: ["What should change in the executive summary or underlying plan?"],
        checkpoint: approvalCheckpoint,
      });
      setRevisionNote("Describe the requested changes so the Lead can revise and resubmit the work to Governance.");
    }
  }

  const reviewTabContent: Record<string, { title: string; content: string }> = {
    deck: { title: "Executive Summary Deck", content: finalSummary },
    brief: { title: "Master Brief", content: stageFor("lead")?.output || "Master brief not yet generated." },
    marketing: { title: "Marketing Deliverable", content: stageFor("marketing")?.output || "Marketing deliverable not yet generated." },
    communication: { title: "Communication Deliverable", content: stageFor("communication")?.output || "Communication deliverable not yet generated." },
    design: { title: "Design Deliverable", content: stageFor("design")?.output || "Design deliverable not yet generated." },
    governance: { title: "Governance Audit & Report", content: governanceStage?.output || "Governance review not yet generated." },
  };

  const completedCount = trace.filter((s) => s.status === "complete").length;
  const failedCount = trace.filter((s) => s.status === "failed").length;

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-foreground selection:text-background">
      <main className="mx-auto flex max-w-4xl flex-col px-4 py-12 sm:px-6 lg:py-16">
        {/* Header */}
        <header className="mb-10 flex flex-col gap-2 border-b border-border/60 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">
              <span>Orchestration Engine</span>
              <span>/</span>
              <span>Visual Pipeline</span>
            </div>
            <h1 className="mt-2 text-2xl font-medium tracking-tight sm:text-3xl">Agents Orchestrator</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Trace contracts, specialist deliverables, and governance sign-off in real time.
            </p>
          </div>
          {trace.length > 0 && (
            <div className="mt-4 flex items-center gap-3 font-mono text-xs text-muted-foreground sm:mt-0">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-foreground" />
                <span>
                  {completedCount} of {trace.length} complete
                </span>
              </div>
              {failedCount > 0 && (
                <div className="flex items-center gap-1 text-destructive">
                  <span>·</span>
                  <span>{failedCount} failed</span>
                </div>
              )}
            </div>
          )}
        </header>

        {/* Input Composer */}
        <section className="mb-8">
          <form onSubmit={submitRequirement} className="relative rounded-xl border border-border bg-card p-2 shadow-2xs transition focus-within:border-foreground/40 focus-within:ring-1 focus-within:ring-foreground/20">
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
              placeholder="Describe a goal or launch requirement to orchestrate..."
              rows={3}
              className="w-full resize-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none"
            />
            <div className="flex items-center justify-between border-t border-border/50 px-3 pt-2">
              <button
                type="button"
                disabled={running}
                onClick={() => void runRequirement(sampleRequirement)}
                className="text-xs text-muted-foreground transition hover:text-foreground disabled:opacity-50"
              >
                Use sample prompt
              </button>
              <div className="flex items-center gap-2">
                <span className="hidden font-mono text-[11px] text-muted-foreground/70 sm:inline">Enter to run</span>
                <Button type="submit" size="sm" disabled={!input.trim() || running} className="gap-1.5 px-3">
                  {running ? <Loader2 className="size-3.5 animate-spin" /> : <CornerDownLeft className="size-3.5" />}
                  <span>{running ? "Running..." : "Run"}</span>
                </Button>
              </div>
            </div>
          </form>
        </section>

        {/* Error / Failure Banner with Retry Action */}
        {(error || (failedCount > 0 && !running)) && (
          <div className="mb-8 flex flex-col justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 text-xs text-destructive">
              <CircleAlert className="size-4 shrink-0" />
              <span>
                {error ||
                  `${failedCount} stage${failedCount > 1 ? "s" : ""} failed after automatic retries. You can retry the workflow.`}
              </span>
            </div>
            {requirement && !running && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void runRequirement(requirement)}
                className="gap-1.5 border-destructive/30 text-xs text-destructive hover:bg-destructive/10"
              >
                <RotateCw className="size-3" />
                <span>Retry Workflow</span>
              </Button>
            )}
          </div>
        )}

        {/* Main Content Area */}
        {trace.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 py-16 text-center">
            <div className="flex size-10 items-center justify-center rounded-full border border-border bg-muted/30 text-muted-foreground">
              <Layers className="size-4" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">No active workflow</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Submit a requirement above or click "Use sample prompt" to watch the agents collaborate.
            </p>
          </div>
        ) : (
          <div className="space-y-8" aria-live="polite">
            {/* Active Requirement */}
            <div className="rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Active Requirement</span>
                {running && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                    <Loader2 className="size-3 animate-spin text-foreground" />
                    In progress
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">{requirement}</p>
            </div>

            {/* Visual Minimalist Flow Chart */}
            <section className="rounded-2xl border border-border/70 bg-muted/10 p-5 sm:p-7" aria-label="Visual Agent Flow Chart">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Agent Call Graph</span>
                  <p className="text-xs text-muted-foreground">Top-down delegation and validation loop</p>
                </div>
                <span className="text-[11px] text-muted-foreground">Click node to inspect</span>
              </div>

              <div className="mx-auto max-w-2xl">
                {/* 1. Lead */}
                <div className="mx-auto max-w-sm">
                  <FlowNode
                    stage={stageFor("lead")}
                    selected={selectedStageId === "lead"}
                    onSelect={() => setSelectedStageId("lead")}
                  />
                </div>

                {/* Connector: Lead -> Specialists */}
                <FlowConnector direction="fan-out" />

                {/* 2. Specialists (Marketing, Communication, Design) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(["marketing", "communication", "design"] as const).map((stageId) => (
                    <FlowNode
                      key={stageId}
                      stage={stageFor(stageId)}
                      selected={selectedStageId === stageId}
                      onSelect={() => setSelectedStageId(stageId)}
                    />
                  ))}
                </div>

                {/* Connector: Specialists -> Governance */}
                <FlowConnector direction="fan-in" />

                {/* 3. Governance */}
                <div className="mx-auto max-w-sm">
                  <FlowNode
                    stage={stageFor("governance")}
                    selected={selectedStageId === "governance"}
                    onSelect={() => setSelectedStageId("governance")}
                  />
                </div>

                {/* Connector: Governance -> Synthesis */}
                <FlowConnector direction="single" />

                {/* 4. Executive Synthesis */}
                <div className="mx-auto max-w-sm">
                  <FlowNode
                    stage={stageFor("synthesis")}
                    selected={selectedStageId === "synthesis"}
                    onSelect={() => setSelectedStageId("synthesis")}
                  />
                </div>
              </div>
            </section>

            {/* Handoff Timeline */}
            {handoffs.length > 0 && (
              <section className="rounded-xl border border-border/70 bg-card p-4" aria-labelledby="handoff-heading">
                <div className="mb-3 flex items-center justify-between">
                  <span id="handoff-heading" className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Handoff Communication Log
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">{handoffs.length} events</span>
                </div>
                <div className="space-y-2">
                  {handoffs.map((handoff, index) => (
                    <div
                      key={`${handoff.from}-${handoff.to}-${handoff.kind}-${handoff.attempt}-${index}`}
                      className="flex flex-col gap-1 rounded-lg border border-border/40 bg-muted/20 px-3 py-2 text-xs sm:flex-row sm:items-center sm:gap-3"
                    >
                      <div className="flex shrink-0 items-center gap-1.5 font-mono">
                        <span className="font-medium text-foreground capitalize">{handoff.from}</span>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <span className="font-medium text-foreground capitalize">{handoff.to}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                          {handoff.kind}
                        </span>
                      </div>
                      <span className="truncate text-muted-foreground">{handoff.message}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Input Required Callout */}
            {inputRequest && (
              <section className="rounded-xl border border-foreground/30 bg-muted/40 p-5" aria-labelledby="input-required-heading">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-foreground" />
                  <h2 id="input-required-heading" className="text-sm font-medium text-foreground">
                    Action Required: Clarification Needed
                  </h2>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  The Lead needs your direction to resolve open items before final synthesis:
                </p>
                <ul className="mt-3 space-y-1.5 border-l-2 border-border pl-3 text-xs text-foreground/90">
                  {inputRequest.questions.map((question, index) => (
                    <li key={`${question}-${index}`}>{question}</li>
                  ))}
                </ul>

                <form className="mt-4 space-y-3" onSubmit={submitFeedback}>
                  <textarea
                    value={feedback}
                    onChange={(event) => setFeedback(event.target.value)}
                    rows={3}
                    required
                    placeholder="Provide direction, decisions, or clarification..."
                    className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-foreground/40"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={!feedback.trim() || running}>
                      Submit & Resume
                    </Button>
                  </div>
                </form>
                {revisionNote && <p className="mt-2 text-xs text-muted-foreground">{revisionNote}</p>}
              </section>
            )}

            {/* Final Review & Sign-Off */}
            {showFinal && (
              <section className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-labelledby="final-review-heading">
                <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      Final Deliverables
                    </span>
                    <h2 id="final-review-heading" className="mt-0.5 text-lg font-medium text-foreground">
                      Review & Verification
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {governanceDecision && (
                      <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
                        {governanceDecisionLabels[governanceDecision]}
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
                      {humanDecisionLabels[humanDecision]}
                    </span>
                  </div>
                </div>

                {/* Minimalist Tab Navigation */}
                <nav className="mt-4 flex flex-wrap gap-1 border-b border-border/40 pb-2" aria-label="Deliverable tabs">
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
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                        activeReviewTab === tab.id
                          ? "bg-foreground text-background"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </nav>

                {/* Tab Output Body */}
                <div className="mt-5 rounded-lg border border-border/50 bg-muted/10 p-5">
                  <div className="mb-4 flex items-center justify-between border-b border-border/40 pb-2">
                    <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                      {reviewTabContent[activeReviewTab].title}
                    </span>
                  </div>
                  <MarkdownContent content={reviewTabContent[activeReviewTab].content} />
                </div>

                {/* Human Sign-Off Action Bar */}
                <div className="mt-6 flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="text-xs font-mono text-muted-foreground">Sign-off Status: </span>
                    <span className="text-xs font-medium text-foreground">{humanDecisionLabels[humanDecision]}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={running} onClick={requestRevision}>
                      Request Revision
                    </Button>
                    {governanceDecision !== "approved" && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!canApprove || humanDecision === "approved_with_conditions"}
                        onClick={approveWithConditions}
                      >
                        Approve with Conditions
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canApprove || humanDecision === "approved"}
                      onClick={approveFinal}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
                {revisionNote && <p className="mt-3 text-xs text-muted-foreground">{revisionNote}</p>}
              </section>
            )}
          </div>
        )}

        {/* Stage Inspector Drawer */}
        <Drawer direction="right" open={Boolean(selectedStage)} onOpenChange={(open) => !open && setSelectedStageId(null)}>
          {selectedStage && (
            <DrawerContent className="w-full max-w-lg overflow-y-auto sm:max-w-xl">
              <DrawerHeader className="border-b border-border/60 pb-4 pr-12">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  <span>{selectedStage.role}</span>
                  <span>·</span>
                  <span>{statusLabels[selectedStage.status]}</span>
                  {selectedStage.durationSeconds !== undefined && (
                    <>
                      <span>·</span>
                      <span>{selectedStage.durationSeconds.toFixed(1)}s</span>
                    </>
                  )}
                </div>
                <DrawerTitle className="mt-1 text-lg font-medium">{selectedStage.name}</DrawerTitle>
                <DrawerDescription className="text-xs text-muted-foreground">{selectedStage.responsibility}</DrawerDescription>
                <DrawerClose asChild>
                  <button
                    type="button"
                    className="absolute right-4 top-4 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    aria-label="Close inspector"
                  >
                    <X className="size-4" />
                  </button>
                </DrawerClose>
              </DrawerHeader>

              <div className="space-y-6 p-5 text-xs">
                {/* Failure Notice & Retry Action in Drawer */}
                {selectedStage.status === "failed" && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium text-destructive">
                        <CircleAlert className="size-4 shrink-0" />
                        <span>Execution Failed</span>
                      </div>
                      {requirement && !running && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void runRequirement(requirement)}
                          className="gap-1 text-xs border-destructive/30 text-destructive hover:bg-destructive/10"
                        >
                          <RotateCw className="size-3" />
                          Retry Workflow
                        </Button>
                      )}
                    </div>
                    {selectedStage.error && (
                      <p className="mt-2 font-mono text-[11px] leading-relaxed text-destructive/90">
                        {selectedStage.error}
                      </p>
                    )}
                  </div>
                )}

                {/* Context */}
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Context Input</span>
                  <div className="mt-1.5 rounded-lg border border-border/60 bg-muted/20 p-3 leading-relaxed text-foreground/90">
                    {selectedStage.context}
                  </div>
                  {selectedStage.deliverables && (
                    <div className="mt-2 text-muted-foreground">
                      <span className="font-medium text-foreground">Target Deliverables: </span>
                      {selectedStage.deliverables}
                    </div>
                  )}
                </div>

                {/* Output */}
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Output</span>
                  <div className="mt-1.5 rounded-lg border border-border/60 bg-card p-4 leading-relaxed">
                    <MarkdownContent content={selectedStageResponse} />
                  </div>
                </div>

                {/* System Prompt Collapsible */}
                <details className="group rounded-lg border border-border/60 bg-muted/10 p-3">
                  <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground">
                    System Prompt
                  </summary>
                  <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-muted-foreground">
                    {selectedStage.systemPrompt || "Waiting for stage initialization."}
                  </pre>
                </details>

                {/* History of attempts if > 1 */}
                {selectedStage.attempts.length > 1 && (
                  <details className="group rounded-lg border border-border/60 bg-muted/10 p-3" open>
                    <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground">
                      Attempt History ({selectedStage.attempts.length})
                    </summary>
                    <div className="mt-3 space-y-3">
                      {selectedStage.attempts.map((attempt) => (
                        <div key={attempt.attempt} className="rounded border border-border/40 bg-card p-3">
                          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                            <span>Attempt {attempt.attempt}</span>
                            <span className={attempt.status === "complete" ? "text-foreground" : "text-destructive"}>
                              {statusLabels[attempt.status]}
                              {attempt.durationSeconds !== undefined ? ` · ${attempt.durationSeconds.toFixed(1)}s` : ""}
                            </span>
                          </div>
                          {attempt.error && (
                            <p className="mb-2 text-[11px] text-destructive">{attempt.error}</p>
                          )}
                          <MarkdownContent content={attempt.output || attempt.error || "No output recorded."} />
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {/* Governance Decision */}
                {selectedStage.governanceDecision && (
                  <div className="rounded-lg border border-border bg-muted/30 p-3 text-center font-medium">
                    {selectedStage.output
                      ? governanceDecisionLabels[selectedStage.governanceDecision]
                      : "Governance review pending rerun."}
                  </div>
                )}
              </div>
            </DrawerContent>
          )}
        </Drawer>
      </main>
    </div>
  );
}
