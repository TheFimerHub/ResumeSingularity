import { Agent } from 'node:https'
import { networkInterfaces } from 'node:os'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const apiOrigin = 'https://singularity-resume.ru'

const normalizeBase = (value) => {
  if (!value || value === '/') return '/'
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`
}

const createApiAgent = (mode) => {
  const { API_LOCAL_INTERFACE } = loadEnv(mode, process.cwd(), 'API_LOCAL_INTERFACE')
  const localAddress = networkInterfaces()[API_LOCAL_INTERFACE]?.find(
    ({ family, internal }) => family === 'IPv4' && !internal
  )?.address

  if (localAddress) {
    return new Agent({ family: 4, localAddress })
  }
}

export default defineConfig(({ mode }) => {
  const { API_PROXY_PREFIX = '' } = loadEnv(mode, process.cwd(), 'API_PROXY_PREFIX')
  return ({
  base: normalizeBase(process.env.VITE_BASE_PATH),
  plugins: [react()],
  server: {
    proxy: {
      '/api/v1': {
        target: apiOrigin,
        rewrite: (path) => `${API_PROXY_PREFIX}${path}`,
        agent: createApiAgent(mode),
        changeOrigin: true,
        secure: true,
        cookieDomainRewrite: {
          '*': 'localhost'
        },
        cookiePathRewrite: API_PROXY_PREFIX ? { [`${API_PROXY_PREFIX}/`]: '/', [API_PROXY_PREFIX]: '/' } : undefined,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            if (req.headers.origin === `http://${req.headers.host}`) {
              proxyReq.setHeader('Origin', apiOrigin);
            }
            if (req.headers.cookie) {
              proxyReq.setHeader('Cookie', req.headers.cookie);
            }
            console.log(`[PROXY] ${req.method} ${req.url} -> ${proxyReq.path}`);
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            proxyRes.headers['access-control-allow-origin'] = '*';
            proxyRes.headers['access-control-allow-credentials'] = 'true';
            console.log(`[PROXY] Response: ${proxyRes.statusCode} for ${req.url}`);
          });
        },
      }
    }
  }
  })
})
