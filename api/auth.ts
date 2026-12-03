/**
 * Authentication: Better Auth with passwordless email magic links.
 * Sessions live in SQLite and are sent as httpOnly, SameSite=Lax cookies
 * (Secure on HTTPS).
 */
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { magicLink } from 'better-auth/plugins/magic-link';
import type { Db } from './db/client.ts';
import { accounts, sessions, users, verifications } from './db/schema.ts';
import { magicLinkMail, type Mailer } from './email/mailer.ts';
import type { Env } from './env.ts';

export interface AuthDeps {
  db: Db;
  env: Env;
  mailer: Mailer;
}

export function createAuth({ db, env, mailer }: AuthDeps) {
  const https = env.PUBLIC_ORIGIN.startsWith('https:');
  return betterAuth({
    appName: 'Alphameros',
    baseURL: env.PUBLIC_ORIGIN,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.PUBLIC_ORIGIN],
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
      // better-sqlite3 is synchronous; Drizzle cannot run async callbacks in its transactions.
      transaction: false,
    }),
    emailAndPassword: { enabled: false },
    session: {
      expiresIn: 60 * 60 * 24 * 60, // 60 days
      updateAge: 60 * 60 * 24, // refresh expiry at most once a day
    },
    advanced: {
      useSecureCookies: https,
      // Caddy sets X-Forwarded-For to exactly the real client address (deploy/Caddyfile).
      ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
    },
    rateLimit: {
      enabled: env.NODE_ENV !== 'test',
      window: 60,
      max: 100,
    },
    databaseHooks: {
      session: {
        create: {
          // Data minimization: the IP is used for rate limiting only, never stored.
          before: async (session) => ({
            data: { ...session, ipAddress: null, userAgent: null },
          }),
        },
      },
    },
    plugins: [
      magicLink({
        expiresIn: 15 * 60,
        storeToken: 'hashed',
        rateLimit: { window: 15 * 60, max: 5 },
        sendMagicLink: async ({ email, url }) => {
          await mailer.send(magicLinkMail(email, url));
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
