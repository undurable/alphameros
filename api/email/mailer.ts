import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../env.ts';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Transport-agnostic email sending; the provider is chosen by configuration. */
export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** Development: print the email (including the magic link) to the server log. */
export class ConsoleMailer implements Mailer {
  async send(mail: Mail): Promise<void> {
    console.info(`[mail] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
  }
}

/** Tests: append each email as one JSON line, so e2e tests can read magic links. */
export class FileMailer implements Mailer {
  private readonly path: string;
  constructor(path: string) {
    this.path = path;
    mkdirSync(dirname(path), { recursive: true });
  }
  async send(mail: Mail): Promise<void> {
    appendFileSync(this.path, JSON.stringify(mail) + '\n');
  }
}

/** Production: any SMTP provider (Resend, Postmark, an EU provider, …). */
export class SmtpMailer implements Mailer {
  private readonly transport: Transporter;
  private readonly from: string;
  constructor(url: string, from: string) {
    this.transport = nodemailer.createTransport(url);
    this.from = from;
  }
  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...mail });
  }
}

/** In-memory mailer for unit tests. */
export class MemoryMailer implements Mailer {
  readonly sent: Mail[] = [];
  async send(mail: Mail): Promise<void> {
    this.sent.push(mail);
  }
}

export function createMailer(env: Env): Mailer {
  switch (env.MAILER) {
    case 'smtp':
      return new SmtpMailer(env.SMTP_URL ?? '', env.MAIL_FROM);
    case 'file':
      return new FileMailer(env.MAIL_FILE);
    case 'console':
      return new ConsoleMailer();
  }
}

export function magicLinkMail(to: string, url: string): Mail {
  return {
    to,
    subject: 'Your Alphameros sign-in link',
    text: [
      'Open this link to sign in to Alphameros:',
      '',
      url,
      '',
      'The link works once and expires in 15 minutes.',
      'If you did not ask for it, you can ignore this email.',
    ].join('\n'),
  };
}
