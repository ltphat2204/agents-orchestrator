"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";

type StageStatus = "pending" | "running" | "complete";

type TraceStage = {
  id: string;
  name: string;
  responsibility: string;
  prompt: string;
  context: string;
  status: StageStatus;
};

const stageDefinitions = [
  {
    id: "lead",
    name: "Lead",
    responsibility: "Clarify the request and form the master brief.",
    prompt: (requirement: string) => `Clarify and decompose this requirement: “${requirement}”`,
    context: (requirement: string) => `User requirement: ${requirement}`,
  },
  {
    id: "marketing",
    name: "Marketing",
    responsibility: "Define audience, value, and market positioning.",
    prompt: (requirement: string) => `Define audience, value proposition, and positioning for “${requirement}”.`,
    context: () => "Master brief → audience, value proposition, market positioning",
  },
  {
    id: "communication",
    name: "Communication",
    responsibility: "Shape the verbal identity, story, and key messages.",
    prompt: (requirement: string) => `Define the voice, story, and key messages for “${requirement}”.`,
    context: () => "Master brief → verbal identity, story, key messages",
  },
  {
    id: "design",
    name: "Design",
    responsibility: "Set visual direction and touchpoint rules.",
    prompt: (requirement: string) => `Set the visual direction and touchpoint rules for “${requirement}”.`,
    context: () => "Master brief → visual direction, layout, touchpoints",
  },
  {
    id: "governance",
    name: "Governance",
    responsibility: "Check evidence, claims, policy, and category boundaries.",
    prompt: () => "Review the brief and specialist outputs for evidence, claims, and policy boundaries.",
    context: () => "Master brief + marketing + communication + design outputs",
  },
  {
    id: "synthesis",
    name: "Synthesis",
    responsibility: "Turn validated work into an executive summary.",
    prompt: (requirement: string) => `Synthesize the validated work into an executive summary for “${requirement}”.`,
    context: () => "Validated specialist outputs + governance decision",
  },
] as const;

const chatTransport = new DefaultChatTransport({ api: "/api/chat" });

function createTrace(requirement: string): TraceStage[] {
  return stageDefinitions.map((stage, index) => ({
    id: stage.id,
    name: stage.name,
    responsibility: stage.responsibility,
    prompt: stage.prompt(requirement),
    context: stage.context(requirement),
    status: index === 0 ? "running" : "pending",
  }));
}

const statusLabels: Record<StageStatus, string> = {
  pending: "Waiting",
  running: "Running",
  complete: "Complete",
};

export function Chat() {
  const [input, setInput] = useState("");
  const [requirement, setRequirement] = useState("");
  const [trace, setTrace] = useState<TraceStage[]>([]);
  const { messages, sendMessage, status, error } = useChat({ transport: chatTransport });

  function submitRequirement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextRequirement = input.trim();
    if (!nextRequirement) return;

    setRequirement(nextRequirement);
    setInput("");
    setTrace(createTrace(nextRequirement));
    void sendMessage({ text: nextRequirement });
  }

  const leadResponse = messages
    .filter((message) => message.role === "assistant")
    .at(-1)
    ?.parts.filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-foreground)]">
          Agents Orchestrator
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Trace the work, not just the answer.</h1>
        <p className="mt-3 max-w-2xl text-[var(--muted-foreground)]">
          Submit a requirement to see how the lead, specialist, governance, and synthesis stages work together.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
        <form className="border-b border-[var(--border)] p-4 sm:p-6" onSubmit={submitRequirement}>
          <label htmlFor="requirement" className="mb-2 block text-sm font-medium">
            Requirement
          </label>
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
            <Button type="submit" disabled={!input.trim()} className="self-end sm:self-center">
              Run trace
            </Button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted-foreground)]">Press Enter to run. Shift+Enter for a new line.</p>
        </form>

        <div className="space-y-5 p-4 sm:p-6" aria-live="polite">
          {trace.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--muted-foreground)]">
              Your six-stage orchestration trace will appear here.
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-[var(--muted)] p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Submitted requirement</p>
                <p className="text-sm leading-6">{requirement}</p>
              </div>

              {(leadResponse || status === "streaming" || error) && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Lead response
                  </p>
                  <p className="whitespace-pre-wrap text-sm leading-6">
                    {leadResponse || (error ? error.message : "Lead agent is thinking…")}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {trace.map((stage, index) => {
                  const visibleStatus: StageStatus =
                    stage.id === "lead"
                      ? status === "ready" && messages.length > 1
                        ? "complete"
                        : status === "error"
                          ? "complete"
                          : "running"
                      : stage.status;

                  return (
                    <article key={stage.id} className="rounded-xl border border-[var(--border)] p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-[var(--primary-foreground)]">
                          {index + 1}
                        </span>
                        <div>
                          <h2 className="font-semibold">{stage.name}</h2>
                          <p className="mt-1 text-sm text-[var(--muted-foreground)]">{stage.responsibility}</p>
                        </div>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${visibleStatus === "complete" ? "bg-green-100 text-green-700" : visibleStatus === "running" ? "bg-blue-100 text-blue-700" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}>
                        {statusLabels[visibleStatus]}
                      </span>
                      </div>

                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-lg bg-[var(--muted)] p-3">
                        <dt className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Prompt</dt>
                        <dd className="leading-6">{stage.prompt}</dd>
                      </div>
                      <div className="rounded-lg bg-[var(--muted)] p-3">
                        <dt className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Context slice</dt>
                        <dd className="leading-6">{stage.context}</dd>
                      </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
