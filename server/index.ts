import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp } from './app.ts'

const dist = resolve('dist')
const app = await createApp({
  dataDir: resolve(process.env.NOTES_DATA_DIR ?? 'data'),
  staticDir: existsSync(dist) ? dist : undefined,
})
await app.listen({ host: '127.0.0.1', port: Number(process.env.NOTES_PORT ?? 4173) })
console.log(`笔记服务已启动 ${app.listeningOrigin}`)
