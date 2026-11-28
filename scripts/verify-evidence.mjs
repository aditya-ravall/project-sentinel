import { readFile } from "node:fs/promises";
import { verifyEvidenceChain } from "../packages/runtime/dist/evidence.js";
const path = process.argv[2];
if (!path) { console.error("Usage: npm run verify:evidence -- path/to/evidence.json"); process.exit(2); }
const payload = JSON.parse(await readFile(path, "utf8"));
const events = Array.isArray(payload) ? payload : payload.events;
if (!Array.isArray(events)) throw new Error("Evidence file must be an array or an object containing an events array.");
const result = await verifyEvidenceChain(events);
console.log(JSON.stringify(result, null, 2));
if (!result.valid) process.exit(1);
