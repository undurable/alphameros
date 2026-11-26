import { createMiddleware } from 'hono/factory';
import type { AppEnv, SessionUser } from './app.ts';

/** Require a signed-in user; sets c.var.user. */
export const requireUser = createMiddleware<AppEnv & { Variables: { user: SessionUser } }>(
  async (c, next) => {
    const session = await c.get('auth').api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: 'unauthorized' }, 401);
    c.set('user', { id: session.user.id, email: session.user.email, name: session.user.name });
    return next();
  },
);

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defense for cookie-authenticated routes: any write that carries a
 * cookie must come from our own origin. Browsers always send Origin on
 * POST/PUT/PATCH/DELETE. (SameSite=Lax cookies are the first line of defense.)
 */
export const sameOriginWrites = (origin: string) =>
  createMiddleware(async (c, next) => {
    if (SAFE_METHODS.has(c.req.method) || !c.req.header('cookie')) return next();
    if (c.req.header('origin') !== origin) return c.json({ error: 'forbidden_origin' }, 403);
    return next();
  });
