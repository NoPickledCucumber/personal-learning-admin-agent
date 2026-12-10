import React, { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, FileText, Plus, Search, X } from 'lucide-react'
import { colors, emptyNote } from '../shared/note-options.js'
import { TitleIndex } from '../shared/title-index.js'
import { NoteEditor, Status } from './NoteEditor.jsx'

const newId = 'new'
const shortDate = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' })

/** Call the local API and surface a readable error for failed operations. */
async function request(path = '', method = 'GET', body) {
  let response
  try {
    response = await fetch('/api/notes' + path, {
      method,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw new Error('无法连接本机笔记服务，请确认服务已启动后重试。')
  }
  if (response.status === 204) return null
  const result = await response.json()
  if (!response.ok) throw new Error(result.message)
  return result
}

/** Present the hash-filtered note list and keep drafts while switching between notes. */
export function App() {
  const [notes, setNotes] = useState([])
  const [drafts, setDrafts] = useState({})
  const [selected, setSelected] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [mobileList, setMobileList] = useState(false)
  const inFlight = useRef(new Set())
  const index = useMemo(() => new TitleIndex(notes), [notes])
  const byId = useMemo(() => new Map(notes.map((note) => [note.id, note])), [notes])
  const visible = useMemo(() => [...index.search(query)].map((id) => byId.get(id)), [index, byId, query])
  const active = drafts[selected] ?? byId.get(selected)
  const dirty = Object.keys(drafts).length > 0

  /** Load the saved notes and select the most recently updated entry. */
  async function load() {
    setLoading(true)
    setLoadError('')
    try {
      const result = await request()
      setNotes(result)
      setSelected(result[0]?.id ?? '')
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  /** Open the draft for a new note without writing until the user saves. */
  function createNote() {
    setQuery('')
    setDrafts((current) => current[newId] ? current : { ...current, [newId]: { ...emptyNote, id: newId } })
    setSelected(newId)
    setMobileList(false)
  }

  /** Remove one draft while preserving edits in other open notes. */
  function forgetDraft(id, original) {
    setDrafts((current) => {
      if (original && current[id] !== original) return current
      const remaining = { ...current }
      delete remaining[id]
      return remaining
    })
  }

  /** Prevent overlapping changes to the same note even if its editor remounts. */
  async function mutate(id, path, method, input) {
    const pending = inFlight.current
    if (pending.has(id)) throw new Error('正在处理这条笔记，请稍后重试。')
    pending.add(id)
    try {
      return await request(path, method, input)
    } finally {
      pending.delete(id)
    }
  }

  /** Save a snapshot and retain changes entered while a request is in flight. */
  async function save(snapshot) {
    const { id, updatedAt, ...input } = snapshot
    const fresh = id === newId
    const saved = await mutate(id, fresh ? '' : '/' + id, fresh ? 'POST' : 'PUT', input)
    setNotes((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
    if (fresh) {
      setDrafts((current) => {
        const remaining = { ...current }
        if (current[newId] && current[newId] !== snapshot) {
          remaining[saved.id] = { ...current[newId], id: saved.id, updatedAt: saved.updatedAt }
        }
        delete remaining[newId]
        return remaining
      })
      setSelected((current) => current === newId ? saved.id : current)
    } else {
      forgetDraft(id, snapshot)
    }
  }

  /** Delete a stored note or discard an unsaved new one after confirmation. */
  async function remove(id) {
    if (id === newId && inFlight.current.has(id)) throw new Error('草稿正在保存，请稍后重试。')
    if (id !== newId) await mutate(id, '/' + id, 'DELETE')
    const nextId = notes.find((note) => note.id !== id)?.id ?? ''
    setNotes((current) => current.filter((note) => note.id !== id))
    forgetDraft(id)
    setSelected((current) => current === id ? nextId : current)
  }

  return (
    <div className="workspace">
      <aside className={`sidebar${mobileList ? ' sidebar--open' : ''}`} aria-label="笔记列表">
        <div className="brand">
          <span className="brand-icon"><BookOpen size={22} strokeWidth={1.7} /></span>
          <span>学习工作台</span>
          <button className="mobile-close icon-button" type="button" aria-label="关闭笔记列表" onClick={() => setMobileList(false)}><X size={20} /></button>
        </div>
        <button className="new-note" type="button" disabled={loading || !!loadError} onClick={createNote}>
          <Plus size={18} /> 新建笔记
        </button>
        <div className="search">
          <Search size={16} />
          <input type="search" aria-label="搜索笔记标题" placeholder="搜索笔记标题" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query && <button type="button" aria-label="清空搜索" onClick={() => setQuery('')}><X size={14} /></button>}
        </div>
        <div className="list-header"><h2>{query.trim() ? '搜索结果' : '全部笔记'}</h2><span>{visible.length}</span></div>
        <div className="note-list">
          {drafts[newId] && !query.trim() && (
            <button type="button" className="note-row" aria-current={selected === newId} onClick={() => { setSelected(newId); setMobileList(false) }}>
              <FileText size={17} /><span><strong>{drafts[newId].title || '未命名笔记'}</strong><small>未保存</small></span>
            </button>
          )}
          {visible.map((note) => (
            <button key={note.id} className="note-row" type="button" aria-current={selected === note.id}
              style={{ '--note-color': colors.find(({ id }) => id === note.color)?.value }}
              onClick={() => { setSelected(note.id); setMobileList(false) }}>
              <FileText size={17} />
              <span>
                <strong>{drafts[note.id]?.title || note.title}</strong>
                <small>{shortDate.format(new Date(note.updatedAt))}<i />{drafts[note.id] ? '有未保存修改' : <Status note={note} />}</small>
              </span>
            </button>
          ))}
          {!loading && !loadError && visible.length === 0 && <p className="list-empty">{query ? '没有匹配的标题' : '还没有已保存的笔记'}</p>}
        </div>
        <footer className="sidebar-footer"><span />笔记保存在本机</footer>
      </aside>
      <main className="main">
        <header className="topbar">
          <button className="mobile-open button" type="button" onClick={() => setMobileList(true)}><BookOpen size={17} /> 笔记列表</button>
          <div className="location"><BookOpen size={17} /><span>我的笔记</span></div>
          {active && <span className="topbar-title">{active.title.trim() || '未命名笔记'}</span>}
        </header>
        {active ? (
          <NoteEditor key={active.id} note={active} dirty={Boolean(drafts[selected])}
            onChange={(patch) => setDrafts((current) => ({ ...current, [active.id]: { ...(current[active.id] ?? active), ...patch } }))}
            onSave={save} onDelete={remove} />
        ) : (
          <div className="empty-state">
            <BookOpen size={32} strokeWidth={1.5} />
            <h1>{loading ? '正在读取笔记' : loadError ? '读取失败' : '还没有打开的笔记'}</h1>
            {loadError && <p role="alert">{loadError}</p>}
            {!loading && <button className="button primary" type="button" onClick={loadError ? load : createNote}>
              {loadError ? '重试' : '新建笔记'}
            </button>}
          </div>
        )}
      </main>
    </div>
  )
}
