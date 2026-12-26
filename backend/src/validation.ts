import { z } from "zod";

/**
 * Image URLs only over https. z.string().url() alone also accepts
 * javascript:, data: and plain http:, none of which belong in an <img>.
 */
export const httpsUrl = z
  .string()
  .trim()
  .url("URL inválida.")
  .refine((value) => value.startsWith("https://"), "A URL precisa começar com https://");
