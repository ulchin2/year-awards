import { z } from "zod";

/**
 * An image is either an https URL or an uploaded photo sent as a data URL.
 * Uploads are resized in the browser and stored in Postgres, since the
 * free hosting tier has no persistent disk. The size cap keeps a single
 * photo from bloating the database or API responses.
 */
const MAX_DATA_URL_LENGTH = 1_500_000;
const DATA_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export const imageUrl = z
  .string()
  .trim()
  .refine(
    (value) =>
      value.startsWith("https://") ||
      (value.length <= MAX_DATA_URL_LENGTH && DATA_IMAGE.test(value)),
    "Envie uma foto ou informe uma URL https:// válida.",
  );
