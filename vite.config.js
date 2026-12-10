import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In local dev, serve the Vercel functions in /api (e.g. /api/razorpay/create-order)
// from the Vite server, so checkout works on localhost exactly like on Vercel.
function vercelApi() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0]
        if (!path.startsWith('/api/') || path.includes('/_') || path.includes('..')) return next()
        try {
          const mod = await server.ssrLoadModule(`${path}.js`)
          const handler = mod[req.method]
          if (!handler) { res.statusCode = 405; return res.end() }
          const chunks = []
          for await (const c of req) chunks.push(c)
          const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)
          const out = await handler(new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body }))
          res.statusCode = out.status
          out.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await out.arrayBuffer()))
        } catch (ex) {
          if (/Failed to load url|does not exist/i.test(ex.message)) return next()
          console.error('[api]', ex)
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: 'Server error' }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Make server-only secrets from .env (no VITE_ prefix) visible to the local /api functions.
  // They are NOT exposed to the browser bundle: only VITE_ variables are.
  const env = loadEnv(mode, process.cwd(), '')
  for (const [k, v] of Object.entries(env)) if (!(k in process.env)) process.env[k] = v
  return { plugins: [react(), vercelApi()] }
})
