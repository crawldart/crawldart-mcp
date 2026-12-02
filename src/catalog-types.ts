/** JSON Schema subset stored in catalog.json and exposed as tool inputs. */
export interface SchemaProperty {
  type?: string | string[];
  title?: string;
  description?: string;
  enum?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  pattern?: string;
  items?: { type?: string };
  example?: unknown;
}

export interface InputSchema {
  type: "object";
  additionalProperties: false;
  required?: string[];
  properties: Record<string, SchemaProperty>;
}

export interface CatalogTool {
  name: string;
  slug: string;
  actorId: string;
  title: string;
  description: string;
  returns: string[];
  required: string[];
  costPer1000Usd: {
    free: number;
    gold: number;
  };
  inputSchema: InputSchema;
}

export interface Catalog {
  name: "crawldart";
  version: string;
  site: "https://crawldart.dev";
  startEventUsd: number;
  defaultMaxResults: number;
  mcpMaxResults: number;
  tools: CatalogTool[];
}
