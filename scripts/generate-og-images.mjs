/**
 * Generates WhatsApp-safe Open Graph images for the static build.
 *
 * WhatsApp/Meta link previews silently drop OG images above ~300-600 KB, and
 * some preview decoders reject progressive JPEGs. Article cover images in
 * public/images/uploads/ are full-resolution PNGs (up to ~1 MB), so we emit a
 * separate 1200x630 baseline JPEG (< 300 KB, no EXIF) per note into
 * public/images/og/ and point og:image / twitter:image at those instead.
 *
 * Also normalizes the default public/images/og-image.jpg to baseline JPEG.
 * Run from `npm run build` before `astro build` copies `public/` into `dist/`.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const CONTENT_DIR = join(ROOT, 'src/content/blog');
const PUBLIC_DIR = join(ROOT, 'public');
const OG_DIR = join(PUBLIC_DIR, 'images/og');
const DEFAULT_OG = join(PUBLIC_DIR, 'images/og-image.jpg');

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 280 * 1024; // headroom below WhatsApp's ~300 KB safe limit

/** Encode a baseline (non-progressive) JPEG under MAX_BYTES with no metadata. */
async function encodeSafeJpeg(input) {
  for (const quality of [85, 80, 75, 70, 65, 60, 55, 50]) {
    const buffer = await sharp(input)
      .rotate() // applies EXIF orientation, then sharp strips all metadata
      .resize(WIDTH, HEIGHT, { fit: 'cover' })
      .jpeg({ quality, progressive: false, mozjpeg: true, chromaSubsampling: '4:2:0' })
      .toBuffer();
    if (buffer.length <= MAX_BYTES) return buffer;
  }
  throw new Error(`Could not encode ${input} under ${MAX_BYTES} bytes`);
}

function frontmatterCover(raw) {
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return fm?.[1].match(/^cover:\s*["']?([^"'\r\n#]+?)["']?\s*$/m)?.[1]?.trim();
}

async function main() {
  // Default OG image used by all non-article pages and coverless notes.
  // Skip re-encoding when it is already a baseline, metadata-free, small JPEG so
  // repeated builds never degrade it generation after generation.
  if (existsSync(DEFAULT_OG)) {
    const meta = await sharp(DEFAULT_OG).metadata();
    const alreadySafe =
      meta.format === 'jpeg' &&
      meta.isProgressive === false &&
      !meta.exif &&
      meta.width === WIDTH &&
      meta.height === HEIGHT &&
      statSync(DEFAULT_OG).size <= MAX_BYTES;
    if (!alreadySafe) {
      const buffer = await encodeSafeJpeg(DEFAULT_OG);
      writeFileSync(DEFAULT_OG, buffer);
      console.log(`og: default ${DEFAULT_OG} -> ${(buffer.length / 1024).toFixed(1)} KB`);
    }
  }

  // Start from a clean generated directory so deleted/renamed notes do not
  // leave orphaned OG images in the deployed build.
  mkdirSync(OG_DIR, { recursive: true });
  for (const file of readdirSync(OG_DIR)) {
    if (file.endsWith('.jpg')) unlinkSync(join(OG_DIR, file));
  }

  let count = 0;
  for (const file of readdirSync(CONTENT_DIR)) {
    if (!file.endsWith('.md')) continue;
    const raw = readFileSync(join(CONTENT_DIR, file), 'utf8');
    if (/^draft:\s*true\s*$/m.test(raw)) continue;

    const cover = frontmatterCover(raw);
    if (!cover) continue;

    const coverFile = join(PUBLIC_DIR, cover.replace(/^\/+/, ''));
    if (!existsSync(coverFile)) {
      console.warn(`og: skipping ${file}, cover not found in public/: ${cover}`);
      continue;
    }

    const postId = file.replace(/\.md$/, '');
    const outFile = join(OG_DIR, `${postId}.jpg`);
    const buffer = await encodeSafeJpeg(coverFile);
    writeFileSync(outFile, buffer);
    count += 1;
    console.log(`og: ${postId}.jpg <- ${cover} (${(buffer.length / 1024).toFixed(1)} KB)`);
  }

  console.log(`og: generated ${count} article OG image(s)`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
