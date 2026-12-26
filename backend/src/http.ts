import type { Response } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function handleError(res: Response, error: unknown): void {
  if (error instanceof ZodError) {
    res.status(400).json({ error: error.issues.map((i) => i.message).join("; ") });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const code = (error as { code?: string }).code;
  if (code === "P2002") {
    res.status(409).json({ error: "Registro duplicado." });
    return;
  }
  if (code === "P2025") {
    res.status(404).json({ error: "Não encontrado." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Erro interno." });
}
