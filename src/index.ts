#!/usr/bin/env node
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "./server.js";
import { tokenFromAuthorization } from "./token.js";

function wantsHttp(argv: string[]): boolean {
  if (process.env.MCP_TRANSPORT === "http") return true;
  return argv.includes("--http") || argv.includes("--transport=http");
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return undefined;
  return JSON.parse(text) as unknown;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(payload);
}

async function startHttp(): Promise<void> {
  const port = Number(process.env.PORT ?? 8080);
  const host = process.env.HOST ?? "0.0.0.0";
  const httpServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(res, 200, { ok: true });
      return;
    }
    if (url.pathname !== "/mcp") {
      sendJson(res, 404, { error: "Not found. POST JSON-RPC to /mcp." });
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" });
      res.end("This server is stateless. POST a JSON-RPC message to /mcp.");
      return;
    }
    const token = tokenFromAuthorization(req.headers.authorization);
    let body: unknown;
    try {
      body = await readBody(req);
    } catch {
      sendJson(res, 400, { error: "Request body must be JSON." });
      return;
    }
    const mcp = createMcpServer(token);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => {
      void transport.close();
      void mcp.close();
    });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch {
      if (!res.headersSent) sendJson(res, 500, { error: "MCP request failed." });
    }
  });
  await new Promise<void>((resolve) => {
    httpServer.listen(port, host, () => resolve());
  });
  console.error(`crawldart MCP listening on http://${host}:${port}/mcp`);
}

async function startStdio(): Promise<void> {
  const token = process.env.APIFY_TOKEN?.trim() || undefined;
  const mcp = createMcpServer(token);
  const transport = new StdioServerTransport();
  await mcp.connect(transport);
}

const http = wantsHttp(process.argv.slice(2));
const run = http ? startHttp() : startStdio();
run.catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "crawldart MCP failed to start.";
  console.error(message);
  process.exit(1);
});
