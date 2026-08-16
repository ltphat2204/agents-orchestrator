"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";

export function Chat() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const isBusy = status === "submitted" || status === "streaming";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
          Agents Orchestrator
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Start with a requirement.
        </h1>
        <p className="mt-3 max-w-2xl text-[var(--muted)]">
          This chat is connected to your local 9Router. The lead-agent workflow can be added on top of this same server-side connection.
        </p>
      </header>

      <section className="flex flex-1 flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
        <div className="flex-1 space-y-5 p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--muted)]">
              Try: “Plan a launch for a new productivity product.”
            </div>
          ) : null}

          {messages.map((message) => (
            <div key={message.id} className={message.role === "user" ? "ml-auto max-w-[85%]" : "max-w-[85%]"}>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                {message.role === "user" ? "You" : "Lead agent"}
              </p>
              <div className={message.role === "user" ? "rounded-2xl rounded-tr-sm bg-[var(--accent)] px-4 py-3 text-white" : "rounded-2xl rounded-tl-sm bg-[#eef2f8] px-4 py-3"}>
                {message.parts.map((part, index) =>
                  part.type === "text" ? <p key={`${message.id}-${index}`} className="whitespace-pre-wrap text-sm leading-6">{part.text}</p> : null,
                )}
              </div>
            </div>
          ))}

          {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
        </div>

        <form
          className="border-t border-[var(--border)] p-4 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!input.trim() || isBusy) return;
            sendMessage({ text: input });
            setInput("");
          }}
        >
          <div className="flex gap-3">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="What do you want to orchestrate?"
              rows={2}
              className="min-h-12 flex-1 resize-none rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-blue-100"
              aria-label="Message"
            />
            <Button type="submit" disabled={isBusy || !input.trim()} className="self-end">
              {isBusy ? "Thinking..." : "Send"}
            </Button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Press Enter to send. Shift+Enter for a new line.</p>
        </form>
      </section>
    </main>
  );
}
