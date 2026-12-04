import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { generateCatalog, parseReadmePrices, toolNameForSlug } from "../src/generate-catalog.js";
import { actorsDir, catalogPath } from "../src/paths.js";

test("tool names use crawldart_ and underscores", () => {
  assert.equal(toolNameForSlug("amazon-product"), "crawldart_amazon_products");
  assert.equal(toolNameForSlug("google-maps-places"), "crawldart_google_maps_places");
  assert.equal(toolNameForSlug("tradeindia"), "crawldart_tradeindia");
  assert.equal(toolNameForSlug("booking-com"), "crawldart_booking_com");
  assert.equal(toolNameForSlug("india-company-check"), "crawldart_india_company_check");
});

test("price parser reads the 1,000-row cost table", () => {
  const table = "| 1,000 | about $2.50 | about $1.50 |\n";
  assert.deepEqual(parseReadmePrices(table), { free: 2.5, gold: 1.5 });
  const prose = "Suggested price per 1,000: Free $0.18, Gold $0.11.";
  assert.deepEqual(parseReadmePrices(prose), { free: 0.18, gold: 0.11 });
  const canonical =
    "Pricing: $3.60 per 1,000 results (Free plan), $2.16 (Gold). Start fee $0.00005 per run.\n| 1,000 | about $2.50 | about $1.50 |\n";
  assert.deepEqual(parseReadmePrices(canonical), { free: 3.6, gold: 2.16 });
  assert.equal(parseReadmePrices("no prices here"), null);
});

test("catalogue is the publish list only, with MCP limits and costs", () => {
  const catalog = generateCatalog(actorsDir());
  assert.equal(catalog.tools.length, 24);
  const names = catalog.tools.map((tool) => tool.name);
  assert.deepEqual(names, [
    "crawldart_tradeindia",
    "crawldart_exportersindia",
    "crawldart_goodfirms",
    "crawldart_takealot",
    "crawldart_bring_a_trailer",
    "crawldart_quintoandar_rentals",
    "crawldart_rakuten_japan",
    "crawldart_steam_store",
    "crawldart_luma_events",
    "crawldart_tokopedia",
    "crawldart_jumia",
    "crawldart_foodpanda",
    "crawldart_github",
    "crawldart_youtube",
    "crawldart_hackernews",
    "crawldart_google_play_reviews",
    "crawldart_wikipedia",
    "crawldart_amazon_products",
    "crawldart_google_maps_places",
    "crawldart_whop",
    "crawldart_aliexpress",
    "crawldart_booking_com",
    "crawldart_india_company_check",
    "crawldart_indiamart",
  ]);
  assert.equal(names.includes("crawldart_reddit"), false);
  assert.equal(names.includes("crawldart_sulekha"), false);

  for (const tool of catalog.tools) {
    assert.match(tool.description, /No login/);
    assert.match(tool.description, /per 1,000/);
    assert.equal(tool.description.includes(".."), false);
    assert.equal(tool.description.split("Returns").length, 2);
    assert.ok(tool.costPer1000Usd.free > 0);
    assert.ok(tool.costPer1000Usd.gold > 0);
    assert.equal(tool.inputSchema.properties.proxyConfiguration, undefined);
    const maxResults = tool.inputSchema.properties.maxResults;
    assert.equal(maxResults.default, 20);
    assert.equal(maxResults.minimum, 1);
    assert.ok((maxResults.maximum ?? 0) <= 200);
    assert.ok((maxResults.maximum ?? 0) >= 1);
    assert.equal(typeof tool.inputSchema.properties.maxTotalChargeUsd, "object");
    assert.ok(tool.required.includes("query"));
    assert.equal(tool.actorId.startsWith("crawldart/"), true);
  }

  const amazon = catalog.tools.find((tool) => tool.name === "crawldart_amazon_products");
  assert.equal(amazon?.inputSchema.properties.maxResults.maximum, 100);
  const wikipedia = catalog.tools.find((tool) => tool.name === "crawldart_wikipedia");
  assert.equal(wikipedia?.inputSchema.properties.maxResults.maximum, 40);
  const github = catalog.tools.find((tool) => tool.name === "crawldart_github");
  assert.equal(github?.inputSchema.properties.maxResults.maximum, 200);
  const booking = catalog.tools.find((tool) => tool.name === "crawldart_booking_com");
  assert.equal(booking?.inputSchema.properties.maxResults.maximum, 100);
  assert.equal(booking?.actorId, "crawldart/booking-com-scraper");
  const company = catalog.tools.find((tool) => tool.name === "crawldart_india_company_check");
  assert.equal(company?.inputSchema.properties.maxResults.maximum, 50);
  assert.equal(company?.actorId, "crawldart/india-company-check");
  const aliexpress = catalog.tools.find((tool) => tool.name === "crawldart_aliexpress");
  assert.equal(aliexpress?.inputSchema.properties.maxResults.maximum, 200);
  const indiamart = catalog.tools.find((tool) => tool.name === "crawldart_indiamart");
  assert.equal(indiamart?.inputSchema.properties.maxResults.maximum, 200);
  assert.equal(indiamart?.costPer1000Usd.free, 1.5);
  assert.equal(indiamart?.costPer1000Usd.gold, 0.9);
});

test("committed catalog.json matches the generator", () => {
  const fresh = generateCatalog(actorsDir());
  const committed = JSON.parse(readFileSync(catalogPath(), "utf8"));
  assert.deepEqual(committed, fresh);
});
