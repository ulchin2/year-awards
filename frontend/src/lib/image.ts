/**
 * Resize an uploaded photo in the browser and return it as a JPEG data URL.
 * Keeps uploads small enough to store in Postgres and send as JSON.
 */
export async function fileToDataUrl(file: File, maxDimension = 800): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Escolha um arquivo de imagem.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Essa foto é muito grande. Escolha uma de até 15 MB.");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Não consegui ler essa imagem."));
      img.src = objectUrl;
    });
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não consegui processar essa imagem.");
    context.fillStyle = "#14141c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
