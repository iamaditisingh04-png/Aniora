# Deploying ANIORA

ANIORA ships as one Node process that serves the built SPA and the API from the
same origin. Cookies are `HttpOnly` and same-origin, so nothing needs CORS.

## Requirements

- **Node.js 22.5+** (uses the built-in `node:sqlite`).
- **A persistent disk** for `server/data/` — SQLite database, catalogue JSON,
  uploaded media and logs. Serverless file systems are not supported.
- **HTTPS** in front of the app (host proxy or reverse proxy).
- No database server, no external queue, no paid service required.

Supported: Render, Railway, Fly.io with a volume, a VPS behind Caddy/Nginx.
**Not supported on Vercel** without replacing `node:sqlite`, local uploads and
long-lived request streaming with hosted equivalents.

## 1. Build

```bash
npm ci
npm run build          # tsc --noEmit && vite build  → dist/
```

The build must pass before deploying. `dist/` plus `server/` and `node_modules`
(production install) are what the server needs.

## 2. Configure

Copy `.env.example` to `.env` (or set the same names in the host dashboard):

```
NODE_ENV=production
PORT=4321
HOST=0.0.0.0
SITE_URL=https://your-domain.com        # used for canonical sitemap URLs
ANIORA_ADMIN_EMAIL=you@your-domain.com
ANIORA_ADMIN_PASSWORD=<strong password>  # set once, then keep it secret
GOOGLE_CLIENT_ID=                        # optional OAuth
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://your-domain.com/api/auth/google/callback
VITE_SENTRY_DSN=                         # optional; baked in at build time
```

Notes

- Set `ANIORA_ADMIN_PASSWORD` before the first production boot. The admin
  credential file is written only when no password is supplied.
- `VITE_*` values are readable by the browser by design — never put a secret
  behind that prefix.
- Upload storage stays local by default. Configure `R2_*`, `CLOUDFLARE_STREAM_*`
  or `SUPABASE_*` to switch providers; the selector picks the first configured
  provider and reports honestly when none is set.

## 3. Start

```bash
npm start        # node server/index.mjs
```

Health check: `GET /api/health` → `{ "ok": true, ... }`.

Mount a volume at `server/data` (or set the working directory so that path
resolves onto the volume). Back it up: the SQLite DB is the source of truth for
accounts, library and progress; `content.json` is the catalogue.

## 4. Host recipes

**Render** — New Web Service → build `npm ci && npm run build`, start `npm start`,
health check `/api/health`, add a Disk mounted at `/opt/render/project/src/server/data`,
set env vars, Node 22.

**Railway** — Deploy from GitHub, add a Volume at `/app/server/data`, start
command `npm start`, set env vars.

**Fly.io** — `fly launch`, attach a volume mounted at `/app/server/data`, set
secrets with `fly secrets set`.

**VPS / Docker** — Run `npm ci --omit=dev && npm run build`, then run
`node server/index.mjs` under systemd, with Nginx/Caddy terminating TLS and
proxying to `127.0.0.1:4321`. Keep `HOST=127.0.0.1` in that case.

## 5. GitHub integration

Push the repository and connect it to the host. Keep `.env` and
`server/data/` out of version control (the checked-in `.gitignore` already
covers `.env`, `*.db`, `server/data/media` and logs). Add the environment
variables in the host dashboard, not in the repository.

## 6. Post-deploy checks

1. `/api/health` returns ok and the storage provider you expect.
2. Home, Discover, an anime detail page and MoodMatch render without console errors.
3. Register → reload → still signed in; library and progress survive.
4. A normal user gets 403/401 from `/api/admin/*`.
5. Admin sign-in works at `/admin`; creating a title, season and episode persists.
6. Uploads work (poster, video, subtitles) and invalid files are rejected.
7. An unlicensed title refuses playback; the demo title plays its HLS test stream.
8. `/sitemap.xml` and `/robots.txt` are served with absolute URLs; `/admin` is `noindex`.
9. `http://` redirects to `https://` and cookies are `Secure`.

## 7. Known hosting limits

- No transcoding is bundled. Without Cloudflare Stream (or a custom worker),
  uploads are stored and served as-is; HLS is only produced by a provider.
- Password-reset email requires `RESEND_API_KEY` or `SMTP_URL`; without it the
  API still issues tokens but nothing is delivered.
- Google sign-in additionally requires the redirect URI to be whitelisted in
  Google Cloud Console.
- Local-disk uploads are capped by the server's body limits and by disk size.
