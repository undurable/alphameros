import { z } from 'zod';

/** Used only when no secret is configured and the site is not served over HTTPS. */
export const DEV_AUTH_SECRET = 'dev-only-secret-do-not-use-in-production-0000';

const Env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8787),
    DATABASE_PATH: z.string().min(1).default('./data/alphameros.db'),
    /** Public origin of the site (scheme + host), e.g. https://alphameros.undurable.com */
    PUBLIC_ORIGIN: z.url().default('http://localhost:4321'),
    BETTER_AUTH_SECRET: z.string().min(32).default(DEV_AUTH_SECRET),
    /** console: log links (dev); file: append JSON lines to MAIL_FILE (tests); smtp: send. */
    MAILER: z.enum(['console', 'file', 'smtp']).default('console'),
    MAIL_FILE: z.string().default('./data/mail.jsonl'),
    /** e.g. smtps://user:pass@smtp.example.eu:465 */
    SMTP_URL: z.string().optional(),
    MAIL_FROM: z.string().default('Alphameros <no-reply@undurable.com>'),
    /**
     * Test deployments only: allow MAILER=console on a public origin. Sign-in
     * links then appear only in the server log (docker compose logs api), so only
     * whoever can read the log can sign in. Never for real users.
     */
    ALLOW_CONSOLE_MAILER: z
      .enum(['true', 'false', '1', '0'])
      .default('false')
      .transform((v) => v === 'true' || v === '1'),
    /** Serve the static site from this directory (single-process mode, e2e tests). */
    STATIC_DIR: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const https = env.PUBLIC_ORIGIN.startsWith('https:');
    if (https && env.BETTER_AUTH_SECRET === DEV_AUTH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_SECRET'],
        message: 'must be set to a random value (openssl rand -base64 32) on a public origin',
      });
    }
    if (https && env.MAILER !== 'smtp' && !(env.MAILER === 'console' && env.ALLOW_CONSOLE_MAILER)) {
      ctx.addIssue({
        code: 'custom',
        path: ['MAILER'],
        message:
          'must be smtp on a public origin (or console with ALLOW_CONSOLE_MAILER=true, tests only)',
      });
    }
    if (env.MAILER === 'smtp' && !env.SMTP_URL) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_URL'], message: 'required when MAILER=smtp' });
    }
  });
export type Env = z.infer<typeof Env>;

/** Parse environment variables once at startup; fail fast on bad config. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Empty values (e.g. `FOO=` from Docker Compose) count as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const result = Env.safeParse(cleaned);
  if (!result.success) {
    throw new Error(`Invalid environment: ${z.prettifyError(result.error)}`);
  }
  return result.data;
}
