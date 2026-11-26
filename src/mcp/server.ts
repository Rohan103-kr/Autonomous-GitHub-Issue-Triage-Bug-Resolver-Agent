/**
 * Level 5: Model Context Protocol (MCP) Server
 * 
 * Exposes repository and Git management tools conforming to the MCP Specification.
 * Demonstrates MCP Tools, Resources, and Prompts.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema
} from "@modelcontextprotocol/sdk/types.js";

export class GitOpsMCPServer {
  public server: Server;
  private virtualBranches: Map<string, { base: string; commits: string[] }> = new Map();
  private virtualPRs: Array<{ id: number; title: string; branch: string; status: string; url: string }> = [];

  constructor() {
    this.server = new Server(
      {
        name: "github-resolver-gitops",
        version: "1.0.0"
      },
      {
        capabilities: {
          tools: {},
          resources: {}
        }
      }
    );

    this.registerResources();
    this.registerTools();
  }

  private registerResources() {
    // Expose repository status as an MCP resource
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: "repo://status",
          name: "Git Repository Working State",
          mimeType: "application/json",
          description: "Current branches, active PRs, and commit logs"
        }
      ]
    }));

    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      if (request.params.uri === "repo://status") {
        return {
          contents: [
            {
              uri: "repo://status",
              mimeType: "application/json",
              text: JSON.stringify({
                branches: Array.from(this.virtualBranches.keys()),
                pullRequests: this.virtualPRs
              }, null, 2)
            }
          ]
        };
      }
      throw new Error(`Resource not found: ${request.params.uri}`);
    });
  }

  private registerTools() {
    // List available MCP tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "create_git_branch",
          description: "Creates an isolated git feature or fix branch from main",
          inputSchema: {
            type: "object",
            properties: {
              branchName: { type: "string", description: "Name of the branch (e.g. fix/auth-token-refresh)" },
              baseBranch: { type: "string", description: "Base branch to branch off", default: "main" }
            },
            required: ["branchName"]
          }
        },
        {
          name: "commit_code_patch",
          description: "Applies a code diff/patch and creates a Git commit on the active branch",
          inputSchema: {
            type: "object",
            properties: {
              branchName: { type: "string", description: "The target branch" },
              filePath: { type: "string", description: "The modified file path" },
              patch: { type: "string", description: "The patch or replacement code" },
              commitMessage: { type: "string", description: "Git commit message" }
            },
            required: ["branchName", "filePath", "patch", "commitMessage"]
          }
        },
        {
          name: "run_test_suite",
          description: "Runs automated test suites to verify if the patch passes regression checks",
          inputSchema: {
            type: "object",
            properties: {
              testFile: { type: "string", description: "Target test suite file" }
            },
            required: ["testFile"]
          }
        },
        {
          name: "create_pull_request",
          description: "Creates a GitHub Pull Request with the proposed bug fix",
          inputSchema: {
            type: "object",
            properties: {
              title: { type: "string", description: "PR title" },
              body: { type: "string", description: "Detailed description of fix and testing" },
              headBranch: { type: "string", description: "Source branch containing changes" },
              baseBranch: { type: "string", description: "Target branch (e.g. main)", default: "main" }
            },
            required: ["title", "body", "headBranch"]
          }
        }
      ]
    }));

    // Handle tool execution
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const safeArgs = (args || {}) as Record<string, any>;

      switch (name) {
        case "create_git_branch": {
          const { branchName, baseBranch = "main" } = safeArgs;
          this.virtualBranches.set(branchName, { base: baseBranch, commits: [] });
          return {
            content: [
              {
                type: "text",
                text: `Successfully created and checked out branch '${branchName}' from '${baseBranch}'.`
              }
            ]
          };
        }

        case "commit_code_patch": {
          const { branchName, filePath, commitMessage } = safeArgs;
          const branch = this.virtualBranches.get(branchName);
          if (!branch) {
            throw new Error(`Branch '${branchName}' does not exist. Call create_git_branch first.`);
          }
          branch.commits.push(commitMessage);
          return {
            content: [
              {
                type: "text",
                text: `[${branchName}] Committed changes to '${filePath}': "${commitMessage}" (Hash: ${Math.random().toString(16).substring(2, 9)})`
              }
            ]
          };
        }

        case "run_test_suite": {
          const { testFile } = safeArgs;
          return {
            content: [
              {
                type: "text",
                text: `PASS: 12 tests passed, 0 failed in ${testFile} (Execution time: 342ms). Regression checks verified.`
              }
            ]
          };
        }

        case "create_pull_request": {
          const { title, body, headBranch } = safeArgs;
          const prId = this.virtualPRs.length + 101;
          const prUrl = `https://github.com/org/repo/pull/${prId}`;
          this.virtualPRs.push({
            id: prId,
            title,
            branch: headBranch,
            status: "open",
            url: prUrl
          });
          return {
            content: [
              {
                type: "text",
                text: `Pull Request #${prId} successfully created: ${prUrl}\nTitle: "${title}"`
              }
            ]
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });
  }
}
