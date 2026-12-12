import type { Message, Request } from './messages'
import seedAudio from './assets/directions.m4a?url'

export const glass = false

let worker: Worker | undefined
let seq = 0
const pending = new Map<number, { resolve: (messages: Message[]) => void; reject: (error: Error) => void }>()
export function store(request: Request): Promise<Message[]> {
  if (!worker) {
    worker = new Worker(new URL('./database.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, error, rows } }) => {
      const job = pending.get(id)
      pending.delete(id)
      if (error) job?.reject(Error(error))
      else job?.resolve(rows)
    }
    worker.onerror = (e) => {
      for (const job of pending.values()) job.reject(Error(e.message))
      pending.clear()
      close()
    }
  }
  const id = ++seq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({
      id,
      ...request,
      value: request.value ? JSON.parse(JSON.stringify(request.value)) : undefined,
    })
  })
}
function close() {
  worker?.terminate()
  worker = undefined
  for (const job of pending.values()) job.reject(Error('Database closed'))
  pending.clear()
}
export function watchKeyboard(update: (inset: number) => void) {
  const viewport = window.visualViewport
  const resize = () => update(0) // The Web Core already sizes its root to the visual viewport.
  viewport?.addEventListener('resize', resize)
  return () => viewport?.removeEventListener('resize', resize)
}
export function fitDraft(view: { nativeView?: HTMLElement }) {
  if (CSS.supports('field-sizing', 'content')) return
  const el = view?.nativeView
  if (el instanceof HTMLTextAreaElement) {
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }
}
function dataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(blob)
  })
}
export function pickPhoto(): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/png,image/jpeg,image/webp,image/gif'
    input.oncancel = () => resolve(undefined)
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return resolve(undefined)
      try {
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 16 * 1024 * 1024)
          throw Error('Choose a PNG, JPEG, WebP or GIF up to 16 MB.')
        const bitmap = await createImageBitmap(file)
        const canvas = document.createElement('canvas'),
          scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
        canvas.width = Math.max(1, Math.round(bitmap.width * scale))
        canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        bitmap.close()
        resolve(canvas.toDataURL('image/jpeg', 0.86))
      } catch (e) {
        reject(e)
      }
    }
    input.click()
  })
}
let recorder: MediaRecorder | undefined
let audio: HTMLAudioElement | undefined
const release = (stream: MediaStream) => stream.getTracks().forEach((t) => t.stop())
export async function record() {
  if (!window.isSecureContext) throw Error('Open the chat over HTTPS or localhost to use the microphone.')
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    throw Error('Recording is unavailable in this browser. You can still send text and photos.')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  try {
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
      MediaRecorder.isTypeSupported(t),
    )
    const rec = (recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined))
    const parts: Blob[] = []
    let failed = false
    rec.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    const result = new Promise<Blob>((resolve) => {
      rec.onerror = () => {
        failed = true
        release(stream)
      }
      rec.onstop = () => {
        release(stream)
        resolve(new Blob(parts, { type: rec.mimeType }))
      }
    })
    rec.start()
    return async (discard = false) => {
      if (rec.state !== 'inactive') rec.stop()
      release(stream)
      recorder = undefined
      const blob = await result
      if (discard) return ''
      if (!blob.size || failed) throw Error('Recording was interrupted. Please try again.')
      return dataURL(blob)
    }
  } catch (e) {
    release(stream)
    throw e
  }
}
export async function play(src: string, ended: () => void) {
  stopPlayback()
  const player = (audio = new Audio(src.startsWith('~/') ? seedAudio : src))
  player.onended = ended
  player.onerror = ended
  await player.play()
}
export function stopPlayback() {
  if (audio) {
    audio.pause()
    audio.onended = null
    audio.onerror = null
    audio = undefined
  }
}
export function media(src: string) {
  return src
}
export async function discardMedia(_src?: string) {}
export function dispose() {
  stopPlayback()
  if (recorder) {
    if (recorder.state !== 'inactive') recorder.stop()
    release(recorder.stream)
    recorder = undefined
  }
  close()
}
window.addEventListener('pagehide', dispose)
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    window.removeEventListener('pagehide', dispose)
    dispose()
  })
