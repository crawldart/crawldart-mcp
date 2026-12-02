import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface TokenSource {
  token: string;
  source: "env" | "cli";
}

function tokenString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Pull a token string from the Apify CLI auth file (flat or profile-shaped). */
export function tokenFromAuthFile(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("{")) return trimmed;
  const parsed = JSON.parse(trimmed) as unknown;
  return findToken(parsed);
}

function findToken(value: unknown, depth = 0): string | null {
  if (depth > 5 || typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const direct = tokenString(record.token);
  if (direct) return direct;
  for (const child of Object.values(record)) {
    const found = findToken(child, depth + 1);
    if (found) return found;
  }
  return null;
}

/**
 * Resolve a token without printing it.
 * The Apify CLI auth file is used only when APIFY_TOKEN is unset (local smoke runs).
 */
export function resolveToken(options: { allowCliFile?: boolean } = {}): TokenSource | null {
  const fromEnv = process.env.APIFY_TOKEN?.trim();
  if (fromEnv) return { token: fromEnv, source: "env" };
  if (!options.allowCliFile) return null;
  const file = join(homedir(), ".apify", "auth.json");
  if (!existsSync(file)) return null;
  try {
    const token = tokenFromAuthFile(readFileSync(file, "utf8"));
    if (!token) return null;
    return { token, source: "cli" };
  } catch {
    return null;
  }
}

export function tokenFromAuthorization(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const value = header.trim();
  if (!value) return undefined;
  const bearer = value.match(/^Bearer\s+(\S+)$/i);
  return (bearer ? bearer[1] : value).trim() || undefined;
}

export const MISSING_TOKEN_MESSAGE = "APIFY_TOKEN is missing. Set it in your MCP client config (stdio) or send Authorization: Bearer <token> (HTTP). The token is your own Apify token from https://console.apify.com/account/integrations and is never stored.";
