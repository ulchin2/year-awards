import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import ptBR from "./locales/pt-BR.json";
import en from "./locales/en.json";

/**
 * Community translations.
 *
 * To add a language:
 *   1. Copy `locales/pt-BR.json` to `locales/<code>.json` (e.g. `es.json`)
 *      and translate the values (keep the keys and the {{placeholders}}).
 *   2. Import it below and add one line to `locales`.
 * That's it — the language switcher picks it up automatically, and any
 * missing key falls back to pt-BR. See docs/translations.md.
 */

export type Messages = typeof ptBR;

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

/** Dot-notation keys of the source locale, e.g. "ceremony.openEnvelope". */
export type TranslationKey = {
  [K in keyof Messages & string]: Messages[K] extends string
    ? K
    : `${K}.${keyof Messages[K] & string}`;
}[keyof Messages & string];

export const DEFAULT_LOCALE = "pt-BR";
const STORAGE_KEY = "year-awards-language";

interface LocaleEntry {
  /** Name shown in the switcher, in the language itself. */
  label: string;
  messages: DeepPartial<Messages>;
}

export const locales: Record<string, LocaleEntry> = {
  "pt-BR": { label: "Português", messages: ptBR },
  en: { label: "English", messages: en },
};

function lookup(messages: DeepPartial<Messages>, key: TranslationKey): string | undefined {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

export type TranslationVars = Record<string, string | number>;

/**
 * Translate a key for a locale, falling back to pt-BR (and finally to the
 * key itself) when a translation is missing. `{{name}}` placeholders are
 * replaced from `vars`.
 */
export function translate(
  locale: string,
  key: TranslationKey,
  vars?: TranslationVars,
): string {
  const template =
    lookup(locales[locale]?.messages ?? {}, key) ?? lookup(ptBR, key) ?? key;
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export function getStoredLocale(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && stored in locales) return stored;
  } catch {
    // storage unavailable (private mode etc.) — fall through to detection
  }
  // First visit: match the browser language against the available locales
  // (en-US -> en, pt-PT -> pt-BR). An explicit choice above always wins.
  for (const preferred of navigator.languages ?? [navigator.language]) {
    if (!preferred) continue;
    if (preferred in locales) return preferred;
    const base = preferred.split("-")[0]?.toLowerCase();
    const match = Object.keys(locales).find(
      (code) => code.split("-")[0]?.toLowerCase() === base,
    );
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

interface I18nState {
  locale: string;
  setLocale: (locale: string) => void;
  t: (key: TranslationKey, vars?: TranslationVars) => string;
  formatNumber: (value: number) => string;
  formatDateTime: (date: Date) => string;
}

const I18nContext = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<string>(getStoredLocale);

  const setLocale = useCallback((next: string) => {
    if (!(next in locales)) return;
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore: the choice just won't persist
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nState>(
    () => ({
      locale,
      setLocale,
      t: (key, vars) => translate(locale, key, vars),
      formatNumber: (n) => new Intl.NumberFormat(locale).format(n),
      formatDateTime: (date) =>
        date.toLocaleString(locale, {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }),
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation(): I18nState {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useTranslation outside I18nProvider");
  return ctx;
}

/** Discreet language picker for the header/footer. */
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation();
  return (
    <label className="flex items-center gap-1 text-sm text-white/70">
      <span aria-hidden>🌐</span>
      <select
        aria-label={t("common.language")}
        value={locale}
        onChange={(e) => setLocale(e.target.value)}
        className="cursor-pointer rounded-full border border-white/15 bg-black/40 px-2 py-1 text-sm text-[#f0d98c] outline-none focus:border-[#d4af37]"
      >
        {Object.entries(locales).map(([code, entry]) => (
          <option key={code} value={code}>
            {entry.label}
          </option>
        ))}
      </select>
    </label>
  );
}
