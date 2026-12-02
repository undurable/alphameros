# Privacy

The user-facing policy is `src/pages/privacy/index.astro` (draft: controller
name and contact still to be filled in). This file records how the code
implements it.

| Promise                          | Where                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------- |
| Only email + learning state      | `api/db/schema.ts` (`users`, `review_events`, `learner_items`)                   |
| No IP / user agent stored        | `api/auth.ts` (`databaseHooks.session.create.before`)                            |
| Magic-link tokens hashed, 15 min | `api/auth.ts` (`storeToken: 'hashed'`, `expiresIn`)                              |
| One strictly necessary cookie    | Better Auth session cookie, httpOnly, SameSite=Lax, Secure on HTTPS              |
| Data export (JSON)               | `GET /api/me/export` (`api/routes/me.ts`)                                        |
| Deletion that really deletes     | `DELETE /api/me`: cascades + pending tokens; tested in `api/app.test.ts` and e2e |
| No third parties in the page     | CSP `default-src 'self'`, system fonts, no analytics                             |
| Guest data stays local           | IndexedDB until sign-in (`src/lib/sync`)                                         |

Processors: EU hosting; Resend, Inc. (US, sign-in emails; SCCs in its DPA, to be accepted by the owner).

Open: controller identity and contact, minimum age (16 by default), backup
retention once backups exist (policy says up to 6 months).
