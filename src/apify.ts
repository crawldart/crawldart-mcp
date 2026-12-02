const APIFY_API = "https://api.apify.com/v2";
export const RUN_TIMEOUT_SECS = 120;

export class ApifyCallError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApifyCallError";
  }
}

export function scrubSecrets(text: string, token?: string): string {
  let out = text.replace(/apify_api_[A-Za-z0-9]+/g, "[redacted]");
  if (token && token.length > 8) out = out.split(token).join("[redacted]");
  return out;
}

interface RunActorOptions {
  token: string;
  actorId: string;
  input: Record<string, unknown>;
  maxTotalChargeUsd?: number;
  fetchImpl?: typeof fetch;
  timeoutSecs?: number;
}

function actorUrl(actorId: string, timeoutSecs: number, maxTotalChargeUsd?: number): string {
  const id = actorId.replace("/", "~");
  const params = new URLSearchParams({ timeout: String(timeoutSecs) });
  if (typeof maxTotalChargeUsd === "number") params.set("maxTotalChargeUsd", String(maxTotalChargeUsd));
  return `${APIFY_API}/acts/${id}/run-sync-get-dataset-items?${params.toString()}`;
}

function messageFromBody(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string }; statusMessage?: string; message?: string };
    return parsed.error?.message || parsed.statusMessage || parsed.message || body.slice(0, 400);
  } catch {
    return body.slice(0, 400);
  }
}

/** Run an actor and return dataset items. Uses run-sync-get-dataset-items. */
export async function runActor(options: RunActorOptions): Promise<unknown[]> {
  const timeoutSecs = options.timeoutSecs ?? RUN_TIMEOUT_SECS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = actorUrl(options.actorId, timeoutSecs, options.maxTotalChargeUsd);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(options.input),
      signal: AbortSignal.timeout((timeoutSecs + 15) * 1000),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "network error";
    if (/timeout|aborted/i.test(reason)) {
      throw new ApifyCallError(`The run took longer than ${timeoutSecs} seconds and was stopped. Retry with a smaller maxResults.`);
    }
    throw new ApifyCallError(`Could not reach the Apify API. Check the network and try again. (${scrubSecrets(reason, options.token)})`);
  }

  const body = await response.text();
  const safe = scrubSecrets(body, options.token);
  if (response.status === 401 || response.status === 403) {
    throw new ApifyCallError("Apify rejected the token. Check APIFY_TOKEN in your MCP config. Create one at https://console.apify.com/account/integrations");
  }
  if (response.status === 404) {
    throw new ApifyCallError(`Actor ${options.actorId} was not found on Apify. It may not be public yet. See https://crawldart.dev`);
  }
  if (response.status === 408) {
    throw new ApifyCallError(`The run took longer than ${timeoutSecs} seconds and was stopped. Retry with a smaller maxResults.`);
  }
  if (!response.ok) {
    throw new ApifyCallError(`Apify run failed (${response.status}): ${scrubSecrets(messageFromBody(safe), options.token)}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body) as unknown;
  } catch {
    throw new ApifyCallError("Apify returned a response that was not JSON.");
  }
  if (Array.isArray(parsed)) return parsed;
  const detail = messageFromBody(safe);
  throw new ApifyCallError(`Apify did not return dataset rows. ${scrubSecrets(detail, options.token)}`);
}
