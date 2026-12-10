import { resolve } from 'node:path'
import { createServer } from 'vite'
import { createApp } from './app.ts'

const app = await createApp({ dataDir: resolve(process.env.NOTES_DATA_DIR ?? 'data') })
const api = await app.listen({ host: '127.0.0.1', port: 0 })
const vite = await createServer({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: api, changeOrigin: true } },
  },
})
try {
  await vite.listen()
  vite.printUrls()
} catch (error) {
  await vite.close()
  await app.close()
  throw error
}
