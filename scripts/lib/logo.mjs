/** Self-host project logos so the page never loads third-party images. */

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { request } from './http.mjs';

const MAX_BYTES = 512 * 1024;
const EXTENSIONS = {
  'image/svg+xml': 'svg',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

/**
 * Logos are served from our own origin. Inside <img> an SVG cannot run script,
 * but opened directly it can — so anything able to execute is rejected. (pure)
 */
export function isSafeSvg(source) {
  return !/<\s*(script|foreignObject|iframe|embed|object)\b|\son[a-z]+\s*=|javascript:/i.test(
    source,
  );
}

/** "Owner/My.Repo" → "owner--my.repo": unique per repo, safe as a file name. (pure) */
export function logoSlug(owner, name) {
  return `${owner}--${name}`.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
}

async function download(url) {
  if (new URL(url).protocol !== 'https:') throw new Error('not https');
  const res = await request(url);
  const ext = EXTENSIONS[res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()];
  if (!ext) throw new Error('not an image');
  if (Number(res.headers.get('content-length')) > MAX_BYTES) throw new Error('too large');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error('too large');
  if (ext === 'svg' && !isSafeSvg(bytes.toString('utf8'))) throw new Error('unsafe SVG');
  return { ext, bytes };
}

/** Store the first usable source as public/logos/<slug>.<ext>; null if none works. */
export async function saveLogo(dir, slug, sources) {
  for (const source of sources.filter(Boolean)) {
    try {
      const { ext, bytes } = await download(source);
      await writeFile(join(dir, `${slug}.${ext}`), bytes);
      return `logos/${slug}.${ext}`;
    } catch (err) {
      console.warn(`  ⚠ logo ${source}: ${err.message}`);
    }
  }
  return null;
}
