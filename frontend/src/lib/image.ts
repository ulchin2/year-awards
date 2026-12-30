import { getStoredLocale, translate } from "../i18n";

/**
 * Resize an uploaded photo in the browser and return it as a JPEG data URL.
 * Keeps uploads small enough to store in Postgres and send as JSON.
 */
export async function fileToDataUrl(file: File, maxDimension = 800): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error(translate(getStoredLocale(), "image.chooseImage"));
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error(translate(getStoredLocale(), "image.tooLarge"));
  }
  const source = await decode(file);
  try {
    const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error(translate(getStoredLocale(), "image.processError"));
    context.fillStyle = "#14141c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    if (source instanceof ImageBitmap) source.close();
  }
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  // createImageBitmap handles camera photos (EXIF orientation) best.
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // fall through to the <img> decoder
  }
  const objectUrl = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(translate(getStoredLocale(), "image.readError")));
    img.src = objectUrl;
  });
}
