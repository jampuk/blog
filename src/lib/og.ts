import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SITE } from '@data/site';
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '@lib/seo';

/**
 * Build-time OG image selection for a note.
 *
 * `scripts/generate-og-images.mjs` emits a WhatsApp-safe 1200x630 baseline
 * JPEG under `/images/og/<postId>.jpg` for every note with a frontmatter
 * cover. When that file exists, use it; otherwise fall back to the original
 * cover or the site default (e.g. during `astro dev` before the generator
 * has run, or when a CMS-added cover is not yet in the local checkout).
 */
export function postOgImage(
  postId: string,
  cover?: string,
): { path: string; width?: number; height?: number } {
  const generated = `/images/og/${postId}.jpg`;
  if (existsSync(join(process.cwd(), 'public', generated.replace(/^\/+/, '')))) {
    return { path: generated, width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT };
  }
  return { path: cover ?? SITE.ogImage };
}
