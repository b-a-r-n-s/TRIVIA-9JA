import type { Plugin } from 'vite'
import { handleApiRequest } from './router.js'

/**
 * Vite dev/preview middleware so `/api/*` runs locally with the exact same router as Vercel.
 */
export function apiDevPlugin(): Plugin {
  return {
    name: 'trivia9ja-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next()
        try {
          await handleApiRequest(req, res)
        } catch (err) {
          console.error('[api-dev]', err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }))
          }
        }
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next()
        try {
          await handleApiRequest(req, res)
        } catch (err) {
          console.error('[api-preview]', err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }))
          }
        }
      })
    },
  }
}
