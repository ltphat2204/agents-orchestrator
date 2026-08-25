import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";
import { isWorkflowCheckpoint, orchestrate, type AgentRunner, type OrchestrationEvent } from "@/lib/orchestration";

const router = createOpenAICompatible({
  name: "9router",
  apiKey: process.env.NINE_ROUTER_API_KEY,
  baseURL: process.env.NINE_ROUTER_BASE_URL ?? "http://localhost:20128/v1",
});

const model = router.chatModel(process.env.NINE_ROUTER_MODEL ?? "oc/deepseek-v4-flash-free");

function encodeEvent(event: OrchestrationEvent) {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}

const runAgent: AgentRunner = async ({ prompt, systemPrompt, onDelta }) => {
  const result = streamText({ model, system: systemPrompt, prompt, abortSignal: AbortSignal.timeout(120_000) });
  let output = "";
  for await (const delta of result.textStream) {
    output += delta;
    onDelta(delta);
  }
  return output;
};

export async function POST(request: Request) {
  let body: { requirement?: unknown; feedback?: unknown; checkpoint?: unknown };

  try {
    body = (await request.json()) as { requirement?: unknown; feedback?: unknown; checkpoint?: unknown };
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const requirement = typeof body.requirement === "string" ? body.requirement.trim() : "";
  if (!requirement) return Response.json({ error: "requirement must be a non-empty string" }, { status: 400 });
  const hasResumeData = body.feedback !== undefined || body.checkpoint !== undefined;
  const feedback = typeof body.feedback === "string" ? body.feedback.trim() : "";
  const checkpoint = isWorkflowCheckpoint(body.checkpoint) ? body.checkpoint : undefined;
  if (hasResumeData && (!feedback || !checkpoint)) {
    return Response.json({ error: "feedback must be non-empty and checkpoint must be a valid in-session workflow checkpoint" }, { status: 400 });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await orchestrate({ requirement, runAgent, emit: (event) => controller.enqueue(encodeEvent(event)), resume: checkpoint ? { feedback, checkpoint } : undefined });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Cache-Control": "no-cache, no-transform", "Content-Type": "application/x-ndjson; charset=utf-8" },
  });
}
