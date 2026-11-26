/** Build-time access to /content for Astro pages (validated once). */
import { resolve } from 'node:path';
import { checkIntegrity } from './integrity.ts';
import { readContent, type Content } from './load.ts';

let cached: Content | null = null;

export function siteContent(): Content {
  if (cached) return cached;
  const { content, problems } = readContent(resolve(process.cwd(), 'content'));
  problems.push(...checkIntegrity(content));
  if (problems.length) throw new Error(`Invalid content:\n- ${problems.join('\n- ')}`);
  cached = content;
  return content;
}
