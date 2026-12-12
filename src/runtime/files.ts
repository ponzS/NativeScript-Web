// Origin-scoped virtual files. One record per tree keeps rename/clear atomic on
// quota errors. Intended for small documents, not large media or databases.
export const assets = new Map<string, string>()
export const encoding = {
  UTF_8: 'utf-8',
  UTF_16: 'utf-16',
  UTF_16LE: 'utf-16le',
  UTF_16BE: 'utf-16be',
  US_ASCII: 'us-ascii',
  ISO_8859_1: 'iso-8859-1',
}
export function base64(bytes: Uint8Array) {
  let raw = ''
  for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(raw)
}
export function decode(data: string) {
  return Uint8Array.from(atob(data), (s) => s.charCodeAt(0))
}
function encode(text: string, charset: string) {
  const name = charset.toLowerCase()
  if (name === 'utf-8' || name === 'utf8') return new TextEncoder().encode(text)
  if (!Object.values(encoding).includes(name)) throw Error('Unsupported text encoding: ' + charset)
  const wide = name.startsWith('utf-16')
  const out = new Uint8Array(text.length * (wide ? 2 : 1)),
    view = new DataView(out.buffer)
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (wide) view.setUint16(i * 2, c, name !== 'utf-16be')
    else out[i] = c > (name === 'us-ascii' ? 127 : 255) ? 63 : c
  }
  return out
}
function normalize(input: string) {
  const parts: string[] = []
  for (const part of input.replace(/^~(?=\/|$)/, '/app').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (parts.length && parts.at(-1) !== '..') parts.pop()
      else if (!input.startsWith('/')) parts.push(part)
    } else parts.push(part)
  }
  return (input.startsWith('/') || input.startsWith('~/') ? '/' : '') + parts.join('/') || '.'
}
export const path = {
  separator: '/',
  normalize,
  join: (...parts: string[]) => normalize(parts.filter(Boolean).join('/')),
}
const key = 'ns-web:files:v1'
interface Entry {
  data?: string
  modified: number
}
type Tree = Record<string, Entry>
const roots = ['/', '/documents', '/temp', '/app']
function tree(): Tree {
  const result: Tree = JSON.parse(localStorage.getItem(key) ?? '{}')
  for (const root of roots) result[root] ??= { modified: 0 }
  return result
}
const parentOf = (p: string) => p.slice(0, p.lastIndexOf('/')) || '/'
const absolute = (p: string) => path.join('/', p.replace(/^~(?=\/|$)/, '/app'))
const inside = (dir: string, p: string) => p === dir || p.startsWith(dir === '/' ? '/' : dir + '/')
const children = (p: string) => [...assets.keys()].some((k) => inside(p, absolute(k)))
export function assetURL(value: string) {
  return (
    assets.get(value) ?? (value.startsWith('/app/') ? assets.get('~' + value.slice(4)) : undefined) ?? value
  )
}
function writable(p: string) {
  if (p === '/' || inside('/app', p)) throw Error(`Read-only application resource: ${p}`)
}
function ensure(entries: Tree, p: string, file: boolean) {
  if (entries[p]) {
    if (file !== (entries[p].data !== undefined)) throw Error(`File/folder conflict: ${p}`)
    return false
  }
  writable(p)
  ensure(entries, parentOf(p), false)
  entries[p] = { modified: Date.now(), data: file ? '' : undefined }
  return true
}
type Failure = (error: unknown) => void
function attempt<T>(fn: () => T, onError?: Failure): T {
  try {
    return fn()
  } catch (error) {
    if (!onError) throw error
    onError(error)
    return undefined as T
  }
}
export class FileSystemEntity {
  path: string
  constructor(input: string) {
    this.path = absolute(input)
  }
  get name() {
    return this.path.split('/').at(-1)!
  }
  get parent(): Folder | undefined {
    return this.path === '/' ? undefined : new Folder(parentOf(this.path))
  }
  get lastModified() {
    return new Date(tree()[this.path]?.modified ?? 0)
  }
  protected change(next: string | undefined, keep = false) {
    const entries = tree(),
      old = this.path
    writable(old)
    if (!keep && roots.includes(old)) throw Error(`Protected folder: ${old}`)
    if (!entries[old]) throw Error(`Not found: ${old}`)
    if (next) {
      writable(next)
      if (entries[next] || inside(old, next)) throw Error(`Invalid destination: ${next}`)
    }
    for (const p of Object.keys(entries))
      if (inside(old, p) && !(keep && roots.includes(p)) && !(keep && p === old)) {
        if (next) entries[next + p.slice(old.length)] = entries[p]
        delete entries[p]
      }
    localStorage.setItem(key, JSON.stringify(entries))
    if (next) this.path = next
  }
  removeSync(onError?: Failure) {
    attempt(() => this.change(undefined), onError)
  }
  async remove() {
    this.removeSync()
  }
  renameSync(name: string, onError?: Failure) {
    attempt(() => {
      if (!name || name.includes('/') || name === '.' || name === '..')
        throw Error('Expected a single file name')
      this.change(path.join(parentOf(this.path), name))
    }, onError)
  }
  async rename(name: string) {
    this.renameSync(name)
  }
}
export class File extends FileSystemEntity {
  static exists(p: string) {
    const full = absolute(p)
    return inside('/app', full) ? assetURL(full) !== full : tree()[full]?.data !== undefined
  }
  static fromPath(p: string) {
    const file = new File(p)
    if (inside('/app', file.path)) return file
    const entries = tree()
    if (ensure(entries, file.path, true)) localStorage.setItem(key, JSON.stringify(entries))
    return file
  }
  get extension() {
    return this.name.match(/\.[^.]+$/)?.[0] ?? ''
  }
  get size() {
    return this.readSync().byteLength
  }
  get isLocked() {
    return false
  }
  readSync(onError?: Failure) {
    return attempt(() => {
      const data = tree()[this.path]?.data
      if (data !== undefined) return decode(data)
      const url = assetURL(this.path)
      if (url.startsWith('data:') && url.includes(';base64,')) return decode(url.split(',')[1])
      throw Error(`Cannot read ${this.path} synchronously. Use File.read() for bundled assets.`)
    }, onError)
  }
  async read() {
    const url = assetURL(this.path)
    if (url === this.path) return this.readSync()
    const response = await fetch(url)
    if (!response.ok) throw Error(`Cannot read ${this.path}: ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }
  readTextSync(onError?: Failure, charset = encoding.UTF_8) {
    return attempt(() => new TextDecoder(charset).decode(this.readSync()), onError)
  }
  async readText(charset = encoding.UTF_8) {
    return new TextDecoder(charset).decode(await this.read())
  }
  writeSync(data: ArrayBuffer | ArrayBufferView, onError?: Failure) {
    attempt(() => {
      writable(this.path)
      const entries = tree()
      ensure(entries, this.path, true)
      const bytes = ArrayBuffer.isView(data)
        ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
        : new Uint8Array(data)
      entries[this.path] = { modified: Date.now(), data: base64(bytes) }
      localStorage.setItem(key, JSON.stringify(entries))
    }, onError)
  }
  async write(data: ArrayBuffer | ArrayBufferView) {
    this.writeSync(data)
  }
  writeTextSync(text: string, onError?: Failure, charset = encoding.UTF_8) {
    attempt(() => this.writeSync(encode(text, charset)), onError)
  }
  async writeText(text: string, charset = encoding.UTF_8) {
    this.writeTextSync(text, undefined, charset)
  }
  appendSync(data: Uint8Array | ArrayBuffer, onError?: Failure) {
    attempt(() => {
      const old = this.readSync(),
        all = new Uint8Array(old.length + data.byteLength)
      all.set(old)
      all.set(new Uint8Array(data), old.length)
      this.writeSync(all)
    }, onError)
  }
  async append(data: Uint8Array | ArrayBuffer) {
    this.appendSync(data)
  }
  appendTextSync(text: string, onError?: Failure, charset = encoding.UTF_8) {
    attempt(() => this.appendSync(encode(text, charset)), onError)
  }
  async appendText(text: string, charset = encoding.UTF_8) {
    this.appendTextSync(text, undefined, charset)
  }
  copySync(dest: string, onError?: Failure) {
    return attempt(() => {
      const data = this.readSync()
      new File(dest).writeSync(data)
      return true
    }, onError)
  }
  async copy(dest: string) {
    new File(dest).writeSync(await this.read())
    return true
  }
}
export class Folder extends FileSystemEntity {
  static exists(p: string) {
    const full = absolute(p)
    const entry = tree()[full]
    return entry ? entry.data === undefined : children(full) && !File.exists(full)
  }
  static fromPath(p: string) {
    const folder = new Folder(p)
    const entries = tree()
    if (!inside('/app', folder.path) && ensure(entries, folder.path, false))
      localStorage.setItem(key, JSON.stringify(entries))
    return folder
  }
  get isKnown() {
    return roots.includes(this.path)
  }
  getFile(name: string) {
    return File.fromPath(path.join(this.path, name))
  }
  getFolder(name: string) {
    return Folder.fromPath(path.join(this.path, name))
  }
  contains(name: string) {
    const p = path.join(this.path, name)
    return File.exists(p) || Folder.exists(p)
  }
  clearSync(onError?: Failure) {
    attempt(() => this.change(undefined, true), onError)
  }
  async clear() {
    this.clearSync()
  }
  getEntitiesSync(onError?: Failure) {
    return attempt(() => {
      const entries = tree()
      for (const name of assets.keys()) {
        let p = absolute(name)
        entries[p] = { data: '', modified: 0 }
        while (!entries[parentOf(p)]) {
          p = parentOf(p)
          entries[p] = { modified: 0 }
        }
      }
      return Object.keys(entries)
        .filter((p) => p !== this.path && parentOf(p) === this.path)
        .map((p) => (entries[p].data === undefined ? new Folder(p) : new File(p)))
    }, onError)
  }
  async getEntities() {
    return this.getEntitiesSync()
  }
  eachEntity(fn: (item: FileSystemEntity) => boolean) {
    this.getEntitiesSync().every(fn)
  }
}
export const knownFolders = {
  documents: () => new Folder('/documents'),
  externalDocuments: () => new Folder('/documents'),
  temp: () => new Folder('/temp'),
  currentApp: () => new Folder('/app'),
}
const access = {
  fileExists: File.exists,
  folderExists: Folder.exists,
  getPathSeparator: () => path.separator,
  normalizePath: normalize,
  joinPath: path.join,
  joinPaths: (parts: string[]) => path.join(...parts),
  getFile: File.fromPath,
  getFolder: Folder.fromPath,
  readText: (p: string) => new File(p).readTextSync(),
  writeText: (p: string, text: string) => new File(p).writeTextSync(text),
  deleteFile: (p: string) => new File(p).removeSync(),
  deleteFolder: (p: string) => new Folder(p).removeSync(),
}
export const getFileAccess = () => access
