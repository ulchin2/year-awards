import { useRef, useState } from "react";
import { fileToDataUrl } from "../lib/image";
import { GhostButton } from "./ui";
import { useTranslation } from "../i18n";

/**
 * Photo picker: upload from the device (resized in the browser) or paste
 * an https URL. The value is a data URL or an https URL, or "" for none.
 */
export function ImageUpload({
  label,
  value,
  onChange,
  maxDimension = 800,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxDimension?: number;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isUpload = value.startsWith("data:");

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await fileToDataUrl(file, maxDimension));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("image.error"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="text-left">
      <span className="mb-1 block text-sm text-[#f0d98c]">{label}</span>
      <div className="flex items-center gap-3">
        {value ? (
          <img
            src={value}
            alt=""
            className="h-24 w-24 shrink-0 rounded-xl border border-white/15 bg-black/40 object-contain"
          />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <GhostButton type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? t("image.processing") : value ? t("image.changePhoto") : t("image.uploadPhoto")}
          </GhostButton>
          {value ? (
            <GhostButton type="button" disabled={busy} onClick={() => onChange("")}>
              {t("common.remove")}
            </GhostButton>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label={label}
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      <input
        type="url"
        value={isUpload ? "" : value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={isUpload ? t("image.uploadedPlaceholder") : t("image.urlPlaceholder")}
        aria-label={t("image.urlLabel", { label })}
        className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-[#f5efe0] outline-none placeholder:text-white/30 focus:border-[#d4af37]"
      />
      {error ? <p className="mt-1 text-sm text-red-300">{error}</p> : null}
    </div>
  );
}
