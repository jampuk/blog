# syntax=docker/dockerfile:1

# ============================================================================
# Stage 1: Builder - Astro static site generation
# ----------------------------------------------------------------------------
# Produces the fully static site (plus the Pagefind index) in /app/dist.
#
# Astro inlines PUBLIC_* variables into the generated HTML at BUILD time, so
# they are supplied as build arguments (see docker-compose.yml). The values
# are baked into the static output and are not needed at runtime.
# ============================================================================
FROM node:24-bookworm-slim AS builder

WORKDIR /app

# Node 24 is pinned rather than parameterised: Astro 7 requires Node >= 22.22
# and sharp 0.35 ships Node-API prebuilds for Node 24. Debian glibc mirrors
# the Cloudflare Pages build environment, so sharp resolves the same
# linux-x64-glibc prebuilt binaries as CI and the optimized image output
# matches production.

ARG PUBLIC_SITE_URL=http://localhost:8088
ARG PUBLIC_WEBSITE_URL=https://www.jampuk.com

ENV PUBLIC_SITE_URL=${PUBLIC_SITE_URL} \
    PUBLIC_WEBSITE_URL=${PUBLIC_WEBSITE_URL}

# Dependency layer first - reinstalled only when package.json/lockfile change.
# Committed package-lock.json + `npm ci` = reproducible, exact-version install.
# `--ignore-scripts` blocks malicious package lifecycle scripts (supply-chain hardening).
# The command matches the Cloudflare Pages build command verbatim; .npmrc
# already covers audit level and fund output.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts

# Configuration and sources (wrangler.jsonc feeds the deploy dry-run below)
COPY astro.config.mjs tsconfig.json wrangler.jsonc ./
COPY public/ ./public/
COPY scripts/ ./scripts/
COPY src/ ./src/

# `npm run build` generates WhatsApp-safe OG images, runs `astro build`, and
# then builds the Pagefind index - the build half of the Cloudflare Pages build
# command.
RUN npm run build

# Mirror the Cloudflare deploy command in validation-only mode: parse
# wrangler.jsonc and build the dist/ asset manifest without uploading or
# needing credentials. A failure here means the deploy would fail in CI too.
RUN WRANGLER_SEND_METRICS=false npx wrangler deploy --dry-run

# ============================================================================
# Stage 2: Runtime - Node serving the static output
# ----------------------------------------------------------------------------
# Production dependencies only (no dev tooling, no build stage leftovers).
# The Astro preview server exposes the built site on port 8088 inside the
# container. There is no dev server and no HMR - the site is fully compiled
# and immutable for the lifetime of the image.
# ============================================================================
FROM node:24-alpine AS runtime

WORKDIR /app

# Node 24 is pinned for the same reasons as the builder stage: Astro 7 needs
# Node >= 22.22 and the preview server is a Node runtime.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8088

# Runtime dependencies (astro + integrations + markdown pipeline) required by
# the preview server to load astro.config.mjs and serve the dist/ folder.
# `npm ci` uses the committed lockfile; `--ignore-scripts` blocks lifecycle scripts.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts \
    && npm cache clean --force

# The preview server resolves astro.config.mjs (which imports the Tailwind v4
# Vite plugin) and tsconfig.json (path aliases) at startup, so ship them
# alongside dist/.
COPY astro.config.mjs tsconfig.json ./
COPY src/lib/ ./src/lib/
COPY src/pages/ ./src/pages/
COPY --from=builder /app/dist ./dist

EXPOSE 8088

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:8088/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "8088"]
