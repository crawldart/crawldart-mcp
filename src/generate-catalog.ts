import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Catalog, CatalogTool, InputSchema, SchemaProperty } from "./catalog-types.js";

/** Actors in docs/DECISIONS.md PUBLISH LIST. Order is the tool order. */
export const PUBLISH_SLUGS = [
  "tradeindia",
  "exportersindia",
  "goodfirms",
  "takealot",
  "bring-a-trailer",
  "quintoandar-rentals",
  "rakuten-japan",
  "steam-store",
  "luma-events",
  "tokopedia",
  "jumia",
  "foodpanda",
  "github",
  "youtube",
  "hackernews",
  "google-play-reviews",
  "wikipedia",
  "amazon-product",
  "google-maps-places",
  "whop",
  "aliexpress",
  "booking-com",
  "india-company-check",
  "indiamart",
] as const;

export const START_EVENT_USD = 0.00005;
export const DEFAULT_MAX_RESULTS = 20;
export const MCP_MAX_RESULTS = 200;

const SKIP_INPUT = new Set(["proxyConfiguration"]);
const SKIP_OUTPUT = new Set([
  "id",
  "source",
  "source_url",
  "scraped_at",
  "input_query",
  "error_code",
  "error",
]);

interface ActorJson {
  name?: string;
  title?: string;
  description?: string;
}

interface ActorInputSchema {
  required?: string[];
  properties?: Record<string, SchemaProperty & { editor?: string }>;
}

export function toolNameForSlug(slug: string): string {
  if (slug === "amazon-product") return "crawldart_amazon_products";
  return `crawldart_${slug.replace(/-/g, "_")}`;
}

/** Folder under actors/. India Company Check does not use the -scraper suffix. */
export function actorFolderName(slug: string): string {
  if (slug === "india-company-check") return "india-company-check";
  return `${slug}-scraper`;
}

/** Free and Gold USD per 1,000 result rows. The canonical README line wins over the cost table. */
export function parseReadmePrices(readme: string): { free: number; gold: number } | null {
  const canonical = readme.match(
    /^Pricing:\s*\$([0-9]+(?:\.[0-9]+)?)\s+per\s+1,000\s+results\s+\(Free plan\),\s*\$([0-9]+(?:\.[0-9]+)?)\s+\(Gold\)/m,
  );
  if (canonical) return { free: Number(canonical[1]), gold: Number(canonical[2]) };
  const row = readme.match(/\|\s*1,000\s*\|([^\n]+)/);
  if (row) {
    const amounts = [...row[1].matchAll(/\$([0-9]+(?:\.[0-9]+)?)/g)].map((match) => Number(match[1]));
    if (amounts.length >= 1 && amounts[0] > 0) {
      return {
        free: amounts[0],
        gold: amounts.length >= 2 ? amounts[amounts.length - 1] : amounts[0],
      };
    }
  }
  const inline = readme.match(/per\s+1,000:\s*Free\s+\$([0-9]+(?:\.[0-9]+)?)\s*,\s*Gold\s+\$([0-9]+(?:\.[0-9]+)?)/i);
  if (inline) return { free: Number(inline[1]), gold: Number(inline[2]) };
  const freeMatch = readme.match(/Free\s+\$([0-9]+(?:\.[0-9]+)?)\s+per\s+1,000/i);
  if (!freeMatch) return null;
  const goldMatch = readme.match(/Gold\s+\$([0-9]+(?:\.[0-9]+)?)/i);
  return {
    free: Number(freeMatch[1]),
    gold: goldMatch ? Number(goldMatch[1]) : Number(freeMatch[1]),
  };
}

