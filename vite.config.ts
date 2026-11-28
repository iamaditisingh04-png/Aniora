import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { handleApi } from './server/api.mjs'

/**
 * The Admin Studio and media routes live in `server/`. During development the
 * same request handler is mounted on Vite's own server, so API calls are
 * same-origin, cookie sessions work, and no second process is required.
 */
function adminApi() {
  return {
    name: 'aniora-admin-api',
    configureServer(server: {
      middlewares: {
        use: (fn: (req: unknown, res: unknown, next: () => void) => void) => void
      }
    }) {
      server.middlewares.use((req, res, next) => {
        const url = (req as { url?: string }).url || ''
        if (
          url.startsWith('/api/') ||
          url.startsWith('/media/') ||
          url.startsWith('/sitemap.xml') ||
          url.startsWith('/robots.txt')
        ) {
          void handleApi(req, res)
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), adminApi()],
  server: {
    host: '127.0.0.1',
    port: 4317,
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        // Keep the framework and animation runtimes in long-lived chunks so
        // the heavy 3D / player code only downloads when a route needs it.
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
        },
      },
    },
  },
})
