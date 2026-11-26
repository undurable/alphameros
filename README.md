# Alphameros

_A Greek course that forgets, unless you remember it._

**Alphameros** = ἄλφα (_alpha_, "alphabet") + ἐφήμερος (_ephēmeros_,
"ephemeral"): the ephemeral alphabet. An online Ancient Greek course where
knowledge decays unless practiced. Part of the [Undurable](https://undurable.com) lab.

Status: **Phase 0** (setup). See [SPEC.md](SPEC.md) for the product and the plan.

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
| `npm run ci`               | Everything CI runs, locally                       |

## Layout

```
content/      course data (YAML), CC BY-SA 4.0
src/lib/      pure shared code: greek, content, decay, srs, sync
src/pages/    Astro pages
api/          Hono server, Drizzle schema and migrations
deploy/       Dockerfile, Caddyfile
docs/         decisions, transliteration, pronunciation, content guide, deploy
```

## License

Code: [MIT](LICENSE). Content: [CC BY-SA 4.0](content/LICENSE.md).
