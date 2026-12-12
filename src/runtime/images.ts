import { assets, assetURL, File, base64, decode } from './files.js'
import { Observable } from './observable.js'

type Source = HTMLImageElement | HTMLCanvasElement
type Binary = ArrayBuffer | Uint8Array
function urlFor(path: string) {
  if (path.startsWith('res://')) {
    const name = path.slice(6)
    for (const [key, url] of assets)
      if (key.endsWith('/' + name) || key.slice(0, key.lastIndexOf('.')).endsWith('/' + name)) return url
    throw Error(
      `Resource ${path} not bundled. Provide an image under the app folder or an ImageSource adapter.`,
    )
  }
  if (path.startsWith('/documents/') || path.startsWith('/temp/'))
    return ImageSource.fromDataSync(new File(path).readSync()).toString()
  return assetURL(path)
}
function canvas(width: number, height: number) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  if (!el.width || !el.height)
    throw Error('Image not decoded. Await ImageSource.fromData() or ImageSource.fromFile() first.')
  return el
}
export class ImageSource {
  private source: Source
  constructor(source: Source = new Image()) {
    this.source = source
  }
  get width() {
    return this.source instanceof HTMLImageElement ? this.source.naturalWidth : this.source.width
  }
  get height() {
    return this.source instanceof HTMLImageElement ? this.source.naturalHeight : this.source.height
  }
  toString() {
    return this.source instanceof HTMLImageElement ? this.source.src : this.source.toDataURL()
  }
  getNativeSource() {
    return this.source
  }
  setNativeSource(source: Source) {
    this.source = source
  }
  private static open(url: string) {
    const img = new Image()
    img.src = url
    return new ImageSource(img)
  }
  private async ready() {
    if (this.source instanceof HTMLImageElement) await this.source.decode()
    return this
  }
  static fromFileSync(path: string) {
    return this.open(urlFor(path))
  }
  static fromResourceSync(name: string) {
    return this.fromFileSync('res://' + name)
  }
  static fromFileOrResourceSync(path: string) {
    return this.fromFileSync(path)
  }
  static fromFile(path: string) {
    return this.fromFileSync(path).ready()
  }
  static fromResource(name: string) {
    return this.fromResourceSync(name).ready()
  }
  static async fromUrl(url: string) {
    const res = await fetch(assetURL(url))
    if (!res.ok) throw Error(`Image download failed: HTTP ${res.status}`)
    return this.fromData(await res.arrayBuffer())
  }
  static fromBase64Sync(text: string) {
    if (text.startsWith('data:image/')) return this.open(text)
    const data = text.replace(/\s/g, '')
    const mime = data.startsWith('/9j')
      ? 'jpeg'
      : data.startsWith('R0lG')
        ? 'gif'
        : data.startsWith('UklG')
          ? 'webp'
          : 'png'
    return this.open(`data:image/${mime};base64,${data}`)
  }
  static fromBase64(text: string) {
    return this.fromBase64Sync(text).ready()
  }
  static fromDataSync(bytes: Binary) {
    return this.fromBase64Sync(base64(new Uint8Array(bytes)))
  }
  static fromData(bytes: Binary) {
    return this.fromDataSync(bytes).ready()
  }
  static async fromAsset(asset: ImageAsset) {
    const src = asset.nativeImage
    const image =
      typeof src === 'string'
        ? await this.fromFile(src)
        : src instanceof Blob
          ? await this.fromData(await src.arrayBuffer())
          : await new ImageSource(src).ready()
    const { width, height } = asset.options
    const ratio = Math.min(width ? width / image.width : 1, height ? height / image.height : 1)
    return ratio < 1 ? image.resize(Math.max(image.width, image.height) * ratio) : image
  }
  private replace(image: ImageSource) {
    this.source = image.source
    return true
  }
  loadFromFile(p: string) {
    return this.replace(ImageSource.fromFileSync(p))
  }
  loadFromResource(p: string) {
    return this.replace(ImageSource.fromResourceSync(p))
  }
  loadFromBase64(s: string) {
    return this.replace(ImageSource.fromBase64Sync(s))
  }
  loadFromData(b: Binary) {
    return this.replace(ImageSource.fromDataSync(b))
  }
  async fromFile(p: string) {
    return this.replace(await ImageSource.fromFile(p))
  }
  async fromResource(p: string) {
    return this.replace(await ImageSource.fromResource(p))
  }
  async fromData(b: Binary) {
    return this.replace(await ImageSource.fromData(b))
  }
  async fromBase64(s: string) {
    return this.replace(await ImageSource.fromBase64(s))
  }
  async fromAsset(asset: ImageAsset) {
    return ImageSource.fromAsset(asset)
  }
  private draw(scale = 1) {
    const el = canvas(Math.round(this.width * scale), Math.round(this.height * scale))
    el.getContext('2d')!.drawImage(this.source, 0, 0, el.width, el.height)
    return el
  }
  resize(maxSize: number) {
    if (!Number.isFinite(maxSize) || maxSize <= 0) throw RangeError('Expected a positive size')
    return new ImageSource(this.draw(maxSize / Math.max(this.width, this.height)))
  }
  async resizeAsync(maxSize: number) {
    await this.ready()
    return this.resize(maxSize)
  }
  toBase64String(format = 'png', quality = 100) {
    return this.draw()
      .toDataURL(format === 'png' ? 'image/png' : 'image/jpeg', quality / 100)
      .split(',')[1]
  }
  async toBase64StringAsync(format?: string, quality?: number) {
    await this.ready()
    return this.toBase64String(format, quality)
  }
  saveToFile(path: string, format = 'png', quality = 100) {
    const bytes = decode(this.toBase64String(format, quality))
    new File(path).writeSync(bytes)
    return true
  }
  async saveToFileAsync(path: string, format = 'png', quality = 100) {
    await this.ready()
    return this.saveToFile(path, format, quality)
  }
}
export class ImageAsset {
  options: { width?: number; height?: number } = {}
  nativeImage: string | Source | Blob
  constructor(source: string | Source | Blob) {
    this.nativeImage = source
  }
  getImageAsync(callback: (value: Source | null, error: unknown) => void) {
    ImageSource.fromAsset(this).then(
      (v) => callback(v.getNativeSource(), null),
      (error) => callback(null, error),
    )
  }
}
interface Request {
  url: string
  key: string
  completed?: (image: Source, key: string) => void
  error?: (key: string) => void
}
export class ImageCache extends Observable {
  static downloadedEvent = 'downloaded'
  static downloadErrorEvent = 'downloadError'
  private cache = new Map<string, Source>()
  private pending: Request[] = []
  private enabled = true
  private busy = false
  maxRequests = 1
  get(key: string) {
    return this.cache.get(key)
  }
  set(key: string, image: Source) {
    this.cache.set(key, image)
  }
  remove(key: string) {
    this.cache.delete(key)
  }
  clear() {
    this.cache.clear()
    this.pending = []
  }
  disableDownload() {
    this.enabled = false
  }
  enableDownload() {
    this.enabled = true
    void this.process()
  }
  push(request: Request) {
    this.pending.unshift(request)
    void this.process()
  }
  enqueue(request: Request) {
    this.pending.push(request)
    void this.process()
  }
  private async process() {
    if (this.busy || !this.enabled || !this.pending.length) return
    this.busy = true
    const req = this.pending.shift()!,
      { key } = req
    try {
      const image = this.get(key) ?? (await ImageSource.fromUrl(req.url)).getNativeSource()
      this.set(key, image)
      req.completed?.(image, key)
      this.emit('downloaded', { key, image })
    } catch (error) {
      req.error?.(key)
      this.emit('downloadError', { key, error })
    } finally {
      this.busy = false
      void this.process()
    }
  }
}
