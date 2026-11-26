# Autonomous GitHub Issue Triage & Bug Resolver Agent

An autonomous Agentic AI application built in **TypeScript / JavaScript** demonstrating the 5 progressive levels of the complete Agentic AI curriculum:

1. **Level 1 | LLM Fundamentals:** Diagnostic prompt evaluation and issue categorization.
2. **Level 2 | AI Tools & Schema:** Function calling with typed schemas.
3. **Level 3 | LangGraph & Human-in-the-Loop (HITL):** Stateful graph orchestration with checkpointers (`MemorySaver`) and human approval gates.
4. **Level 4 | RAG (Retrieval-Augmented Generation):** Semantic retrieval across architecture documentation and past incident records.
5. **Level 5 | Model Context Protocol (MCP):** Full MCP Server & Client architecture exposing GitOps tools (`create_git_branch`, `commit_code_patch`, `run_test_suite`, `create_pull_request`) and live resources (`repo://status`).

---

## Architecture Flow

```mermaid
flowchart TD
    Issue([Incoming GitHub Issue]) --> Triage[Node 1: Triage Node]
    Triage --> Investigate[Node 2: Investigate Node]
    Investigate -->|Semantic Query| RAG[(Knowledge Base RAG)]
    RAG -->|Relevant Architecture Docs| Investigate
    Investigate --> DraftFix[Node 3: Draft Fix Node]
    DraftFix -->|MCP Tool: create_git_branch| MCPServer[GitOps MCP Server]
    DraftFix -->|MCP Tool: commit_code_patch| MCPServer
    DraftFix --> HITL{Human In The Loop Review}
    HITL -->|Rejected| End([Workflow Terminated])
    HITL -->|Approved| Execute[Node 4: Execute Action Node]
    Execute -->|MCP Tool: run_test_suite| MCPServer
    Execute -->|MCP Tool: create_pull_request| MCPServer
    Execute --> PR([Pull Request Published & Status Audited])
```

---

## Directory Structure

```text
├── src/
│   ├── index.ts               # Complete runnable demonstration
│   ├── types.ts               # Core interfaces and schemas
│   ├── rag/
│   │   └── knowledgeBase.ts   # Level 4: Vector embedding and semantic search
│   ├── mcp/
│   │   ├── server.ts          # Level 5: MCP Server (Tools & Resources)
│   │   └── client.ts          # Level 5: MCP Client (InMemoryTransport adapter)
│   └── graph/
│       ├── state.ts           # Level 3: LangGraph state annotations
│       ├── nodes.ts           # Agent nodes (Triage, Investigate, Draft, Execute)
│       └── workflow.ts        # Compiled StateGraph with checkpointing
├── package.json
└── tsconfig.json
```

---

## Quick Start

### 1. Run the agent workflow
```bash
npm start
```

### 2. Build TypeScript
```bash
npm run build
```
