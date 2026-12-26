import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Load backend/.env for local dev before anything reads process.env
// (Prisma included). In production the platform injects real env vars,
// which loadEnvFile never overrides.
const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env");
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const { createApp } = await import("./app.js");
const { jwtSecret } = await import("./middleware/auth.js");

// Fail fast on a missing or weak secret instead of on the first login.
jwtSecret();

const port = Number(process.env.PORT ?? 3333);
createApp().listen(port, () => {
  console.log(`Year Awards API on http://localhost:${port}`);
});
