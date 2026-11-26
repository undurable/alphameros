import { Hono } from 'hono';
import { asc, eq, like } from 'drizzle-orm';
import type { AppEnv } from '../app.ts';
import { learnerItems, reviewEvents, sessions, users, verifications } from '../db/schema.ts';
import { requireUser } from '../middleware.ts';

export const me = new Hono<AppEnv>()
  .use(requireUser)
  .get('/', (c) => c.json({ user: c.get('user') }))

  /** GDPR data export: everything stored about the user, as JSON. */
  .get('/export', (c) => {
    const db = c.get('db');
    const userId = c.get('user').id;
    const user = db.select().from(users).where(eq(users.id, userId)).get();
    const data = {
      exportedAt: new Date(c.get('now')()).toISOString(),
      user: user && {
        id: user.id,
        email: user.email,
        displayName: user.name,
        createdAt: user.createdAt.toISOString(),
      },
      sessions: db
        .select({ createdAt: sessions.createdAt, expiresAt: sessions.expiresAt })
        .from(sessions)
        .where(eq(sessions.userId, userId))
        .all(),
      reviewEvents: db
        .select({
          itemType: reviewEvents.itemType,
          itemId: reviewEvents.itemId,
          result: reviewEvents.result,
          at: reviewEvents.at,
          clientAt: reviewEvents.clientAt,
        })
        .from(reviewEvents)
        .where(eq(reviewEvents.userId, userId))
        .orderBy(asc(reviewEvents.at), asc(reviewEvents.id))
        .all(),
      learnerItems: db
        .select({
          itemType: learnerItems.itemType,
          itemId: learnerItems.itemId,
          vitality: learnerItems.vitality,
          tau: learnerItems.tau,
          lastSeen: learnerItems.lastSeen,
          reviews: learnerItems.reviews,
          lapses: learnerItems.lapses,
        })
        .from(learnerItems)
        .where(eq(learnerItems.userId, userId))
        .all(),
    };
    c.header('Content-Disposition', 'attachment; filename="alphameros-export.json"');
    return c.json(data);
  })

  /** Delete the account and every row that belongs to it. */
  .delete('/', async (c) => {
    const db = c.get('db');
    const { id, email } = c.get('user');
    // Sign out first so the response clears the session cookie.
    const signOut = await c
      .get('auth')
      .api.signOut({ headers: c.req.raw.headers, asResponse: true });
    db.transaction((tx) => {
      // Pending magic-link tokens carry the email address in their value.
      tx.delete(verifications)
        .where(like(verifications.value, `%${JSON.stringify(email).slice(1, -1)}%`))
        .run();
      // Sessions, accounts, review events and learner items cascade.
      tx.delete(users).where(eq(users.id, id)).run();
    });
    for (const cookie of signOut.headers.getSetCookie())
      c.header('Set-Cookie', cookie, { append: true });
    return c.json({ deleted: true });
  });
