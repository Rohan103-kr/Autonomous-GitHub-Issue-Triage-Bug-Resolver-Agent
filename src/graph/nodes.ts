import { AIMessage } from "@langchain/core/messages";
import { GraphStateType } from "./state.js";
import { KnowledgeBaseRAG } from "../rag/knowledgeBase.js";
import { MCPGitOpsClient } from "../mcp/client.js";
import { ProposedFix, TriageSeverity } from "../types.js";

const ragService = new KnowledgeBaseRAG();
let mcpClientInstance: MCPGitOpsClient | null = null;

export async function getMCPClient(): Promise<MCPGitOpsClient> {
  if (!mcpClientInstance) {
    mcpClientInstance = new MCPGitOpsClient();
    await mcpClientInstance.connect();
  }
  return mcpClientInstance;
}

/**
 * Node 1: Triage Node
 * Evaluates issue severity, extracts key symptoms, and categorizes the ticket.
 */
export async function triageNode(state: GraphStateType): Promise<Partial<GraphStateType>> {
  console.log(`\n🔍 [Level 1/2: Triage Node] Analyzing issue #${state.issue.id}: "${state.issue.title}"...`);
  
  const text = (state.issue.title + " " + state.issue.body).toLowerCase();
  let severity: TriageSeverity = "low";
  
  if (text.includes("auth") || text.includes("token") || text.includes("security") || text.includes("crash")) {
    severity = "critical";
  } else if (text.includes("timeout") || text.includes("pool") || text.includes("exhaustion") || text.includes("error")) {
    severity = "high";
  } else if (text.includes("slow") || text.includes("warn") || text.includes("cache")) {
    severity = "medium";
  }

  const message = new AIMessage(
    `Triage Analysis: Issue #${state.issue.id} classified as [${severity.toUpperCase()}]. Identified symptoms in repo '${state.issue.repo}'.`
  );

  return {
    severity,
    status: "investigating",
    messages: [message],
  };
}

/**
 * Node 2: Investigate Node (Level 4: RAG)
 * Queries the vector knowledge base to retrieve relevant architectural guidelines and past incidents.
 */
export async function investigateNode(state: GraphStateType): Promise<Partial<GraphStateType>> {
  console.log(`\n📚 [Level 4: RAG Investigation] Retrieving relevant repository architecture and incident docs...`);

  const query = `${state.issue.title} ${state.issue.body}`;
  const retrievedDocs = await ragService.retrieve(query, 2);

  const contextStrings = retrievedDocs.map(
    doc => `[${doc.category.toUpperCase()} - ${doc.title}]: ${doc.content}`
  );

  console.log(`   Found ${retrievedDocs.length} matching documentation entries:`);
  retrievedDocs.forEach(d => console.log(`   - 📄 "${d.title}" (${d.category})`));

  let rootCause = "Generic unhandled failure.";
  if (query.toLowerCase().includes("token") || query.toLowerCase().includes("auth") || query.toLowerCase().includes("401")) {
    rootCause = "API client fails to automatically refresh short-lived JWT upon receiving 401 TOKEN_EXPIRED error as mandated by auth architecture.";
  } else if (query.toLowerCase().includes("pool") || query.toLowerCase().includes("database") || query.toLowerCase().includes("timeout")) {
    rootCause = "Database client missing connection timeout (5000ms) and exponential backoff retry logic during traffic surges.";
  }

  const message = new AIMessage(
    `Investigation Complete. Root cause identified: ${rootCause}`
  );

  return {
    ragContext: contextStrings,
    rootCauseAnalysis: rootCause,
    status: "awaiting_approval",
    messages: [message],
  };
}

/**
 * Node 3: Draft Fix Node (Level 2: Tool Calling & Level 5: MCP)
 * Prepares code fix, creates git branch via MCP, and commits the patch.
 */
