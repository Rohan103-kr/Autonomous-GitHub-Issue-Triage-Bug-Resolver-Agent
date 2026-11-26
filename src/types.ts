import { BaseMessage } from "@langchain/core/messages";

export interface GitHubIssue {
  id: string;
  title: string;
  body: string;
  author: string;
  labels: string[];
  repo: string;
}

export interface ProposedFix {
  branchName: string;
  filePath: string;
  diff: string;
  explanation: string;
  testPlan: string;
}

export type TriageSeverity = "low" | "medium" | "high" | "critical";

export interface AgentState {
  issue: GitHubIssue;
  severity?: TriageSeverity;
  rootCauseAnalysis?: string;
  ragContext?: string[];
  proposedFix?: ProposedFix;
  humanApproved?: boolean;
  humanFeedback?: string;
  pullRequestUrl?: string;
  messages: BaseMessage[];
  status: "triaging" | "investigating" | "awaiting_approval" | "executing" | "completed" | "rejected";
}
