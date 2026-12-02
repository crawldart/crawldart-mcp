import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { executeTool } from "../src/execute.js";
import { resolveToken } from "../src/token.js";

const found = resolveToken({ allowCliFile: true });
if (!found) {
  const authFile = join(homedir(), ".apify", "auth.json");
  const reason = existsSync(authFile)
    ? "APIFY_TOKEN is not set, and the Apify CLI auth file has no token in it."
    : "APIFY_TOKEN is not set and no Apify CLI auth file was found.";
  console.log(`Smoke skipped: ${reason}`);
  process.exit(0);
}

console.log(`Smoke running crawldart_wikipedia (maxResults 1) with token from ${found.source === "env" ? "APIFY_TOKEN" : "the local Apify CLI auth file"}.`);
const result = await executeTool(
  "crawldart_wikipedia",
  { query: "quantum computing", maxResults: 1 },
  { token: found.token },
);
const summary = result.text.split("\n")[0] ?? result.text;
console.log(summary);
if (result.isError) process.exit(1);
