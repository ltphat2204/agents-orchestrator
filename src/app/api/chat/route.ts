import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

const router = createOpenAICompatible({
  name: "9router",
  apiKey: process.env.NINE_ROUTER_API_KEY,
  baseURL: process.env.NINE_ROUTER_BASE_URL ?? "http://localhost:20128/v1",
});

export async function POST(request: Request) {
  const { messages } = (await request.json()) as { messages: UIMessage[] };

  if (!Array.isArray(messages)) {
    return Response.json({ error: "messages must be an array" }, { status: 400 });
  }

  const result = streamText({
    model: router.chatModel(process.env.NINE_ROUTER_MODEL ?? "oc/deepseek-v4-flash-free"),
    system:
      "You are the lead agent for an agents orchestration demo. Be concise, useful, and explain when a request would benefit from delegated specialist work.",
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
