import { File, knownFolders } from './files.js'
import { ImageSource } from './images.js'

export const connectionType = { none: 0, wifi: 1, mobile: 2, ethernet: 3, bluetooth: 4, vpn: 5 }
const network = (navigator as Navigator & { connection?: EventTarget & { type?: string } }).connection
export function getConnectionType() {
  if (!navigator.onLine) return connectionType.none
  switch (network?.type) {
    case 'cellular':
      return connectionType.mobile
    case 'ethernet':
      return connectionType.ethernet
    case 'bluetooth':
      return connectionType.bluetooth
    case 'vpn':
      return connectionType.vpn
    case 'none':
      return connectionType.none
    default:
      return connectionType.wifi // online, transport not exposed by most browsers
  }
}
let watch: AbortController | undefined
export function stopMonitoring() {
  watch?.abort()
  watch = undefined
}
export function startMonitoring(callback: (type: number) => void) {
  stopMonitoring()
  watch = new AbortController()
  const signal = watch.signal
  const update = () => callback(getConnectionType())
  window.addEventListener('online', update, { signal })
  window.addEventListener('offline', update, { signal })
  network?.addEventListener('change', update, { signal })
}
export const Connectivity = { connectionType, getConnectionType, startMonitoring, stopMonitoring }
export const HttpResponseEncoding = { UTF8: 0, GBK: 1 }
interface Options {
  url: string
  method?: string
  content?: BodyInit
  headers?: HeadersInit
  timeout?: number
  dontFollowRedirects?: boolean
}
type Input = Options | string
export async function request(input: Input) {
  const opts = typeof input === 'string' ? { url: input } : input
  const controller = new AbortController()
  const timer =
    opts.timeout && opts.timeout > 0
      ? setTimeout(
          () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
          opts.timeout,
        )
      : undefined
  try {
    const response = await fetch(opts.url, {
      method: opts.method ?? 'GET',
      headers: opts.headers,
      body: opts.content,
      redirect: opts.dontFollowRedirects ? 'manual' : 'follow',
      signal: controller.signal,
    })
    if (response.type === 'opaqueredirect') throw Error('Browser does not expose manual redirect responses')
    const raw = await response.arrayBuffer()
    const toString = (charset = 0) =>
      new TextDecoder(charset === HttpResponseEncoding.GBK ? 'gbk' : 'utf-8').decode(raw)
    const content = {
      raw,
      toString,
      toJSON: (charset?: number) => JSON.parse(toString(charset)),
      toArrayBuffer: () => raw,
      toImage: () => ImageSource.fromData(raw),
      toFile(destination?: string) {
        const name = new URL(opts.url, document.baseURI).pathname.split('/').at(-1) || 'download'
        const target = destination ? new File(destination) : knownFolders.temp().getFile(name)
        target.writeSync(raw)
        return target
      },
    }
    return { statusCode: response.status, headers: Object.fromEntries(response.headers), content }
  } finally {
    clearTimeout(timer)
  }
}
export async function getJSON<T = unknown>(input: Input): Promise<T> {
  return (await request(input)).content.toJSON()
}
export async function getBinary(input: Input) {
  return (await request(input)).content.toArrayBuffer()
}
export async function getImage(input: Input) {
  return (await request(input)).content.toImage()
}
export async function getFile(input: Input, destination?: string) {
  return (await request(input)).content.toFile(destination)
}
export async function getHttpString(input: Input) {
  return (await request(input)).content.toString()
}
export const Http = {
  request,
  getJSON,
  getBinary,
  getFile,
  getImage,
  getString: getHttpString,
  HttpResponseEncoding,
}
