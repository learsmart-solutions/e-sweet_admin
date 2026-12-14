import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// In `npm run dev`, /api goes to the staging API. Deployed, the app's
// Worker forwards /api to the API Worker (worker/index.js). Point
// ESWEET_API at another API, e.g. a local `npm run dev` of e-sweet-backend
// on http://localhost:8787, in .env.local.
const STAGING_API = 'https://e-sweet-api-staging.learnsmartng.workers.dev'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const api = env.ESWEET_API || STAGING_API
  // An Origin header is scheme, host and port only, never a path.
  const apiOrigin = new URL(api).origin

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: api,
          changeOrigin: true,
          configure: (proxy) => {
            // The API refuses writes whose Origin isn't its own (CSRF
            // check). Through this proxy the browser's Origin is
            // localhost, so it's swapped for the API's. Only in dev.
            proxy.on('proxyReq', (request) => {
              if (request.getHeader('origin')) request.setHeader('origin', apiOrigin)
            })
          },
        },
      },
    },
  }
})