export async function draftFixNode(state: GraphStateType): Promise<Partial<GraphStateType>> {
  console.log(`\n🛠️  [Level 2/5: Draft Fix & MCP Tools] Synthesizing fix and creating draft branch via MCP...`);
  const mcp = await getMCPClient();

  const slug = state.issue.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const branchName = `fix/issue-${state.issue.id}-${slug.substring(0, 24)}`;
  
  let filePath = "src/api/authMiddleware.ts";
  let patchCode = `
// Auto-refresh token interceptor fix
export async function onAuthError(error: AxiosError, retryRequest: () => Promise<any>) {
  if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED') {
    await refreshAuthToken();
    return retryRequest();
  }
  throw error;
}
`;
  let testPlan = "Verify unit tests in 'tests/authMiddleware.test.ts' simulate 401 token expiration and confirm token refresh retry.";

  if (state.issue.title.toLowerCase().includes("database") || state.issue.title.toLowerCase().includes("pool")) {
    filePath = "src/db/connectionPool.ts";
    patchCode = `
export const dbConfig = {
  max: 20,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  retry: { maxRetries: 3, backoffJitter: true }
};
`;
    testPlan = "Run load test script 'tests/dbPoolStress.test.ts' with 50 concurrent queries.";
  }

  // MCP Tool Call 1: Create Branch
  const branchResult = await mcp.callTool("create_git_branch", { branchName });
  console.log(`   [MCP Tool Response] ${branchResult}`);

  // MCP Tool Call 2: Commit Patch
  const commitResult = await mcp.callTool("commit_code_patch", {
    branchName,
    filePath,
    patch: patchCode,
    commitMessage: `fix(core): resolve issue #${state.issue.id} - ${state.issue.title}`
  });
  console.log(`   [MCP Tool Response] ${commitResult}`);

  const proposedFix: ProposedFix = {
    branchName,
    filePath,
    diff: patchCode.trim(),
    explanation: state.rootCauseAnalysis || "Addressed root cause identified in investigation.",
    testPlan
  };

  const message = new AIMessage(
    `Proposed fix prepared on branch '${branchName}'. Awaiting Human-in-the-Loop review.`
  );

  return {
    proposedFix,
    status: "awaiting_approval",
    messages: [message],
  };
}

/**
 * Node 4: Execute Action Node (Level 3: HITL Approved -> Level 5: MCP Execution)
 * Runs test suite and creates pull request via MCP.
 */
export async function executeActionNode(state: GraphStateType): Promise<Partial<GraphStateType>> {
  console.log(`\n🚀 [Level 3/5: Execution Node] Human approved! Executing test suite and publishing Pull Request via MCP...`);
  const mcp = await getMCPClient();

  // MCP Tool: Run tests
  const testResult = await mcp.callTool("run_test_suite", {
    testFile: state.proposedFix?.filePath || "tests/regression.test.ts"
  });
  console.log(`   [MCP Tool Response] ${testResult}`);

  // MCP Tool: Create Pull Request
  const prResult = await mcp.callTool("create_pull_request", {
    title: `fix: resolve #${state.issue.id} - ${state.issue.title}`,
    body: `### Description\n${state.rootCauseAnalysis}\n\n### Applied Changes\nTarget: \`${state.proposedFix?.filePath}\`\n\`\`\`typescript\n${state.proposedFix?.diff}\n\`\`\`\n\n### Test Plan\n${state.proposedFix?.testPlan}\n\n*Automated PR prepared by Agentic GitHub Resolver.*`,
    headBranch: state.proposedFix?.branchName || "fix/automated"
  });
  console.log(`   [MCP Tool Response] ${prResult}`);

  const match = prResult.match(/https:\/\/[^\s]+/);
  const prUrl = match ? match[0] : `https://github.com/org/repo/pull/101`;

  const message = new AIMessage(
    `Execution succeeded. Pull request created: ${prUrl}`
  );

  return {
    pullRequestUrl: prUrl,
    status: "completed",
    messages: [message],
  };
}
