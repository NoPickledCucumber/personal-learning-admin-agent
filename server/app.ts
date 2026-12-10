import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import { borders, colors, statuses } from '../shared/note-options.js'
import { sampleNotes } from './seed.ts'

interface NoteInput {
  title: string
  author: string
  status: 'progress' | 'done' | 'custom'
  customStatus: string
  color: string
  border: string
  content: { type: string; content?: unknown[] }
}

type Note = NoteInput & { id: string; updatedAt: string }

const inputSchema = {
  type: 'object',
  required: ['title', 'author', 'status', 'customStatus', 'color', 'border', 'content'],
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 120, pattern: '\\S' },
    author: { type: 'string', maxLength: 80 },
    status: { type: 'string', enum: statuses.map(({ id }) => id) },
    customStatus: { type: 'string', maxLength: 30 },
    color: { type: 'string', enum: colors.map(({ id }) => id) },
    border: { type: 'string', enum: borders.map(({ id }) => id) },
    content: {
      type: 'object',
      required: ['type'],
      properties: { type: { const: 'doc' }, content: { type: 'array' } },
    },
  },
}

/** Flush the replacement beside the original so an interrupted write leaves the old file readable. */
async function writeNotes(dataDir: string, notes: Note[]) {
  await mkdir(dataDir, { recursive: true })
  const temporary = join(dataDir, `notes-${randomUUID()}.tmp`)
  try {
    const file = await open(temporary, 'wx')
    try {
      await file.writeFile(JSON.stringify(notes, null, 2) + '\n')
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(temporary, join(dataDir, 'notes.json'))
  } finally {
    await rm(temporary, { force: true }).catch(() => {})
  }
}

/** Start an isolated local notes API, optionally serving the built frontend. */
export async function createApp({ dataDir, seed = sampleNotes as Note[], staticDir }: {
  dataDir: string; seed?: Note[]; staticDir?: string
}) {
  const app = Fastify({ bodyLimit: 2 * 1024 * 1024 })
  let notes: Note[]
  try {
    notes = JSON.parse(await readFile(join(dataDir, 'notes.json'), 'utf8'))
    if (!Array.isArray(notes)) throw new Error('notes.json 应为笔记数组')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    notes = seed
  }
  let pending: Promise<unknown> = Promise.resolve()

  /** Serialize mutations and publish the new state only when the disk write succeeds. */
  function commit(change: (current: Note[]) => Note[] | undefined) {
    const operation = pending.then(async () => {
      const updated = change(notes)
      if (!updated) return false
      await writeNotes(dataDir, updated)
      notes = updated
      return true
    })
    pending = operation.catch(() => {})
    return operation
  }

  app.addHook('onRequest', async (request, reply) => {
    if (!['localhost', '127.0.0.1'].includes(request.hostname)) {
      return reply.code(403).send({ message: '本机服务仅接受回环地址请求。' })
    }
    reply.header('Cache-Control', 'no-store')
  })
  app.setErrorHandler((error, request, reply) => {
    const code = error.statusCode ?? 503
    if (code >= 500) console.error(`[笔记服务] ${request.method} ${request.url}`, error.message)
    reply.code(code).send({ message: code >= 500 ? '本机文件操作失败，请检查磁盘空间和数据目录权限。' : '请求格式有误，请检查笔记内容和字段长度。' })
  })
  app.get('/api/notes', async () => notes)
  app.post<{ Body: NoteInput }>('/api/notes', { schema: { body: inputSchema } }, async (request, reply) => {
    const note = makeNote(randomUUID(), request.body)
    await commit((current) => [note, ...current])
    return reply.code(201).send(note)
  })
  app.put<{ Params: { id: string }; Body: NoteInput }>('/api/notes/:id', { schema: { body: inputSchema } }, async (request, reply) => {
    const { id } = request.params
    const note = makeNote(id, request.body)
    const found = await commit((current) => current.some((item) => item.id === id)
      ? [note, ...current.filter((item) => item.id !== id)]
      : undefined)
    return found ? note : reply.code(404).send({ message: '找不到这条笔记。' })
  })
  app.delete<{ Params: { id: string } }>('/api/notes/:id', async (request, reply) => {
    const found = await commit((current) => {
      const updated = current.filter((item) => item.id !== request.params.id)
      return updated.length < current.length ? updated : undefined
    })
    return found ? reply.code(204).send() : reply.code(404).send({ message: '找不到这条笔记。' })
  })

  if (staticDir) await app.register(fastifyStatic, { root: staticDir })
  return app
}

/** Normalize editable metadata and assign server-owned fields. */
function makeNote(id: string, input: NoteInput): Note {
  const { title, author, status, customStatus, color, border, content } = input
  return {
    id, title: title.trim(), author: author.trim(), status,
    customStatus: status === 'custom' ? customStatus.trim() : '',
    color, border, content, updatedAt: new Date().toISOString(),
  }
}
