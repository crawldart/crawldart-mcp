import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CatalogTool, InputSchema, SchemaProperty } from "./catalog-types.js";
import { executeTool, loadCatalog } from "./execute.js";

function primaryType(property: SchemaProperty): string {
  if (Array.isArray(property.type)) return property.type.find((item) => item !== "null") ?? "string";
  return property.type ?? "string";
}

function zodFromProperty(property: SchemaProperty): z.ZodTypeAny {
  const type = primaryType(property);
  let schema: z.ZodTypeAny;
  if (type === "integer") schema = z.number().int();
  else if (type === "number") schema = z.number();
  else if (type === "boolean") schema = z.boolean();
  else if (type === "array") schema = z.array(z.string());
  else if (property.enum && property.enum.length > 0) schema = z.enum(property.enum as [string, ...string[]]);
  else schema = z.string();

  if ((type === "integer" || type === "number") && typeof property.minimum === "number") {
    schema = (schema as z.ZodNumber).min(property.minimum);
  }
  if ((type === "integer" || type === "number") && typeof property.maximum === "number") {
    schema = (schema as z.ZodNumber).max(property.maximum);
  }
  if (type === "string" && property.minLength) schema = (schema as z.ZodString).min(property.minLength);
  if (type === "string" && property.pattern) schema = (schema as z.ZodString).regex(new RegExp(property.pattern));
  if (property.description) schema = schema.describe(property.description);
  if (property.default !== undefined) schema = schema.default(property.default as never);
  return schema;
}

export function zodShape(schema: InputSchema): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const required = new Set(schema.required ?? []);
  for (const [name, property] of Object.entries(schema.properties)) {
    let field = zodFromProperty(property);
    if (!required.has(name) && property.default === undefined) field = field.optional();
    shape[name] = field;
  }
  return shape;
}

function registerActor(server: McpServer, tool: CatalogTool, token: string | undefined): void {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: zodShape(tool.inputSchema),
    },
    async (args: Record<string, unknown>) => {
      const result = await executeTool(tool.name, args, { token });
      return {
        content: [{ type: "text", text: result.text }],
        isError: result.isError,
      };
    },
  );
}

/** One MCP server. The token is the caller's and is not written anywhere. */
export function createMcpServer(token: string | undefined): McpServer {
  const catalog = loadCatalog();
  const server = new McpServer(
    { name: "crawldart", version: catalog.version },
    {
      instructions: "crawldart reads public web pages through Apify actors. Runs bill the caller's own Apify account (pay per result). No login on the target site. Call crawldart_list_tools for the catalogue and costs, and crawldart_estimate_cost before a large run. Set maxTotalChargeUsd to cap a run. maxResults defaults to 20 and is capped at 200.",
    },
  );

  server.registerTool(
    "crawldart_list_tools",
    {
      title: "List crawldart tools",
      description: "List every public crawldart tool with its required input, the maxResults cap, and the typical Free and Gold cost per 1,000 results. No Apify call and no charge.",
      inputSchema: {},
    },
    async () => {
      const result = await executeTool("crawldart_list_tools", {}, { token });
      return { content: [{ type: "text", text: result.text }], isError: result.isError };
    },
  );

  server.registerTool(
    "crawldart_estimate_cost",
    {
      title: "Estimate crawldart cost",
      description: "Estimate the USD cost of a crawldart tool for a number of result rows. Uses the Free or Gold price per 1,000 plus the $0.00005 start event. No Apify call.",
      inputSchema: {
        tool: z.string().describe("Tool name, for example crawldart_amazon_products."),
        rows: z.number().int().min(0).describe("How many result rows you expect."),
        plan: z.enum(["free", "gold"]).default("free").describe("Apify plan used for the price. Default free."),
      },
    },
    async (args: { tool: string; rows: number; plan?: "free" | "gold" }) => {
      const result = await executeTool("crawldart_estimate_cost", args, { token });
      return { content: [{ type: "text", text: result.text }], isError: result.isError };
    },
  );

  for (const tool of catalog.tools) registerActor(server, tool, token);
  return server;
}
