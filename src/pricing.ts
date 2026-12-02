import type { CatalogTool } from "./catalog-types.js";

export type PricePlan = "free" | "gold";

export interface CostEstimate {
  tool: string;
  actorId: string;
  rows: number;
  plan: PricePlan;
  startUsd: number;
  per1000Usd: number;
  resultsUsd: number;
  usd: number;
}

export function estimateCost(tool: CatalogTool, rows: number, plan: PricePlan, startUsd: number): CostEstimate {
  if (!Number.isInteger(rows) || rows < 0) {
    throw new Error("rows must be a whole number of 0 or more.");
  }
  const per1000Usd = plan === "gold" ? tool.costPer1000Usd.gold : tool.costPer1000Usd.free;
  const resultsUsd = (rows * per1000Usd) / 1000;
  const usd = roundUsd(startUsd + resultsUsd);
  return {
    tool: tool.name,
    actorId: tool.actorId,
    rows,
    plan,
    startUsd,
    per1000Usd,
    resultsUsd: roundUsd(resultsUsd),
    usd,
  };
}

export function roundUsd(amount: number): number {
  return Math.round(amount * 1_000_000) / 1_000_000;
}

export function formatUsd(amount: number): string {
  const cents = Math.round(amount * 100);
  const nearCents = Math.abs(amount * 100 - cents) < 0.001;
  if (amount >= 0.01 && nearCents) return `$${amount.toFixed(2)}`;
  const text = amount.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  return text === "" ? "$0.00" : `$${text}`;
}
