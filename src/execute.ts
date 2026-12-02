import { readFileSync } from "node:fs";
import { runActor } from "./apify.js";
import type { Catalog, CatalogTool } from "./catalog-types.js";
import { formatRun } from "./format-result.js";
import { InputMapError, mapToolInput } from "./map-input.js";
import { catalogPath } from "./paths.js";
import { estimateCost, formatUsd, type PricePlan } from "./pricing.js";
import { MISSING_TOKEN_MESSAGE } from "./token.js";

let cached: Catalog | null = null;

export function loadCatalog(): Catalog {
  if (!cached) cached = JSON.parse(readFileSync(catalogPath(), "utf8")) as Catalog;
  return cached;
}

export function findTool(catalog: Catalog, name: string): CatalogTool | undefined {
  const needle = name.trim().toLowerCase();
  return catalog.tools.find((tool) => tool.name === needle || tool.slug === needle || tool.actorId === needle);
}

export interface ToolResult {
  text: string;
  isError: boolean;
}

function planOf(value: unknown): PricePlan {
  if (value === undefined || value === "free") return "free";
  if (value === "gold") return "gold";
  throw new InputMapError("plan must be free or gold.");
}

function listTools(catalog: Catalog): ToolResult {
  const tools = catalog.tools.map((tool) => ({
    name: tool.name,
    actorId: tool.actorId,
    title: tool.title,
    required: tool.required,
    returns: tool.returns.slice(0, 8),
    costPer1000Usd: tool.costPer1000Usd,
    maxResults: {
      default: tool.inputSchema.properties.maxResults?.default ?? catalog.defaultMaxResults,
      maximum: tool.inputSchema.properties.maxResults?.maximum ?? catalog.mcpMaxResults,
    },
  }));
  const lines = tools.map((tool) => (
    `${tool.name}: ${tool.required.join(", ") || "no required input"}; Free ${formatUsd(tool.costPer1000Usd.free)} / Gold ${formatUsd(tool.costPer1000Usd.gold)} per 1,000; maxResults cap ${tool.maxResults.maximum}`
  ));
  const intro = `${tools.length} crawldart tools. Each run uses your Apify token. Start event ${formatUsd(catalog.startEventUsd)}. No login on the target site.`;
  return { isError: false, text: `${intro}\n${lines.join("\n")}\n${JSON.stringify({ startEventUsd: catalog.startEventUsd, tools })}` };
}

function estimate(catalog: Catalog, raw: unknown): ToolResult {
  if (typeof raw !== "object" || raw === null) throw new InputMapError("Input must be an object.");
  const body = raw as Record<string, unknown>;
  const name = typeof body.tool === "string" ? body.tool : "";
  const tool = findTool(catalog, name);
  if (!tool) throw new InputMapError(`Unknown tool "${name}". Call crawldart_list_tools to see names.`);
  const rows = typeof body.rows === "number" ? body.rows : Number(body.rows);
  if (!Number.isInteger(rows) || rows < 0) throw new InputMapError("rows must be a whole number of 0 or more.");
  const plan = planOf(body.plan);
  const quote = estimateCost(tool, rows, plan, catalog.startEventUsd);
  const summary = `${quote.rows} rows of ${quote.tool} on the ${quote.plan} plan cost about ${formatUsd(quote.usd)} (${formatUsd(quote.per1000Usd)} per 1,000 plus a ${formatUsd(quote.startUsd)} start).`;
  return { isError: false, text: `${summary}\n${JSON.stringify(quote)}` };
}

export interface ExecuteContext {
  token?: string;
  fetchImpl?: typeof fetch;
}

export async function executeTool(name: string, rawArgs: unknown, ctx: ExecuteContext): Promise<ToolResult> {
  const catalog = loadCatalog();
  try {
    if (name === "crawldart_list_tools") return listTools(catalog);
    if (name === "crawldart_estimate_cost") return estimate(catalog, rawArgs ?? {});
    const tool = findTool(catalog, name);
    if (!tool) return { isError: true, text: `Unknown tool "${name}". Call crawldart_list_tools.` };
    if (!ctx.token) return { isError: true, text: MISSING_TOKEN_MESSAGE };
    const mapped = mapToolInput(tool.inputSchema, rawArgs ?? {});
    const items = await runActor({
      token: ctx.token,
      actorId: tool.actorId,
      input: mapped.input,
      maxTotalChargeUsd: mapped.maxTotalChargeUsd,
      fetchImpl: ctx.fetchImpl,
    });
    return formatRun(tool, items, catalog.startEventUsd);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The tool failed.";
    return { isError: true, text: message };
  }
}
