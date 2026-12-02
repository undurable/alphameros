/** Thin fetch wrappers for the API. Same origin; cookies are sent automatically. */
import { localePath, type Locale } from '../i18n/locales.ts';
import { MeResponse, StateResponse, SyncResponse, type SyncRequest } from '../api-schemas/index.ts';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'HttpError';
  }
}

export interface Api {
  me(): Promise<MeResponse['user'] | null>;
  state(): Promise<StateResponse>;
  sync(body: SyncRequest): Promise<SyncResponse>;
  /** The link leads back to the site in this language (and the email is written in it). */
  requestMagicLink(email: string, locale: Locale): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: { 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok && res.status !== 401) throw new HttpError(res.status, `${path}: ${res.status}`);
  return res;
}

export const httpApi: Api = {
  async me() {
    const res = await call('/api/me');
    if (res.status === 401) return null;
    return MeResponse.parse(await res.json()).user;
  },
  async state() {
    const res = await call('/api/state');
    if (res.status === 401) throw new HttpError(401, 'unauthorized');
    return StateResponse.parse(await res.json());
  },
  async sync(body) {
    const res = await call('/api/sync', { method: 'POST', body: JSON.stringify(body) });
    if (res.status === 401) throw new HttpError(401, 'unauthorized');
    return SyncResponse.parse(await res.json());
  },
  async requestMagicLink(email, locale) {
    await call('/api/auth/sign-in/magic-link', {
      method: 'POST',
      body: JSON.stringify({
        email,
        callbackURL: localePath(locale, '/learn/'),
        errorCallbackURL: localePath(locale, '/account/'),
      }),
    });
  },
  async signOut() {
    await call('/api/auth/sign-out', { method: 'POST', body: '{}' });
  },
  async deleteAccount() {
    const res = await call('/api/me', { method: 'DELETE' });
    if (res.status === 401) throw new HttpError(401, 'unauthorized');
  },
};
