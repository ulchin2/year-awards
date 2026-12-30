# Contributing

Thanks for helping Year Awards grow. 🏆

## Translations

The easiest way to contribute: add or improve a language. All text lives in
`frontend/src/i18n/locales/<code>.json`, and the step-by-step guide is in
[docs/translations.md](docs/translations.md).

## Code

```bash
docker compose up -d          # Postgres
cd backend && npm install && npx prisma migrate dev && npm run dev
cd frontend && npm install && npm run dev
```

Before opening a pull request:

```bash
cd backend && npm test && npm run build
cd frontend && npm run build && npm run i18n:check
```

- TypeScript everywhere, no `any`. Permission rules are enforced in the
  backend, never only in the UI. Individual votes are never exposed.
- New user-facing text goes into `frontend/src/i18n/locales/pt-BR.json` (and
  `en.json` if you can), never hardcoded in a component.
- Commit messages follow `type(scope): description` in lowercase English,
  e.g. `feature(ceremony): add winner photo` or `fix(voting): block duplicate vote`.

## Issues

Bug reports and ideas are welcome. For translation questions, use the
"Translation" issue template.
