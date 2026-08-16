"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";

type StageId = "lead" | "marketing" | "communication" | "design" | "governance" | "synthesis";
type StageStatus = "pending" | "running" | "complete" | "failed";
type GovernanceDecision = "approved" | "needs_revision" | "rejected";
type HumanDecision = "pending" | "approved" | "revision_requested";

type TraceStage = {
  id: StageId;
  name: string;
  responsibility: string;
  context: string;
  deliverables?: string;
  status: StageStatus;
  prompt: string;
  output: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
};

type StageEvent = Omit<TraceStage, "id" | "name" | "responsibility" | "context" | "status"> & {
  stage: StageId;
  status: "started" | "streaming" | "complete" | "failed";
};

const stageDefinitions: Array<Omit<TraceStage, "status" | "prompt" | "output" | "durationSeconds" | "error">> = [
  { id: "lead", name: "Lead", responsibility: "Assess brand fit, form the master brief, and delegate contracts.", context: "User requirement + brand direction" },
  { id: "marketing", name: "Marketing", responsibility: "Define audience, value, and market positioning.", context: "Master brief + marketing slice only", deliverables: "Campaign brief, CEP, three forces" },
  { id: "communication", name: "Communication", responsibility: "Shape the verbal identity, story, and key messages.", context: "Master brief + communication slice only", deliverables: "Key messages, copy, content audit" },
  { id: "design", name: "Design", responsibility: "Set visual direction and touchpoint rules.", context: "Master brief + design slice only", deliverables: "Visual brief, master layout, look, touchpoint rules" },
  { id: "governance", name: "Governance", responsibility: "Check evidence, claims, policy, and category boundaries.", context: "Master brief + all specialist outputs" },
  { id: "synthesis", name: "Synthesis", responsibility: "Turn validated work into an executive summary deck.", context: "Validated outputs + governance decision" },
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
  pending: "Pending human approval",
  approved: "Approved by human",
  revision_requested: "Revision requested",
};

const sampleRequirement = "Launch a privacy-first productivity product for small creative teams.";

function createTrace(): TraceStage[] {
  return stageDefinitions.map((stage) => ({
    ...stage,
    status: "pending",
    prompt: "",
    output: "",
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

export function Chat() {
  const [input, setInput] = useState("");
  const [requirement, setRequirement] = useState("");
  const [trace, setTrace] = useState<TraceStage[]>([]);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [humanDecision, setHumanDecision] = useState<HumanDecision>("pending");
  const [revisionNote, setRevisionNote] = useState("");

  function applyEvent(event: StageEvent) {
    setTrace((currentTrace) =>
      currentTrace.map((stage) =>
        stage.id !== event.stage
          ? stage
          : {
              ...stage,
              status: event.status === "started" || event.status === "streaming" ? "running" : event.status,
              prompt: event.prompt || stage.prompt,
              output: event.output ?? stage.output,
              durationSeconds: event.durationSeconds,
              error: event.error,
              governanceDecision: event.governanceDecision ?? stage.governanceDecision,
            },
      ),
    );
  }

  async function runRequirement(nextRequirement: string) {
    setError("");
    setTrace(createTrace());
    setRequirement(nextRequirement);
    setInput("");
    setHumanDecision("pending");
    setRevisionNote("");
    setRunning(true);

    try {
      const response = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requirement: nextRequirement }),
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
          if (line.trim()) applyEvent(JSON.parse(line) as StageEvent);
        }

        if (done) break;
      }

      if (buffer.trim()) applyEvent(JSON.parse(buffer) as StageEvent);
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

  const finalSummary = trace.find((stage) => stage.id === "synthesis")?.output;
  const governanceDecision = trace.find((stage) => stage.id === "governance")?.governanceDecision;
  const canApprove = Boolean(finalSummary && !running && governanceDecision === "approved" && humanDecision !== "revision_requested");

  function approveFinal() {
    if (canApprove) setHumanDecision("approved");
  }

  function requestRevision() {
    if (finalSummary && !running) {
      setHumanDecision("revision_requested");
      setRevisionNote("Human review requested changes to the executive summary.");
    }
  }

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

              <div className="space-y-3">
                {trace.map((stage, index) => (
                  <details key={stage.id} open={stage.status === "running" || stage.status === "failed"} className="group rounded-xl border border-[var(--border)] p-4 sm:p-5">
                    <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-[var(--primary-foreground)]">{index + 1}</span>
                        <div>
                          <h2 className="font-semibold">{stage.name}</h2>
                          <p className="mt-1 text-sm text-[var(--muted-foreground)]">{stage.responsibility}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {stage.durationSeconds !== undefined && <span className="text-xs text-[var(--muted-foreground)]">{stage.durationSeconds} s</span>}
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${stage.status === "complete" ? "bg-green-100 text-green-700" : stage.status === "failed" ? "bg-red-100 text-red-700" : stage.status === "running" ? "bg-blue-100 text-blue-700" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}>{statusLabels[stage.status]}</span>
                      </div>
                    </summary>

                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-lg bg-[var(--muted)] p-3"><dt className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Prompt</dt><dd className="text-sm leading-6"><MarkdownContent content={stage.prompt || "Waiting for the previous stage."} /></dd></div>
                      <div className="rounded-lg bg-[var(--muted)] p-3"><dt className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Context slice</dt><dd className="leading-6">{stage.context}</dd></div>
                      {stage.deliverables && <div className="rounded-lg bg-[var(--muted)] p-3"><dt className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Required deliverables</dt><dd className="leading-6">{stage.deliverables}</dd></div>}
                    </dl>

                    {(stage.output || stage.error || stage.status === "running") && <div className="mt-3 rounded-lg border border-[var(--border)] p-3 text-sm leading-6"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{stage.error ? "Error" : stage.status === "running" ? "Live response" : "Output"}</p><MarkdownContent content={stage.output || stage.error || "Generating response…"} /></div>}
                    {stage.governanceDecision && <p className={`mt-3 rounded-lg p-3 text-sm font-medium ${stage.governanceDecision === "approved" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{governanceDecisionLabels[stage.governanceDecision]}. Synthesis cannot be approved until this gate passes.</p>}
                  </details>
                ))}
              </div>

              {finalSummary && <section className="rounded-xl border-2 border-[var(--primary)] bg-[var(--muted)] p-5 text-sm leading-6" aria-labelledby="final-summary"><p id="final-summary" className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Executive summary deck</p><MarkdownContent content={finalSummary} /><div className="mt-5 border-t border-[var(--border)] pt-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Human decision</p><p className={`mt-1 font-medium ${humanDecision === "approved" ? "text-green-700" : humanDecision === "revision_requested" ? "text-amber-700" : ""}`}>{humanDecisionLabels[humanDecision]}</p></div><div className="flex gap-2"><Button type="button" variant="outline" disabled={running} onClick={requestRevision}>Request revision</Button><Button type="button" disabled={!canApprove || humanDecision === "approved"} onClick={approveFinal}>Approve</Button></div></div>{governanceDecision !== "approved" && <p className="mt-3 text-xs text-amber-700">Governance must approve the work before human approval is available.</p>}{revisionNote && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{revisionNote}</p>}</div></section>}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
