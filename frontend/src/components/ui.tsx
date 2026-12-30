import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { useTranslation } from "../i18n";

export function GoldButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-full bg-gradient-to-b from-[#f6e27a] to-[#b8912a] px-5 py-2.5 font-semibold text-black shadow-[0_0_18px_rgba(212,175,55,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

export function GhostButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="gold-border rounded-full px-4 py-2 text-sm text-[#f0d98c] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

export function Field(
  props: InputHTMLAttributes<HTMLInputElement> & { label: string },
) {
  const { label, ...input } = props;
  return (
    <label className="block text-left">
      <span className="mb-1 block text-sm text-[#f0d98c]">{label}</span>
      <input
        {...input}
        className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-[#f5efe0] outline-none placeholder:text-white/30 focus:border-[#d4af37]"
      />
    </label>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="gold-border rounded-3xl bg-[#14141c]/90 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
      {children}
    </div>
  );
}

export function Avatar({ name, photoUrl, size = 44 }: { name: string; photoUrl: string | null; size?: number }) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        className="rounded-full border border-[#d4af37]/60 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="flex items-center justify-center rounded-full border border-[#d4af37]/60 bg-[#1c1c28] font-bold text-[#f0d98c]"
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="rounded-xl border border-red-400/40 bg-red-950/50 px-4 py-2 text-sm text-red-200">
      {message}
    </p>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return <p className="py-16 text-center text-[#f0d98c]">{t("common.loading")}</p>;
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="gold-border rounded-3xl bg-[#14141c]/70 px-6 py-12 text-center">
      <p className="text-4xl" aria-hidden>🏆</p>
      <p className="mt-3 text-lg">{title}</p>
      {hint ? <p className="mt-1 text-sm text-white/60">{hint}</p> : null}
    </div>
  );
}

/**
 * Wide banner that never crops the photo: the full image sits contained
 * over a blurred, darkened copy of itself filling the frame.
 */
export function BannerImage({ src, className = "" }: { src: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-black/50 ${className}`}>
      <img
        src={src}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
      />
      <img src={src} alt="" className="relative h-full w-full object-contain" />
    </div>
  );
}
