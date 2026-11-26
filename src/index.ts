import { buildAgentWorkflow } from "./graph/workflow.js";
import { GitHubIssue } from "./types.js";
import { getMCPClient } from "./graph/nodes.js";

async function main() {
  console.log("==================================================================");
  console.log("🤖 Autonomous GitHub Issue Triage & Bug Resolver Agent");
  console.log("   Stack: TypeScript, LangGraph, LangChain, RAG, & MCP");
  console.log("==================================================================");

  // 1. Simulate an incoming GitHub Issue
  const sampleIssue: GitHubIssue = {
    id: "482",
    title: "User sessions fail with 401 Unauthorized error after token expiration",
    body: `When active users stay on the dashboard for longer than 15 minutes, API requests start failing
with 401 Unauthorized ('TOKEN_EXPIRED'). The client application does not automatically refresh the auth token,
forcing users to hard-refresh or re-login.`,
    author: "frontend-team",
    labels: ["bug", "auth", "p1"],
    repo: "acme-corp/web-platform"
  };

  console.log(`\n📥 [Event Trigger] Incoming Issue #${sampleIssue.id}: "${sampleIssue.title}"`);
  console.log(`   Author: @${sampleIssue.author} | Labels: [${sampleIssue.labels.join(", ")}]`);

  // 2. Initialize LangGraph Workflow
  const app = buildAgentWorkflow();
  const threadId = `issue-${sampleIssue.id}`;
  const config = { configurable: { thread_id: threadId } };

  // 3. Phase 1: Run graph up to Human-in-the-Loop checkpoint
  console.log("\n--- [PHASE 1: Autonomous Triage, RAG, & MCP Draft Fix] ---");
  let state = await app.invoke(
    {
      issue: sampleIssue,
      humanApproved: false
    },
    config
  );

  // 4. Inspect State at HITL review point
  console.log("\n==================================================================");
  console.log("🛑 [LEVEL 3: HUMAN-IN-THE-LOOP (HITL) CHECKPOINT]");
  console.log("==================================================================");
  console.log(`📌 Issue ID: #${state.issue.id}`);
  console.log(`⚡ Assessed Severity: [${state.severity?.toUpperCase()}]`);
  console.log(`💡 Root Cause: ${state.rootCauseAnalysis}`);
  console.log(`🌿 Draft Branch: ${state.proposedFix?.branchName}`);
  console.log(`📄 Target File: ${state.proposedFix?.filePath}`);
  console.log(`\nProposed Diff:\n------------------------------------------------`);
  console.log(state.proposedFix?.diff);
  console.log(`------------------------------------------------`);
  console.log(`🧪 Test Plan: ${state.proposedFix?.testPlan}`);

  // Simulating Human Decision
  console.log("\n👤 Human Reviewer Action: [APPROVED]");
  console.log("   Applying approval flag and resuming LangGraph execution from checkpoint...");

  // 5. Phase 2: Resume Graph with Human Approval on the same thread_id
  console.log("\n--- [PHASE 2: Resuming Graph Execution with Approval] ---");
  state = await app.invoke(
    {
      humanApproved: true,
      status: "executing"
    },
    config
  );

  // 6. Final Status & MCP Resource Inspection
  console.log("\n==================================================================");
  console.log("🎉 [COMPLETED: WORKFLOW RESULTS]");
  console.log("==================================================================");
  console.log(`Status: ${state.status.toUpperCase()}`);
  console.log(`Pull Request URL: ${state.pullRequestUrl}`);

  // Query MCP Resource for final audit
  const mcp = await getMCPClient();
  const repoStatus = await mcp.getRepoStatusResource();
  console.log("\n📦 [Level 5: MCP Resource Audit ('repo://status')]:");
  console.log(JSON.stringify(repoStatus, null, 2));

  console.log("\n✅ All 5 Levels (LLM Basics, Tools, LangGraph HITL, RAG, MCP) executed successfully!");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
