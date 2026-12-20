# Alphameros

_A Greek course that forgets, unless you remember it._

**Alphameros** = ἄλφα (_alpha_, "alphabet") + ἐφήμερος (_ephēmeros_,
"ephemeral"): the ephemeral alphabet. An online Ancient Greek course where
knowledge decays unless practiced. Part of the [Undurable](https://undurable.com) lab.

Live at [alphameros.undurable.com](https://alphameros.undurable.com) · source on [GitHub](https://github.com/undurable/alphameros).

Status: **Phase 1** (alphabet, lessons, accounts), with the "Papyrus" visual design in light and dark, in English and Italian (`/it/`). See [SPEC.md](SPEC.md) for the product and the plan.

## Stack

Astro + React islands (TypeScript, strict) · Node 26 + Hono · SQLite
(better-sqlite3, WAL) via Drizzle · zod · vitest · Docker Compose + Caddy.

## Getting started

```sh
nvm use                 # Node 26
npm ci
cp .env.example .env
npm run dev:api         # API on :8787 (creates ./data/alphameros.db)
npm run dev             # site on :4321
```

Sign-in links are printed in the API log in development (`MAILER=console`).

Full stack in Docker: `docker compose up --build` → http://localhost:8080.

## Scripts

| Script                     | What it does                                      |
| -------------------------- | ------------------------------------------------- |
| `npm test`                 | Unit and API tests (vitest, in-memory SQLite)     |
| `npm run typecheck`        | `astro check` + `tsc` for the API                 |
| `npm run lint` / `format`  | ESLint / Prettier                                 |
| `npm run validate:content` | Schemas, references, transliterations in /content |
| `npm run db:generate`      | New migration from `api/db/schema.ts`             |
| `npm run db:migrate`       | Apply migrations (also done at API startup)       |
| `npm run e2e`              | Build, then Playwright end-to-end tests           |
| `npm run ci`               | Everything CI runs, locally (except e2e)          |

## Layout

```
content/      course data (YAML), CC BY-SA 4.0; translations in content/i18n
src/lib/      pure shared code: greek, content, decay, srs, sync, i18n
src/views/    page views, one per page, rendered in each language
src/pages/    Astro routes (English at /, Italian at /it/)
api/          Hono server, Drizzle schema and migrations
deploy/       Dockerfile, Caddyfile
docs/         roadmap, curriculum, decisions, transliteration, pronunciation, content guide, privacy, deploy
e2e/          Playwright tests
```

## License

Code: [MIT](LICENSE). Content: [CC BY-SA 4.0](content/LICENSE.md).
