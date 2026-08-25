import { expect, test } from "bun:test";
import { POST } from "../app/api/orchestrate/route";
import { isWorkflowCheckpoint, orchestrate } from "./orchestration";

const masterBrief = "# Master brief\nBrief\n# Delegated task contracts\n## Marketing\nMarketing task\n## Communication\nCommunication task\n## Design\nDesign task";

function governance(decision, revisions = "Marketing: NONE\nCommunication: NONE\nDesign: NONE", human = "Decision: NO\nQuestions:\n- NONE") {
  return `# Governance decision\nDecision: ${decision}\n# Revision assignments\n${revisions}\n# Human input required\n${human}`;
}

function runner(responses, calls) {
  return async ({ stage, prompt, onDelta }) => {
    calls.push({ stage, prompt });
    const output = responses[stage].shift() ?? "";
    onDelta(output);
    return output;
  };
}

test("agent-owned gaps rerun only assigned specialists before approval", async () => {
  const events = [];
  const calls = [];
  await orchestrate({
    requirement: "Launch product X",
    runAgent: runner({ lead: [masterBrief], marketing: ["draft", "revision"], communication: ["communication"], design: ["design"], governance: [governance("NEEDS_REVISION", "Marketing: REQUIRED add proof\nCommunication: NONE\nDesign: NONE"), governance("APPROVED")], synthesis: ["# Decision\nApproved"] }, calls),
    emit: (event) => events.push(event),
  });

  expect(calls.filter((call) => call.stage === "marketing")).toHaveLength(2);
  expect(calls.filter((call) => call.stage === "communication")).toHaveLength(1);
  expect(events.some((event) => event.eventType === "input_required")).toBe(false);
  expect(events.some((event) => event.eventType === "approval_ready")).toBe(true);
});

test("owner decisions pause the workflow with questions and provide an executive summary deck", async () => {
  const events = [];
  await orchestrate({
    requirement: "Launch product X",
    runAgent: runner({ lead: [masterBrief, "# Questions\n- Which privacy evidence can the launch claim?"], marketing: ["marketing"], communication: ["communication"], design: ["design"], governance: [governance("NEEDS_REVISION", "Marketing: NONE\nCommunication: NONE\nDesign: NONE", "Decision: YES\nQuestions:\n- Which privacy evidence can the launch claim?")], synthesis: ["# Decision\nConditional Approval"] }, []),
    emit: (event) => events.push(event),
  });

  const input = events.find((event) => event.eventType === "input_required");
  expect(input.questions).toEqual(["Which privacy evidence can the launch claim?"]);
  expect(events.some((event) => event.eventType === "stage" && event.stage === "synthesis")).toBe(true);
  expect(isWorkflowCheckpoint(input.checkpoint)).toBe(true);
});

test("human feedback resumes from a checkpoint and can reach approval", async () => {
  const events = [];
  const calls = [];
  const checkpoint = {
    masterBrief,
    specialistOutputs: { marketing: "old marketing", communication: "old communication", design: "old design" },
    governanceOutput: governance("NEEDS_REVISION", "Marketing: NONE\nCommunication: NONE\nDesign: NONE", "Decision: YES\nQuestions:\n- Which privacy evidence can the launch claim?"),
    attempts: { lead: 2, marketing: 1, communication: 1, design: 1, governance: 1, synthesis: 0 },
  };
  await orchestrate({
    requirement: "Launch product X",
    resume: { checkpoint, feedback: "We have an independently audited encryption report." },
    runAgent: runner({ lead: ["# Updated master brief\nUpdated brief\n# Delegated task contracts\n## Marketing\nMarketing task\n## Communication\nCommunication task\n## Design\nDesign task\n# Impacted specialist assignments\nMarketing: REQUIRED add the evidence\nCommunication: NONE\nDesign: NONE"], marketing: ["revised marketing"], communication: [], design: [], governance: [governance("APPROVED")], synthesis: ["# Decision\nApproved"] }, calls),
    emit: (event) => events.push(event),
  });

  expect(calls[0].prompt).toContain("independently audited encryption report");
  expect(calls.filter((call) => call.stage === "marketing")).toHaveLength(1);
  expect(calls.filter((call) => call.stage === "communication")).toHaveLength(0);
  expect(events.some((event) => event.eventType === "approval_ready")).toBe(true);
});

test("unresolved automatic revisions pause for human input while synthesizing reviewable caveats", async () => {
  const events = [];
  await orchestrate({
    requirement: "Launch product X",
    runAgent: runner({ lead: [masterBrief, "# Questions\n- Which success metric should govern the launch?"], marketing: ["marketing"], communication: ["communication"], design: ["design"], governance: [governance("NEEDS_REVISION")], synthesis: ["# Decision\nReview Needed"] }, []),
    emit: (event) => events.push(event),
  });

  expect(events.some((event) => event.eventType === "input_required")).toBe(true);
  expect(events.some((event) => event.eventType === "stage" && event.stage === "synthesis")).toBe(true);
  expect(isWorkflowCheckpoint({})).toBe(false);
});

test("the API rejects empty feedback and malformed checkpoints", async () => {
  const response = await POST(new Request("http://local/api/orchestrate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ requirement: "Launch product X", feedback: "", checkpoint: {} }),
  }));

  expect(response.status).toBe(400);
});
