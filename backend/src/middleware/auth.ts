import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma.js";
import { HttpError, handleError } from "../http.js";

export interface AuthedRequest extends Request {
  userId?: string;
}

export const COOKIE_NAME = "year_awards_session";

const KNOWN_PLACEHOLDER_SECRETS = ["dev-secret-change-me"];

export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "JWT_SECRET is required. Copy backend/.env.example to backend/.env and set a long random value.",
    );
  }
  if (process.env.NODE_ENV === "production") {
    if (secret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.includes(secret) || /change[-_ ]?me/i.test(secret)) {
      throw new Error("JWT_SECRET must be a random value with at least 32 characters in production.");
    }
  }
  return secret;
}

export function setSessionCookie(res: Response, userId: string): void {
  const token = jwt.sign({ sub: userId }, jwtSecret(), { expiresIn: "30d" });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = (req.cookies as Record<string, string> | undefined)?.[COOKIE_NAME];
  if (token) {
    try {
      const payload = jwt.verify(token, jwtSecret()) as { sub?: string };
      if (payload.sub) req.userId = payload.sub;
    } catch {
      // invalid cookie: treat as visitor
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.userId) {
      handleError(res, new HttpError(401, "Faça login para continuar."));
      return;
    }
    next();
  });
}

export async function membershipRole(awardId: string, userId: string | undefined): Promise<string | null> {
  if (!userId) return null;
  const member = await prisma.awardMember.findUnique({
    where: { awardId_userId: { awardId, userId } },
  });
  return member?.role ?? null;
}
