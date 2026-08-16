import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";

const router = createOpenAICompatible({
  name: "9router",
  apiKey: process.env.NINE_ROUTER_API_KEY,
  baseURL: process.env.NINE_ROUTER_BASE_URL ?? "http://localhost:20128/v1",
});

const model = router.chatModel(process.env.NINE_ROUTER_MODEL ?? "oc/deepseek-v4-flash-free");

type StageId = "lead" | "marketing" | "communication" | "design" | "governance" | "synthesis";
type StageStatus = "started" | "streaming" | "complete" | "failed";
type GovernanceDecision = "approved" | "needs_revision" | "rejected";

type StageEvent = {
  stage: StageId;
  status: StageStatus;
  prompt: string;
  output?: string;
  durationSeconds?: number;
  error?: string;
  governanceDecision?: GovernanceDecision;
};

const specialistSlices = {
  marketing: {
    context: "Audience, value proposition, market positioning, and competitive framing.",
    contract: "# Campaign brief\n# CEP\n# Three forces",
  },
  communication: {
    context: "Verbal identity, voice, story, key messages, and content direction.",
    contract: "# Key messages\n# Copy\n# Content audit",
  },
  design: {
    context: "Visual direction, layout principles, and priority touchpoints.",
    contract: "# Visual brief\n# Master layout\n# Look\n# Touchpoint rules",
  },
} as const;

function parseGovernanceDecision(output: string): GovernanceDecision {
  const decision = output.match(/decision\s*:\s*(approved|needs[_ -]revision|rejected)/i)?.[1].toLowerCase();
  if (decision === "approved") return "approved";
  if (decision === "rejected") return "rejected";
  return "needs_revision";
}

function encodeEvent(event: StageEvent) {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}

function elapsedSeconds(startedAt: number) {
  return Math.round((Date.now() - startedAt) / 100) / 10;
}

async function runStage(
  stage: StageId,
  prompt: string,
  emit: (event: StageEvent) => void,
  completeData?: (output: string) => Partial<StageEvent>,
) {
  const startedAt = Date.now();
  let output = "";
  emit({ stage, status: "started", prompt });

  try {
    const result = streamText({
      model,
      system: "You are one stage in a sequential multi-agent orchestration demo. Be specific, concise, and label assumptions.",
      prompt,
      abortSignal: AbortSignal.timeout(30_000),
    });
    for await (const delta of result.textStream) {
      output += delta;
      emit({ stage, status: "streaming", prompt: "", output });
    }

    const finalOutput = output.trim();
    emit({ stage, status: "complete", prompt: "", output: finalOutput, durationSeconds: elapsedSeconds(startedAt), ...completeData?.(finalOutput) });
    return finalOutput;
  } catch (error) {
    const message = error instanceof Error ? error.message : "The agent failed unexpectedly.";
    emit({ stage, status: "failed", prompt: "", output, error: message, durationSeconds: elapsedSeconds(startedAt) });
    throw error;
  }
}

export async function POST(request: Request) {
  let body: { requirement?: unknown };

  try {
    body = (await request.json()) as { requirement?: unknown };
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const requirement = typeof body.requirement === "string" ? body.requirement.trim() : "";
  if (!requirement) {
    return Response.json({ error: "requirement must be a non-empty string" }, { status: 400 });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: StageEvent) => controller.enqueue(encodeEvent(event));

      try {
        const masterBrief = await runStage(
          "lead",
          `Assess brand fit before delegating work. Return exactly these headings:\n\n# Brand-fit decision\nState FIT, FIT WITH CONDITIONS, or NOT A FIT, with a one-sentence reason.\n\n# Master brief\n## Objective\n## Audience\n## Positioning\n## Constraints\n## Success criteria\n\n# Delegated task contracts\n## Marketing\nState the exact marketing question and required deliverables.\n## Communication\nState the exact communication question and required deliverables.\n## Design\nState the exact design question and required deliverables.\n\nRequirement:\n${requirement}`,
          emit,
        );

        const specialistOutputs = {} as Record<keyof typeof specialistSlices, string>;
        for (const stage of ["marketing", "communication", "design"] as const) {
          specialistOutputs[stage] = await runStage(
            stage,
            `Use only the master brief and your assigned context slice. Do not solve the other specialists' work or delegate work. Return exactly these headings:\n${specialistSlices[stage].contract}\n\nMaster brief:\n${masterBrief}\n\nAssigned context slice:\n${specialistSlices[stage].context}`,
            emit,
          );
        }

        const governance = await runStage(
          "governance",
          `Validate the master brief and all specialist outputs. Return exactly these headings:\n\n# Governance decision\nDecision: APPROVED, NEEDS_REVISION, or REJECTED\n\n# Fact-vs-Claim tagging\nTag material statements as FACT, CLAIM, or ASSUMPTION.\n\n# Proof-system checks\nList evidence required for each material claim.\n\n# Language policy\nList language that must be kept, softened, or removed.\n\n# Category codes\nList applicable category codes or NONE.\n\n# Touchpoint types\nList affected touchpoints or NONE.\n\n# Revision notes\nList required changes or NONE. Any unsupported claim, missing proof, policy risk, or category boundary issue requires NEEDS_REVISION or REJECTED.\n\nMaster brief:\n${masterBrief}\n\nMarketing:\n${specialistOutputs.marketing}\n\nCommunication:\n${specialistOutputs.communication}\n\nDesign:\n${specialistOutputs.design}`,
          emit,
          (output) => ({ governanceDecision: parseGovernanceDecision(output) }),
        );

        const governanceDecision = parseGovernanceDecision(governance);

        await runStage(
          "synthesis",
          `Synthesize a compact executive summary deck. Return exactly these headings:\n\n# Decision\n# Rationale\n# Specialist recommendations\n## Marketing\n## Communication\n## Design\n# Risks\n# Governance notes\n# Next actions\n\nPreserve caveats and make actions concrete. Governance decision is ${governanceDecision}; if it is not APPROVED, the Decision section must say REVISION REQUIRED and must not describe the work as approved.\n\nMaster brief:\n${masterBrief}\n\nMarketing:\n${specialistOutputs.marketing}\n\nCommunication:\n${specialistOutputs.communication}\n\nDesign:\n${specialistOutputs.design}\n\nGovernance:\n${governance}`,
          emit,
        );
      } catch {
        // The failed stage has already been sent to the client.
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "Content-Type": "application/x-ndjson; charset=utf-8",
    },
  });
}