function money(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function primaryType(type: SchemaProperty["type"]): string | undefined {
  if (Array.isArray(type)) return type.find((item) => item !== "null");
  return type;
}

function publicProperty(name: string, raw: SchemaProperty & { editor?: string }): SchemaProperty | null {
  if (SKIP_INPUT.has(name) || raw.editor === "proxy" || primaryType(raw.type) === "object") return null;
  const type = primaryType(raw.type) ?? "string";
  const property: SchemaProperty = { type };
  if (raw.title) property.title = raw.title;
  if (raw.description) property.description = raw.description;
  if (raw.enum) property.enum = raw.enum;
  if (raw.default !== undefined && name !== "maxResults") property.default = raw.default;
  if (typeof raw.minimum === "number") property.minimum = raw.minimum;
  if (typeof raw.maximum === "number") property.maximum = raw.maximum;
  if (typeof raw.minLength === "number") property.minLength = raw.minLength;
  if (raw.pattern) property.pattern = raw.pattern;
  if (raw.items) property.items = { type: raw.items.type ?? "string" };
  return property;
}

function outputFields(dataset: { fields?: { properties?: Record<string, unknown> }; properties?: Record<string, unknown> }): string[] {
  const properties = dataset.fields?.properties ?? dataset.properties ?? {};
  return Object.keys(properties).filter((key) => !SKIP_OUTPUT.has(key));
}

function openingLine(actor: ActorJson): string {
  const text = (actor.description ?? actor.title ?? "Public web data").replace(/\s+/g, " ").trim();
  const returnsAt = text.search(/\bReturns\b/);
  const head = returnsAt > 20 ? text.slice(0, returnsAt) : (text.split(/(?<=\.)\s/)[0] ?? text);
  return head.replace(/[.\s]+$/, "");
}

function buildDescription(
  actor: ActorJson,
  returns: string[],
  required: string[],
  cost: { free: number; gold: number },
  hasOptionalToken: boolean,
): string {
  const shown = returns.slice(0, 8);
  const more = returns.length > shown.length ? ", and other public fields" : "";
  const req = required.length > 0 ? required.join(", ") : "none";
  const login = hasOptionalToken
    ? "No login required. An optional token only raises a rate limit and is not saved in the results."
    : "No login.";
  return [
    `${openingLine(actor)}.`,
    `Returns ${shown.join(", ")}${more}.`,
    `Required input: ${req}.`,
    `Typical cost ${money(cost.free)} per 1,000 results on the Free plan (about ${money(cost.gold)} on Gold), plus a $0.00005 start.`,
    login,
  ].join(" ");
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function generateCatalog(actorsRoot: string): Catalog {
  const tools: CatalogTool[] = [];
  for (const slug of PUBLISH_SLUGS) {
    const folder = join(actorsRoot, actorFolderName(slug));
    const actorPath = join(folder, ".actor", "actor.json");
    const inputPath = join(folder, ".actor", "input_schema.json");
    const datasetPath = join(folder, ".actor", "dataset_schema.json");
    const readmePath = join(folder, "README.md");
    if (!existsSync(actorPath) || !existsSync(inputPath)) {
      throw new Error(`Missing actor files for ${slug} at ${folder}`);
    }
    const actor = readJson<ActorJson>(actorPath);
    const input = readJson<ActorInputSchema>(inputPath);
    const dataset = existsSync(datasetPath)
      ? readJson<{ fields?: { properties?: Record<string, unknown> } }>(datasetPath)
      : {};
    const readme = existsSync(readmePath) ? readFileSync(readmePath, "utf8") : "";
    const cost = parseReadmePrices(readme);
    if (!cost) throw new Error(`No per-1,000 price found in README for ${slug}`);

    const properties: Record<string, SchemaProperty> = {};
    for (const [name, raw] of Object.entries(input.properties ?? {})) {
      const property = publicProperty(name, raw);
      if (property) properties[name] = property;
    }

    const actorMax = typeof input.properties?.maxResults?.maximum === "number"
      ? input.properties.maxResults.maximum
      : MCP_MAX_RESULTS;
    properties.maxResults = {
      type: "integer",
      title: "Max results",
      description: `Most rows to return. Default ${DEFAULT_MAX_RESULTS}. The MCP server caps this at ${Math.min(actorMax, MCP_MAX_RESULTS)}.`,
      default: DEFAULT_MAX_RESULTS,
      minimum: 1,
      maximum: Math.min(actorMax, MCP_MAX_RESULTS),
    };
    properties.maxTotalChargeUsd = {
      type: "number",
      title: "Max charge (USD)",
      description: "Optional cap for this run in US dollars. Apify stops the actor at the cap and keeps rows already found. Example: 0.10",
      minimum: 0,
    };

    const required = (input.required ?? []).filter((name) => name in properties);
    const returns = outputFields(dataset);
    const actorName = actor.name ?? `${slug}-scraper`;
    const schema: InputSchema = {
      type: "object",
      additionalProperties: false,
      required,
      properties,
    };
    tools.push({
      name: toolNameForSlug(slug),
      slug,
      actorId: `crawldart/${actorName}`,
      title: actor.title ?? slug,
      description: buildDescription(actor, returns, required, cost, "token" in properties),
      returns,
      required,
      costPer1000Usd: cost,
      inputSchema: schema,
    });
  }

  const present = new Set(readdirSync(actorsRoot));
  for (const slug of PUBLISH_SLUGS) {
    if (!present.has(actorFolderName(slug))) throw new Error(`Publish list folder missing: ${slug}`);
  }

  return {
    name: "crawldart",
    version: "0.1.0",
    site: "https://crawldart.dev",
    startEventUsd: START_EVENT_USD,
    defaultMaxResults: DEFAULT_MAX_RESULTS,
    mcpMaxResults: MCP_MAX_RESULTS,
    tools,
  };
}
