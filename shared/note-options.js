export const colors = [
  { id: 'cream', label: '米黄', value: '#fff8e7' },
  { id: 'sage', label: '浅绿', value: '#eaf2e3' },
  { id: 'rose', label: '浅粉', value: '#faeae8' },
  { id: 'blue', label: '浅蓝', value: '#e9f1f7' },
  { id: 'lilac', label: '浅紫', value: '#f1ebf7' },
  { id: 'peach', label: '浅杏', value: '#fbeedc' },
]

export const borders = [
  { id: 'none', label: '无边框' },
  { id: 'solid', label: '细实线' },
  { id: 'dashed', label: '虚线' },
]

export const statuses = [
  { id: 'progress', label: '正在进行' },
  { id: 'done', label: '完成' },
  { id: 'custom', label: '自定义状态' },
]

export const emptyNote = {
  title: '', author: '', status: 'progress', customStatus: '',
  color: 'cream', border: 'solid', content: { type: 'doc', content: [{ type: 'paragraph' }] },
}
