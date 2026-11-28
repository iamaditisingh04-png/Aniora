import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Small dependency-free .env loader for `npm start` and the owner CLI. */
const here = path.dirname(fileURLToPath(import.meta.url))
const envFile = path.join(here, '..', '.env')

if (!process.env.ANIORA_ENV_LOADED) {
  process.env.ANIORA_ENV_LOADED = '1'
  try {
    const raw = fs.readFileSync(envFile, 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed)
      if (!match) continue
      const [, key, rawValue] = match
      if (process.env[key] !== undefined) continue
      let value = rawValue
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      } else {
        value = value.replace(/\s+#.*$/, '').trim()
      }
      process.env[key] = value
    }
  } catch {
    /* .env is optional */
  }
}