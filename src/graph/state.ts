import { Annotation } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";
import { GitHubIssue, ProposedFix, TriageSeverity } from "../types.js";

/**
 * LangGraph State Definition
 * Represents the shared context that flows through our agent graph.
 */
export const AgentStateAnnotation = Annotation.Root({
  issue: Annotation<GitHubIssue>({
    reducer: (_, next) => next,
  }),
  severity: Annotation<TriageSeverity | undefined>({
    reducer: (_, next) => next,
  }),
  rootCauseAnalysis: Annotation<string | undefined>({
    reducer: (_, next) => next,
  }),
  ragContext: Annotation<string[]>({
    reducer: (current, next) => next || current || [],
    default: () => [],
  }),
  proposedFix: Annotation<ProposedFix | undefined>({
    reducer: (_, next) => next,
  }),
  humanApproved: Annotation<boolean | undefined>({
    reducer: (_, next) => next,
  }),
  humanFeedback: Annotation<string | undefined>({
    reducer: (_, next) => next,
  }),
  pullRequestUrl: Annotation<string | undefined>({
    reducer: (_, next) => next,
  }),
  status: Annotation<"triaging" | "investigating" | "awaiting_approval" | "executing" | "completed" | "rejected">({
    reducer: (_, next) => next,
    default: () => "triaging",
  }),
  messages: Annotation<BaseMessage[]>({
    reducer: (current, next) => current.concat(next || []),
    default: () => [],
  }),
});

export type GraphStateType = typeof AgentStateAnnotation.State;
