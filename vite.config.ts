import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function localApiPlugin(): Plugin {
  return {
    name: 'taskopia-local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || ''
        if (!rawUrl.startsWith('/api/')) return next()

        const parsedUrl = new URL(rawUrl, 'http://localhost')
        const routeName = parsedUrl.pathname.replace(/^\/api\//, '').replace(/\/+$/, '')
        if (!routeName || routeName.includes('/') || routeName.includes('..')) {
          return next()
        }

        const handlerPath = path.resolve(process.cwd(), 'api', `${routeName}.js`)
        if (!fs.existsSync(handlerPath)) {
          return next()
        }

        const query: Record<string, string> = {}
        parsedUrl.searchParams.forEach((val, key) => {
          query[key] = val
        })

        let body: unknown = undefined
        if (req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
          const chunks: Buffer[] = []
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
          }
          const rawBody = Buffer.concat(chunks).toString('utf8')
          if (rawBody) {
            try {
              body = JSON.parse(rawBody)
            } catch {
              body = rawBody
            }
          }
        }

        const vercelReq = Object.assign(req, { query, body })

        const vercelRes = Object.assign(res, {
          status(code: number) {
            res.statusCode = code
            return vercelRes
          },
          json(payload: unknown) {
            if (!res.getHeader('Content-Type')) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
            }
            res.end(JSON.stringify(payload))
            return vercelRes
          },
          send(body: unknown) {
            if (typeof body === 'string' || Buffer.isBuffer(body)) {
              res.end(body)
            } else {
              if (!res.getHeader('Content-Type')) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
              }
              res.end(JSON.stringify(body))
            }
            return vercelRes
          },
          redirect(statusOrUrl: number | string, maybeUrl?: string) {
            const status = typeof statusOrUrl === 'number' ? statusOrUrl : 302
            const target = typeof statusOrUrl === 'string' ? statusOrUrl : (maybeUrl || '/')
            res.statusCode = status
            res.setHeader('Location', target)
            res.end()
            return vercelRes
          },
        })

        try {
          const modUrl = `${pathToFileURL(handlerPath).href}?t=${Date.now()}`
          const mod = await import(modUrl)
          if (typeof mod.default !== 'function') {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: `API handler ${routeName} has no default export` }))
            return
          }
          await mod.default(vercelReq, vercelRes)
        } catch (err) {
          if (!res.writableEnded) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : String(err),
              }),
            )
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    localApiPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'Taskopia - Build Your Living City',
        short_name: 'Taskopia',
        description: 'Finish tasks. Grow a living 3D city.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#009e5c',
        background_color: '#f7f5f0',
        categories: ['productivity', 'lifestyle'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // three.js chunk is large; allow it to be precached for offline use
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Never serve the SPA shell for API / OAuth routes
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three'
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) return 'react-vendor'
        },
      },
    },
  },
})
