import assert from 'node:assert/strict'
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApp } from './app.ts'
import { TitleIndex } from '../shared/title-index.js'

test('笔记写入、服务重启、写入失败和删除', async (context) => {
  const root = await mkdtemp(join(tmpdir(), 'notebook-'))
  const dataDir = join(root, 'data')
  const backupDir = join(root, 'saved')
  context.after(() => rm(root, { recursive: true, force: true }))
  const input = {
    title: '数据库 & 事务', author: '林', status: 'custom', customStatus: '待复习',
    color: 'sage', border: 'dashed',
    content: { type: 'doc', content: [{
      type: 'paragraph', content: [{ type: 'text', text: '保存测试', marks: [
        { type: 'bold' }, { type: 'italic' },
        { type: 'textStyle', attrs: { color: '#865132', fontSize: '22px' } },
      ] }],
    }] },
  }
  const first = await createApp({ dataDir, seed: [] })
  const created = await first.inject({ method: 'POST', url: '/api/notes', payload: input })
  assert.equal(created.statusCode, 201)
  const original = created.json()
  await first.close()

  const app = await createApp({ dataDir, seed: [] })
  context.after(() => app.close())
  const url = '/api/notes/' + original.id
  const list = await app.inject('/api/notes')
  assert.deepEqual(list.json(), [original])
  assert.deepEqual(original.content, input.content)

  await rename(dataDir, backupDir)
  await writeFile(dataDir, '模拟数据目录不可写')
  const failed = await app.inject({ method: 'PUT', url, payload: { ...input, title: '新标题' } })
  assert.equal(failed.statusCode, 503)
  assert.deepEqual((await app.inject('/api/notes')).json(), [original])
  assert.deepEqual(JSON.parse(await readFile(join(backupDir, 'notes.json'), 'utf8')), [original])

  await rm(dataDir)
  await rename(backupDir, dataDir)
  const updated = await app.inject({ method: 'PUT', url, payload: { ...input, title: '新标题' } })
  assert.equal(updated.statusCode, 200)
  assert.equal(updated.json().title, '新标题')
  assert.equal((await app.inject({ method: 'DELETE', url })).statusCode, 204)
  assert.deepEqual((await app.inject('/api/notes')).json(), [])
})

test('标题索引支持中英文、同名笔记、子串和哈希候选校验', () => {
  const notes = [
    { id: '1', title: 'React 学习笔记' },
    { id: '2', title: 'ＲＥＡＣＴ 学习笔记' },
    { id: '3', title: 'abcXbcd' },
    { id: '4', title: '📘 读书笔记' },
  ]
  const index = new TitleIndex(notes)
  assert.deepEqual([...index.search('react 学习')], ['1', '2'])
  assert.deepEqual([...index.search('笔')], ['1', '2', '4'])
  assert.deepEqual([...index.search('ＲＥＡ')], ['1', '2'])
  assert.deepEqual([...index.search('abcd')], [])
  assert.deepEqual([...index.search('📘')], ['4'])
  assert.deepEqual([...index.search('')], ['1', '2', '3', '4'])
})
