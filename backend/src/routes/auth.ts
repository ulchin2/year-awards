import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { HttpError, handleError } from "../http.js";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  type AuthedRequest,
} from "../middleware/auth.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.js";
import { httpsUrl } from "../validation.js";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome."),
  nickname: z.string().trim().max(40).optional(),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  // bcrypt only uses the first 72 bytes, so cap the length there.
  password: z
    .string()
    .min(8, "A senha precisa de pelo menos 8 caracteres.")
    .max(72, "A senha pode ter no máximo 72 caracteres."),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  password: z.string().min(1, "Informe a senha.").max(128),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).optional(),
  nickname: z.string().trim().max(40).nullable().optional(),
  photoUrl: httpsUrl.nullable().optional(),
});

function publicUser(user: {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  email: string;
}) {
  return {
    id: user.id,
    name: user.name,
    nickname: user.nickname,
    photoUrl: user.photoUrl,
    email: user.email,
  };
}

authRouter.post("/register", registerLimiter, async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new HttpError(409, "Já existe uma conta com esse e-mail.");
    const user = await prisma.user.create({
      data: {
        name: data.name,
        nickname: data.nickname || null,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 10),
      },
    });
    setSessionCookie(res, user.id);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    handleError(res, error);
  }
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      throw new HttpError(401, "E-mail ou senha incorretos.");
    }
    setSessionCookie(res, user.id);
    res.json({ user: publicUser(user) });
  } catch (error) {
    handleError(res, error);
  }
});

authRouter.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw new HttpError(401, "Sessão inválida.");
    res.json({ user: publicUser(user) });
  } catch (error) {
    handleError(res, error);
  }
});

authRouter.patch("/me", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const data = profileSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.nickname !== undefined ? { nickname: data.nickname || null } : {}),
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl || null } : {}),
      },
    });
    res.json({ user: publicUser(user) });
  } catch (error) {
    handleError(res, error);
  }
});
