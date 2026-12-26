import { rateLimit } from "express-rate-limit";
import type { Request, Response } from "express";

function tooManyRequests(_req: Request, res: Response): void {
  res.status(429).json({ error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." });
}

const base = {
  standardHeaders: true as const,
  legacyHeaders: false,
  handler: tooManyRequests,
};

/** Failed logins only, so a shared IP does not lock out legitimate users. */
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
});

export const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
});

/** Invite codes are short enough to type, so guessing must stay slow. */
export const joinLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
});
