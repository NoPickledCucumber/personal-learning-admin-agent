const normalize = (title) => title.normalize('NFKC').trim().toLowerCase()

/** Create unique contiguous fragments of the given Unicode character length. */
function fragments(title, size) {
  const characters = Array.from(title)
  const keys = new Set()
  for (let index = 0; index + size <= characters.length; index += 1) {
    keys.add(characters.slice(index, index + size).join(''))
  }
  return keys
}

/** An inverted hash index for one-, two- and three-character title fragments. */
export class TitleIndex {
  constructor(notes) {
    this.titles = new Map()
    this.postings = new Map()
    for (const { id, title } of notes) {
      const normalized = normalize(title)
      this.titles.set(id, normalized)
      for (const size of [1, 2, 3]) {
        for (const key of fragments(normalized, size)) {
          if (!this.postings.has(key)) this.postings.set(key, new Set())
          this.postings.get(key).add(id)
        }
      }
    }
  }

  /** Intersect hash buckets, then confirm that each candidate has the full substring. */
  search(query) {
    const normalized = normalize(query)
    if (!normalized) return new Set(this.titles.keys())
    const size = Math.min(3, Array.from(normalized).length)
    const postings = [...fragments(normalized, size)].map((key) => this.postings.get(key))
    if (postings.some((bucket) => !bucket)) return new Set()
    postings.sort((first, second) => first.size - second.size)
    const [smallest, ...remaining] = postings
    return new Set([...smallest].filter((id) =>
      remaining.every((bucket) => bucket.has(id)) && this.titles.get(id).includes(normalized)))
  }
}
