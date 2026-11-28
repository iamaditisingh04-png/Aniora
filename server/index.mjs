import './env.mjs'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './api.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(here, '..', 'dist')
const port = Number(process.env.PORT) || 4321
// Bind to loopback by default. Hosts that terminate TLS in front of the app
// (Render, Fly, Railway, a VPS reverse proxy) set HOST=0.0.0.0.
const host = process.env.HOST || '127.0.0.1'

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
}

const server = http.createServer((req, res) => {
  if (
    (req.url || '').startsWith('/api/') ||
    (req.url || '').startsWith('/media/') ||
    (req.url || '').startsWith('/sitemap.xml') ||
    (req.url || '').startsWith('/robots.txt')
  ) {
    handleApi(req, res)
    return
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  let filePath = path.join(dist, decodeURIComponent(url.pathname))
  if (!filePath.startsWith(dist)) {
    res.writeHead(403).end('Forbidden')
    return
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(dist, 'index.html')
  }

  try {
    const ext = path.extname(filePath)
    const body = fs.readFileSync(filePath)
    const immutable = url.pathname.startsWith('/assets/')
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      ...SECURITY_HEADERS,
      'Cache-Control': immutable
        ? 'public, max-age=31536000, immutable'
        : ext === '.html'
          ? 'no-cache'
          : 'public, max-age=3600',
    })
    res.end(body)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Build the app with `npm run build` first.')
  }
})

server.listen(port, host, () => {
  console.log(`[aniora] production server on http://${host}:${port}`)
})
