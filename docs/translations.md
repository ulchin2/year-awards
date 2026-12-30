# Translations / Traduções

Year Awards speaks Portuguese (pt-BR, the source language) and English, and
anyone can add or improve a translation. No coding experience needed beyond
editing a JSON file and opening a pull request.

O Year Awards fala português (pt-BR, o idioma original) e inglês, e qualquer
pessoa pode adicionar ou melhorar uma tradução.

## How it works

All user-facing text lives in one JSON file per language:

```
frontend/src/i18n/locales/
├── pt-BR.json   <- source language (default)
└── en.json
```

Keys are grouped by screen (`dashboard`, `ceremony`, `category`, …). The app
shows a language switcher in the header, remembers your choice, and falls
back to pt-BR for any key a translation hasn't covered yet — so a partial
translation is fine and can be improved over time.

## Add a new language

1. Fork the repo and clone your fork.
2. Copy the source file to your language code
   ([BCP 47](https://en.wikipedia.org/wiki/IETF_language_tag), e.g. `es`,
   `fr`, `pt-PT`, `ja`):

   ```bash
   cp frontend/src/i18n/locales/pt-BR.json frontend/src/i18n/locales/es.json
   ```

3. Translate the **values** only. Keep the keys exactly as they are, and keep
   every `{{placeholder}}` — the app fills those in (names, counts, dates).
   Example:

   ```json
   "greeting": "Buenas noches, {{name}}. La ceremonia de tu grupo empieza aquí."
   ```

4. Register the language in `frontend/src/i18n/index.tsx` (one import + one
   line, with the language's name in itself):

   ```ts
   import es from "./locales/es.json";
   // ...
   export const locales: Record<string, LocaleEntry> = {
     "pt-BR": { label: "Português", messages: ptBR },
     en: { label: "English", messages: en },
     es: { label: "Español", messages: es },
   };
   ```

5. Check your file and try it locally:

   ```bash
   cd frontend
   npm run i18n:check   # reports missing keys / placeholder mistakes
   npm install
   npm run dev          # pick your language in the header switcher
   ```

6. Open a pull request. Mention the language in the title, e.g.
   `feature(i18n): add spanish translation`.

## Fix or improve an existing translation

Edit the values in that language's JSON file and open a pull request. Small
fixes are very welcome — one string at a time is fine.

## Tips

- Keep the tone: this is a fun awards night with friends, not a corporate
  tool. Short and playful beats formal.
- Emoji in the source strings (🏆, 🥹) can stay.
- Dates and numbers are formatted automatically for the chosen language; you
  don't need to translate them.
- Error messages that come from the backend API are still in Portuguese for
  now; everything rendered by the frontend is translatable.
- If a string is ambiguous, open an issue with the "Translation" template and
  ask — context helps everyone.

Thank you for helping more groups run their own ceremony. 🏆
