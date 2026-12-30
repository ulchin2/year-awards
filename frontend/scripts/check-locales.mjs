// Checks every locale file against the pt-BR source: same keys, same
// {{placeholders}}. Missing keys are allowed in the app (they fall back to
// pt-BR), but this script reports them so translators can complete a file.
// Usage: npm run i18n:check
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const localesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "i18n", "locales");

function flatten(obj, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") flatten(value, path, out);
    else out[path] = String(value);
  }
  return out;
}

const placeholders = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(",");
const source = flatten(JSON.parse(readFileSync(join(localesDir, "pt-BR.json"), "utf8")));
let failed = false;

for (const file of readdirSync(localesDir).filter((f) => f.endsWith(".json") && f !== "pt-BR.json")) {
  const messages = flatten(JSON.parse(readFileSync(join(localesDir, file), "utf8")));
  const missing = Object.keys(source).filter((k) => !(k in messages));
  const extra = Object.keys(messages).filter((k) => !(k in source));
  const badPlaceholders = Object.keys(source).filter(
    (k) => k in messages && placeholders(source[k]) !== placeholders(messages[k]),
  );
  const done = Object.keys(source).length - missing.length;
  console.log(`${file}: ${done}/${Object.keys(source).length} keys translated`);
  if (missing.length) console.log(`  missing (falls back to pt-BR): ${missing.join(", ")}`);
  if (extra.length) { console.log(`  unknown keys: ${extra.join(", ")}`); failed = true; }
  if (badPlaceholders.length) { console.log(`  placeholder mismatch: ${badPlaceholders.join(", ")}`); failed = true; }
}
process.exit(failed ? 1 : 0);
