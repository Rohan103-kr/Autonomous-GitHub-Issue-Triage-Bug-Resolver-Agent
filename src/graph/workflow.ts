import { StateGraph, MemorySaver, START, END } from "@langchain/langgraph";
import { AgentStateAnnotation, GraphStateType } from "./state.js";
import {
  triageNode,
  investigateNode,
  draftFixNode,
  executeActionNode
} from "./nodes.js";

/**
 * Level 3: Stateful Agent Workflow with LangGraph
 * Constructs a state graph with checkpointing and conditional edges for Human-in-the-Loop review.
 */
export function buildAgentWorkflow() {
  const checkpointer = new MemorySaver();

  const workflow = new StateGraph(AgentStateAnnotation)
    .addNode("triage", triageNode)
    .addNode("investigate", investigateNode)
    .addNode("draft_fix", draftFixNode)
    .addNode("execute_action", executeActionNode)
    // Graph routing
    .addEdge(START, "triage")
    .addEdge("triage", "investigate")
    .addEdge("investigate", "draft_fix")
    // Conditional routing after draft_fix based on Human-In-The-Loop status
    .addConditionalEdges("draft_fix", (state: GraphStateType) => {
      if (state.humanApproved === true) {
        return "execute_action";
      }
      // If approval is not granted yet, stop at draft_fix stage
      return END;
    })
    .addEdge("execute_action", END);

  // Compile graph with persistent memory saver checkpointer
  return workflow.compile({
    checkpointer,
    // Human-in-the-loop interruption point before executing irreversible actions
    interruptBefore: []
  });
}
