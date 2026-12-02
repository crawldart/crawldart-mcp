import { writeFileSync } from "node:fs";
import { generateCatalog } from "../src/generate-catalog.js";
import { actorsDir, catalogPath } from "../src/paths.js";

const catalog = generateCatalog(actorsDir());
writeFileSync(catalogPath(), `${JSON.stringify(catalog, null, 2)}\n`);
console.error(`Wrote ${catalog.tools.length} tools to ${catalogPath()}`);
