/**
 * MCP Client Adapter
 * Connects to the GitOps MCP Server via InMemoryTransport
 * and exposes standard tool calls for our LangGraph Agent.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { GitOpsMCPServer } from "./server.js";

export class MCPGitOpsClient {
  private client: Client;
  private serverInstance: GitOpsMCPServer;

  constructor() {
    this.serverInstance = new GitOpsMCPServer();
    this.client = new Client(
      {
        name: "agent-gitops-client",
        version: "1.0.0"
      },
      {
        capabilities: {}
      }
    );
  }

  public async connect(): Promise<void> {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      this.serverInstance.server.connect(serverTransport),
      this.client.connect(clientTransport)
    ]);
  }

  public async listTools() {
    return await this.client.listTools();
  }

  public async callTool(name: string, args: Record<string, any>): Promise<string> {
    const result = await this.client.callTool({
      name,
      arguments: args
    });
    
    if (result && Array.isArray(result.content)) {
      return result.content
        .map((c: any) => c.text || "")
        .join("\n");
    }
    return JSON.stringify(result);
  }

  public async getRepoStatusResource(): Promise<any> {
    const resource = await this.client.readResource({
      uri: "repo://status"
    });
    if (resource.contents && resource.contents.length > 0) {
      const text = (resource.contents[0] as any).text;
      return JSON.parse(text);
    }
    return null;
  }
}
