/** Save a generated file and release its temporary browser URL. */
function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Export the current paper, including unsaved edits, as PNG or Markdown. */
export async function exportFile(format, paper, editor, note) {
  const title = note.title.trim() || '未命名笔记'
  const filename = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '') || '笔记'
  if (format === 'png') {
    const { default: html2canvas } = await import('html2canvas')
    const width = paper.scrollWidth
    const height = paper.scrollHeight
    const scale = Math.min(2, 16384 / Math.max(width, height), Math.sqrt(32_000_000 / (width * height)))
    const canvas = await html2canvas(paper, {
      scale,
      backgroundColor: null,
      logging: false,
      onclone: (_document, clonedPaper) => clonedPaper.classList.add('paper--export'),
    })
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('无法生成图片')
    download(blob, filename + '.png')
    return
  }
  const { default: TurndownService } = await import('turndown')
  const markdown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-' })
  markdown.keep((node) => node.nodeName === 'SPAN' && Boolean(node.getAttribute('style')))
  const header = document.createElement('div')
  const heading = document.createElement('h1')
  heading.textContent = title
  header.append(heading)
  if (note.author.trim()) {
    const author = document.createElement('p')
    author.textContent = note.author.trim()
    header.append(author)
  }
  const content = markdown.turndown(header) + '\n\n' + markdown.turndown(editor.getHTML()) + '\n'
  download(new Blob([content], { type: 'text/markdown;charset=utf-8' }), filename + '.md')
}
