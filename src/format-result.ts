import type { CatalogTool } from "./catalog-types.js";
import { estimateCost, formatUsd, type PricePlan } from "./pricing.js";

const STRING_CAP = 400;
const ARRAY_CAP = 8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function compactValue(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length <= STRING_CAP) return trimmed;
    return `${trimmed.slice(0, STRING_CAP)}...`;
  }
  if (Array.isArray(value)) return value.slice(0, ARRAY_CAP).map((item) => compactValue(item));
  if (isRecord(value)) return compactRow(value);
  return value;
}

export function compactRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined || value === "") continue;
    if (key === "error_code" || key === "error") continue;
    out[key] = compactValue(value);
  }
  return out;
}

export interface FormattedRun {
  text: string;
  isError: boolean;
}

function errorCode(row: Record<string, unknown>): string | null {
  const code = row.error_code;
  return typeof code === "string" && code.length > 0 ? code : null;
}

function blockedMessage(code: string): string {
  if (code === "blocked") {
    return "Blocked. The site refused the request, so there are no rows. Result rows were not billed. Try a different query or try again later.";
  }
  if (code === "no_results" || code === "not_found") {
    return "No results. The query matched nothing on a public page.";
  }
  if (code === "rate_limited") {
    return "Rate limited. The site asked us to slow down, so there are no rows. Wait and try a smaller maxResults.";
  }
  if (code === "login_required") {
    return "This page asked for a login. crawldart only reads public pages, so there are no rows.";
  }
  return `No results. The actor reported ${code}.`;
}

/** Turn dataset items into one summary line plus compact JSON rows. */
export function formatRun(tool: CatalogTool, items: unknown[], startUsd: number, plan: PricePlan = "free"): FormattedRun {
  const data: Record<string, unknown>[] = [];
  const errors: Record<string, unknown>[] = [];
  for (const item of items) {
    if (!isRecord(item)) continue;
    const code = errorCode(item);
    if (code) errors.push(item);
    else data.push(item);
  }

  if (data.length === 0 && errors.length === 0) {
    return { isError: true, text: "No results. The query matched nothing on a public page." };
  }
  if (data.length === 0) {
    const code = errorCode(errors[0]) ?? "unknown";
    return { isError: true, text: blockedMessage(code) };
  }

  const estimate = estimateCost(tool, data.length, plan, startUsd);
  const errorNote = errors.length > 0
    ? ` ${errors.length} error ${errors.length === 1 ? "row was" : "rows were"} left out (${errorCode(errors[0]) ?? "error"}).`
    : "";
  const summary = `${data.length} ${data.length === 1 ? "row" : "rows"} from ${tool.actorId}.${errorNote} Estimated Free-plan cost ${formatUsd(estimate.usd)} for ${data.length} results.`;
  const rows = data.map((row) => compactRow(row));
  return { isError: false, text: `${summary}\n${JSON.stringify(rows)}` };
}
