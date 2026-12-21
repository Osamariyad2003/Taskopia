import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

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
  plugins: [react(), localApiPlugin()],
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
