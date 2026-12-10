import React, { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold, Check, ChevronDown, CircleHelp, Download, Eraser, FileImage, FileText, ImagePlus,
  Italic, List, Palette, Printer, SlidersHorizontal, Trash2, Type,
} from 'lucide-react'
import { borders, colors, statuses } from '../shared/note-options.js'
import { exportFile } from './exports.js'

const extensions = [
  StarterKit.configure({ link: false, underline: false, codeBlock: false, heading: { levels: [2, 3] } }),
  TextStyle, FontSize, Color,
]
const fontSizes = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36]
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' })

/** Display the custom label when the note uses a custom status. */
export function Status({ note }) {
  const label = note.status === 'custom' && note.customStatus.trim()
    ? note.customStatus.trim()
    : statuses.find(({ id }) => id === note.status)?.label
  return <span className={`status status--${note.status}`}><span />{label}</span>
}

/** Apply a formatting operation to the current editor selection. */
function ToolButton({ Icon, label, pressed, onClick, disabled }) {
  return <button className="tool-button" type="button" title={label} aria-label={label} aria-pressed={pressed}
    disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
    <Icon size={17} strokeWidth={1.8} />
  </button>
}

/** Keep toolbar state synchronized with the cursor and keyboard formatting commands. */
function Toolbar({ editor }) {
  const marks = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance) return null
      const style = instance.getAttributes('textStyle')
      return {
        fontSize: style.fontSize,
        color: style.color,
        bold: instance.isActive('bold'),
        italic: instance.isActive('italic'),
        list: instance.isActive('bulletList'),
        selection: !instance.state.selection.empty,
      }
    },
  })
  if (!marks) return null
  return (
    <div className="toolbar" role="group" aria-label="文字格式">
      <div className="tool-group font-group">
        <button className="system-font" type="button" disabled title="字体选择将在后续开放"><Type size={16} />系统字体</button>
        <label className="font-size">
          <select aria-label="字号" title="字号（像素）" value={marks.fontSize ?? ''}
            onChange={(event) => {
              const size = event.target.value
              const command = editor.chain().focus()
              if (size) command.setFontSize(size).run()
              else command.unsetFontSize().run()
            }}>
            <option value="">默认</option>
            {fontSizes.map((size) => <option key={size} value={`${size}px`}>{size} px</option>)}
          </select>
          <ChevronDown size={12} />
        </label>
      </div>
      <div className="tool-group">
        <ToolButton Icon={Bold} label="加粗" pressed={marks.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolButton Icon={Italic} label="斜体" pressed={marks.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <label className="tool-button ink" title="文字颜色" style={{ '--ink-color': marks.color || '#35392e' }}>
          <Palette size={17} strokeWidth={1.8} />
          <input type="color" aria-label="文字颜色" value={/^#[0-9a-f]{6}$/i.test(marks.color) ? marks.color : '#35392e'}
            onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} />
        </label>
        <ToolButton Icon={List} label="项目列表" pressed={marks.list} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      </div>
      <div className="tool-group">
        <ToolButton Icon={Eraser} label="删除选中文字" disabled={!marks.selection} onClick={() => editor.chain().focus().deleteSelection().run()} />
        <ToolButton Icon={ImagePlus} label="插入图片（待开放）" disabled />
      </div>
    </div>
  )
}

/** Edit note identity, status, and paper appearance. */
function Inspector({ note, onChange, onDelete, busy, titleRef }) {
  return (
    <aside className="inspector" aria-label="笔记设置">
      <div className="inspector-heading"><SlidersHorizontal size={17} /><h2>笔记设置</h2></div>
      <div className="inspector-body">
        <label className="field">标题
          <input ref={titleRef} maxLength={120} placeholder="输入笔记标题" value={note.title} onChange={(event) => onChange({ title: event.target.value })} />
        </label>
        <label className="field">作者 <span className="optional">选填</span>
          <input maxLength={80} placeholder="输入作者姓名" value={note.author} onChange={(event) => onChange({ author: event.target.value })} />
        </label>
        <label className="field">状态
          <select aria-label="状态" value={note.status} onChange={(event) => onChange({ status: event.target.value })}>
            {statuses.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {note.status === 'custom' && <label className="field">自定义状态
          <input maxLength={30} placeholder="例如：待复习" value={note.customStatus} onChange={(event) => onChange({ customStatus: event.target.value })} />
        </label>}
        <fieldset className="swatch-group">
          <legend>纸张颜色</legend>
          <div className="swatches">
            {colors.map(({ id, label, value }) => (
              <button key={id} type="button" className="swatch" title={label} aria-label={label}
                aria-pressed={note.color === id} onClick={() => onChange({ color: id })} style={{ backgroundColor: value }}>
                {note.color === id && <Check size={15} strokeWidth={2.2} />}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field">边框
          <select aria-label="边框" value={note.border} onChange={(event) => onChange({ border: event.target.value })}>
            {borders.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="inspector-footer">
        <button className="delete-note" type="button" disabled={busy} onClick={onDelete}><Trash2 size={16} />{note.id === 'new' ? '丢弃草稿' : '删除笔记'}</button>
      </div>
    </aside>
  )
}

/** Edit, save and export the selected note. The component remounts on note changes. */
export function NoteEditor({ note, dirty, onChange, onSave, onDelete }) {
  const paper = useRef(null)
  const titleInput = useRef(null)
  const exportMenu = useRef(null)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const editor = useEditor({
    extensions,
    content: note.content,
    editorProps: { attributes: { 'aria-label': '笔记正文', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: instance }) => onChange({ content: instance.getJSON() }),
  })
  const color = colors.find(({ id }) => id === note.color)?.value ?? colors[0].value
  const title = note.title.trim() || '未命名笔记'

  /** Validate metadata, save the draft and leave the draft available on failure. */
  async function saveNote() {
    if (busy || !dirty) return
    if (!note.title.trim() || (note.status === 'custom' && !note.customStatus.trim())) {
      setError(!note.title.trim() ? '请先填写笔记标题。' : '请填写自定义状态。')
      if (!note.title.trim()) titleInput.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSave(note)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (note.id === 'new') titleInput.current?.focus()
  }, [note.id])
  useEffect(() => {
    const handleSave = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void saveNote()
      }
    }
    window.addEventListener('keydown', handleSave)
    return () => window.removeEventListener('keydown', handleSave)
  })

  /** Confirm deletion before giving the local service a destructive command. */
  async function deleteNote() {
    if (busy || !window.confirm(`确定${note.id === 'new' ? '丢弃草稿' : '删除'}「${title}」吗？`)) return
    setBusy(true)
    setError('')
    try {
      await onDelete(note.id)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  /** Export the visible draft with the current formatting and paper style. */
  async function exportNote(format) {
    exportMenu.current.open = false
    if (format === 'pdf') {
      window.print()
      return
    }
    setExporting(true)
    setError('')
    try {
      await exportFile(format, paper.current, editor, note)
    } catch {
      setError('导出失败，请重试。')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="editor-layout">
      <div className="editor-header">
        <h1>笔记编辑</h1>
        <div className="header-actions">
          <span className="save-status" role="status"><span className={dirty ? 'pending-dot' : ''} />{busy ? '正在处理' : dirty ? '未保存' : '已保存'}</span>
          <details className="export-menu" ref={exportMenu}>
            <summary className="button"><Download size={16} />{exporting ? '导出中' : '导出'}<ChevronDown size={13} /></summary>
            <div className="export-options">
              <button type="button" disabled={exporting || !editor} onClick={() => exportNote('pdf')}><Printer size={16} />保存为 PDF</button>
              <button type="button" disabled={exporting || !editor} onClick={() => exportNote('png')}><FileImage size={16} />下载 PNG</button>
              <button type="button" disabled={exporting || !editor} onClick={() => exportNote('md')}><FileText size={16} />下载 Markdown</button>
            </div>
          </details>
          <button className="button primary" type="button" disabled={busy || !dirty} onClick={saveNote}><Check size={17} />保存笔记</button>
        </div>
      </div>
      {error && <div className="error-message" role="alert"><CircleHelp size={17} />{error}</div>}
      <div className="editor-columns">
        <div className="paper-column">
          <Toolbar editor={editor} />
          <article ref={paper} className={`paper border-${note.border}`} style={{ '--paper': color }}>
            <header className="paper-header">
              <div className="paper-meta"><Status note={note} />{note.updatedAt && <time dateTime={note.updatedAt}>{dateFormat.format(new Date(note.updatedAt))}</time>}</div>
              <h2>{title}</h2>
              {note.author.trim() && <div className="paper-author">{note.author.trim()}</div>}
            </header>
            <EditorContent editor={editor} />
          </article>
        </div>
        <Inspector note={note} onChange={onChange} onDelete={deleteNote} busy={busy} titleRef={titleInput} />
      </div>
    </div>
  )
}
