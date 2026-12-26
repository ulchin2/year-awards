import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { authRouter } from "./routes/auth.js";
import { awardsRouter } from "./routes/awards.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
// backend/src (dev) and backend/dist (prod) are both two levels below root.
const frontendDist = path.resolve(currentDir, "../../frontend/dist");

export function createApp() {
  const app = express();
  // Behind Render's proxy, so secure cookies and req.protocol work.
  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Profile and award images are external https URLs by design;
          // blob: is how the browser reads a photo before uploading it.
          imgSrc: ["'self'", "data:", "https:", "blob:"],
        },
      },
    }),
  );
  app.use(
    cors({
      // In production the frontend is served by this same service
      // (same origin), so CORS only matters for local dev.
      origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
      credentials: true,
    }),
  );
  // Room for one resized photo upload (data URL) per request.
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/auth", authRouter);
  app.use("/api/awards", awardsRouter);

  if (existsSync(path.join(frontendDist, "index.html"))) {
    app.use(express.static(frontendDist));
    // SPA fallback: any non-API GET returns the app shell.
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  }
  return app;
}
