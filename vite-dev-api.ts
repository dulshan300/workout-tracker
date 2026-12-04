import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'

/**
 * Serves `api/**\/*.ts` during `vite dev` the way Vercel does in production:
 * `/api/auth/login` → `api/auth/login.ts`, calling its exported `GET`/`POST`/... with a Web `Request`.
 */
export function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/')) return next()

        const file = resolve(server.config.root, `.${url.pathname.replace(/\/$/, '')}.ts`)
        if (url.pathname.includes('/_') || !existsSync(file)) {
          res.statusCode = 404
          return res.end('Not found')
        }

        try {
          const mod = await server.ssrLoadModule(file)
          const handler = mod[req.method ?? 'GET']
          if (typeof handler !== 'function') {
            res.statusCode = 405
            return res.end('Method not allowed')
          }
          const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : new Uint8Array(await readBody(req))
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v)
            else if (Array.isArray(v)) v.forEach((x) => headers.append(k, x))
          }
          const host = req.headers.host ?? 'localhost'
          const response: Response = await handler(
            new Request(`http://${host}${req.url}`, { method: req.method, headers, body }),
          )
          res.statusCode = response.status
          response.headers.forEach((v, k) => {
            if (k !== 'set-cookie') res.setHeader(k, v)
          })
          const cookies = response.headers.getSetCookie()
          if (cookies.length) res.setHeader('set-cookie', cookies)
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (err) {
          server.config.logger.error(String((err as Error)?.stack ?? err))
          res.statusCode = 500
          res.end('Internal error')
        }
      })
    },
  }
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((ok, fail) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => ok(Buffer.concat(chunks)))
    req.on('error', fail)
  })
}
