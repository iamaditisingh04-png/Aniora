# ANIORA

A cinematic anime universe: discovery, tracking, MoodMatch recommendations, profiles,
and an Admin Studio with a rights-gated streaming pipeline.

Built with React 18 + Vite + Framer Motion on the front end, and a dependency-free
Node server (Node's built-in `http` and `node:sqlite`) for accounts, catalogue
persistence, media and admin APIs.

## Quick start

```bash
npm install
npm run dev          # http://127.0.0.1:4317 (Vite + API middleware)
```

The admin account is created on first boot. Credentials are printed once to
`server/data/admin-initial-password.txt`, or you can set
`ANIORA_ADMIN_EMAIL` / `ANIORA_ADMIN_PASSWORD` in `.env`.

Account creation needs no email provider: register with any address and use it
immediately. Password reset tokens are issued by the API; wiring an email
provider (`RESEND_API_KEY` or `SMTP_URL`) is optional.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server with the API mounted as middleware |
| `npm run build` | Type-check and build `dist/` |
| `npm start` | Production Node server (API + static build) |
| `npm run typecheck` | `tsc --noEmit` |

## Architecture

```
src/                  React app
  components/         layout, sections, UI, immersive 3D, watch player
  pages/              Home, Discover, AnimeDetail, Library, Stats, Profile,
                      Settings, MoodMatch, Watch, Auth, NotFound
  admin/              Admin Studio (overview, catalogue editor, media, audit)
  lib/                query cache, library, progress, preferences, auth, SEO
server/
  api.mjs             single request router (users, /api/me, admin, media, SEO)
  db.mjs              SQLite schema + migrations (users, sessions, library, prefs)
  store.mjs           catalogue JSON store, audit log, playback telemetry
  auth.mjs            admin credential + sessions
  media.mjs           storage providers, upload validation, playback sources
  data/               runtime data (git-ignored in real deployments)
```

**Accounts** live in SQLite (`server/data/aniora.db`). Passwords use scrypt.
Sessions are HttpOnly cookies hashed at rest, with sliding expiry and per-IP
rate limits. The client never decides roles: every admin route re-checks the
session server-side and user data is scoped by the session's user id.

**Content** lives in `server/data/content.json`, written atomically. Uploaded
files live under `server/data/media/`.

**Guests** keep their library in `localStorage`. On sign-in the local shelf and
the server shelf are merged entry-by-entry (newest progress wins) and synced;
nothing is deleted.

Streaming is rights-gated: playback is refused unless the title's licence status
is `cleared`, `owned` or `demo` *and* the episode has an available source. The
bundled demo title plays a public Mux HLS test pattern; it is labelled as a
technical demo, not anime.

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md). The app needs a Node host with a
persistent disk (Render, Railway, Fly.io, a VPS). Vercel's serverless functions
cannot host `node:sqlite`, writable media and long-lived upload streams, so a
Vercel deploy is not supported without replacing the data layer.

## Environment

Copy `.env.example` to `.env`. Never commit real credentials.
