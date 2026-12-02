import type { InputSchema, SchemaProperty } from "./catalog-types.js";

export class InputMapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputMapError";
  }
}

export interface MappedInput {
  input: Record<string, unknown>;
  maxTotalChargeUsd?: number;
}

function primaryType(property: SchemaProperty): string {
  if (Array.isArray(property.type)) {
    return property.type.find((item) => item !== "null") ?? "string";
  }
  return property.type ?? "string";
}

function fail(message: string): never {
  throw new InputMapError(message);
}

function asNumber(value: unknown, name: string): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  fail(`${name} must be a number.`);
}

function clampNumber(value: number, property: SchemaProperty, name: string): number {
  if (typeof property.minimum === "number" && value < property.minimum) {
    fail(`${name} must be at least ${property.minimum}.`);
  }
  if (typeof property.maximum === "number" && value > property.maximum) return property.maximum;
  return value;
}

function mapValue(name: string, property: SchemaProperty, value: unknown): unknown {
  const type = primaryType(property);
  if (type === "integer" || type === "number") {
    const numeric = asNumber(value, name);
    if (type === "integer" && !Number.isInteger(numeric)) fail(`${name} must be a whole number.`);
    return clampNumber(numeric, property, name);
  }
  if (type === "boolean") {
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    fail(`${name} must be true or false.`);
  }
  if (type === "array") {
    if (!Array.isArray(value)) fail(`${name} must be a list.`);
    return value.map((item) => {
      if (typeof item !== "string") fail(`${name} must be a list of strings.`);
      return item;
    });
  }
  if (typeof value !== "string") fail(`${name} must be text.`);
  const text = value.trim();
  if (property.enum && !property.enum.includes(text)) {
    fail(`${name} must be one of: ${property.enum.join(", ")}.`);
  }
  if (property.minLength && text.length < property.minLength) {
    fail(`${name} must be at least ${property.minLength} characters.`);
  }
  if (property.pattern) {
    const pattern = new RegExp(property.pattern);
    if (!pattern.test(text)) fail(`${name} does not match the expected format.`);
  }
  return text;
}

/**
 * Apply MCP limits and drop anything that is not a public actor input.
 * maxTotalChargeUsd is returned separately so it can be sent as a run option.
 */
export function mapToolInput(schema: InputSchema, raw: unknown): MappedInput {
  if (raw === undefined || raw === null) raw = {};
  if (typeof raw !== "object" || Array.isArray(raw)) fail("Tool input must be an object.");
  const source = raw as Record<string, unknown>;
  const input: Record<string, unknown> = {};
  let maxTotalChargeUsd: number | undefined;

  for (const [name, property] of Object.entries(schema.properties)) {
    const present = source[name] !== undefined && source[name] !== null && source[name] !== "";
    if (!present) continue;
    if (name === "maxTotalChargeUsd") {
      const amount = asNumber(source[name], name);
      if (amount < 0) fail("maxTotalChargeUsd cannot be negative.");
      maxTotalChargeUsd = amount;
      continue;
    }
    input[name] = mapValue(name, property, source[name]);
  }

  if (!("maxResults" in input)) {
    const maxResults = schema.properties.maxResults;
    input.maxResults = typeof maxResults?.default === "number" ? maxResults.default : 20;
  }

  for (const name of schema.required ?? []) {
    const value = input[name];
    if (typeof value !== "string" || value.length === 0) {
      fail(`Missing required input: ${name}.`);
    }
  }

  if (maxTotalChargeUsd === undefined) return { input };
  return { input, maxTotalChargeUsd };
}
