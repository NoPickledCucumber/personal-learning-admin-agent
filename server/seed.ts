import { emptyNote } from '../shared/note-options.js'

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const bullets = (...items: string[]) => ({
  type: 'bulletList',
  content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
})

export const sampleNotes = [
  {
    ...emptyNote,
    id: 'reading-list',
    title: '十二月阅读计划',
    author: 'Sisheng',
    updatedAt: '2026-12-10T09:00:00+08:00',
    content: { type: 'doc', content: [
      paragraph('十二月想留出一些安静的时间读书。每次读完一小段，记下一句话和一个问题，周末再回来看。'),
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '这周想读' }] },
      bullets('《如何阅读一本书》 · 第 1–3 章', '《设计心理学》 · 日常物品的设计', '重读上个月的课程笔记，补全标注'),
      { type: 'blockquote', content: [paragraph('写下自己的理解，再回到原文找证据。')] },
    ] },
  },
  {
    ...emptyNote,
    id: 'research',
    title: '研究方法 · 读书笔记',
    color: 'sage',
    status: 'done',
    updatedAt: '2026-12-09T09:00:00+08:00',
    content: { type: 'doc', content: [paragraph('读论文时先写下研究问题，再记录作者的证据、方法和局限。')] },
  },
  {
    ...emptyNote,
    id: 'english',
    title: '英语写作素材',
    color: 'blue',
    status: 'custom',
    customStatus: '待复习',
    updatedAt: '2026-12-08T09:00:00+08:00',
    content: { type: 'doc', content: [paragraph('收集有用的表达，按语境整理例句。')] },
  },
  {
    ...emptyNote,
    id: 'weekly',
    title: '上周学习复盘',
    color: 'lilac',
    status: 'done',
    updatedAt: '2026-12-07T09:00:00+08:00',
    content: { type: 'doc', content: [paragraph('这周完成了阅读和课程练习。下周留出一段整块时间做复习。')] },
  },
]
