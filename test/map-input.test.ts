import assert from "node:assert/strict";
import { test } from "node:test";
import type { InputSchema } from "../src/catalog-types.js";
import { InputMapError, mapToolInput } from "../src/map-input.js";
import { tokenFromAuthFile } from "../src/token.js";
import { estimateCost, formatUsd } from "../src/pricing.js";
import type { CatalogTool } from "../src/catalog-types.js";

const schema: InputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["query"],
  properties: {
    query: { type: "string", description: "Keyword or URL" },
    marketplace: { type: "string", enum: ["US", "IN"], default: "US" },
    maxResults: { type: "integer", default: 20, minimum: 1, maximum: 100 },
    maxTotalChargeUsd: { type: "number", minimum: 0 },
  },
};

test("defaults maxResults to 20 and keeps required query", () => {
  const mapped = mapToolInput(schema, { query: " wireless mouse " });
  assert.deepEqual(mapped, { input: { query: "wireless mouse", maxResults: 20 } });
});

test("caps maxResults at the schema maximum and lifts the charge cap out", () => {
  const mapped = mapToolInput(schema, { query: "mouse", maxResults: "500", maxTotalChargeUsd: 0.1, marketplace: "IN" });
  assert.deepEqual(mapped, {
    input: { query: "mouse", maxResults: 100, marketplace: "IN" },
    maxTotalChargeUsd: 0.1,
  });
});

test("drops unknown fields such as proxy settings", () => {
  const mapped = mapToolInput(schema, { query: "mouse", proxyConfiguration: { useApifyProxy: true }, extra: 1 });
  assert.deepEqual(mapped.input, { query: "mouse", maxResults: 20 });
});

test("rejects a missing query, a bad enum, and a negative charge", () => {
  assert.throws(() => mapToolInput(schema, {}), InputMapError);
  assert.throws(() => mapToolInput(schema, { query: "mouse", marketplace: "FR" }), /one of/);
  assert.throws(() => mapToolInput(schema, { query: "mouse", maxTotalChargeUsd: -1 }), /negative/);
});

test("auth file parser reads a flat token and a profile token", () => {
  assert.equal(tokenFromAuthFile('{"token":"apify_api_example","id":"abc"}'), "apify_api_example");
  const profile = JSON.stringify({ version: 2, profiles: { user1: { username: "crawldart", token: "apify_api_profile" } } });
  assert.equal(tokenFromAuthFile(profile), "apify_api_profile");
  assert.equal(tokenFromAuthFile('{"version":2,"secretsBackend":"keyring","profiles":{"user1":{"username":"crawldart"}}}'), null);
});

test("estimate turns rows into USD with the start event", () => {
  const tool = {
    name: "crawldart_wikipedia",
    actorId: "crawldart/wikipedia-scraper",
    costPer1000Usd: { free: 0.2, gold: 0.12 },
  } as CatalogTool;
  const quote = estimateCost(tool, 20, "free", 0.00005);
  assert.equal(quote.resultsUsd, 0.004);
  assert.equal(quote.usd, 0.00405);
  assert.equal(estimateCost(tool, 1000, "gold", 0.00005).usd, 0.12005);
  assert.equal(formatUsd(0.8), "$0.80");
  assert.equal(formatUsd(0.00005), "$0.00005");
});
