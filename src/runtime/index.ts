export * from './view.js'
export * from './support.js'
export * from './portable.js'
export * from './files.js'
export * from './network.js'
export * from './images.js'
export * from './binding.js'
export * from './helpers.js'
export * from './animation.js'
import { layout } from './helpers.js'
export { Page as PageBase } from './navigation.js'
export * from './observable.js'
export * from './controls.js'
export * from './navigation.js'
export * from './list.js'
export {
  GestureTypes,
  GestureStateTypes,
  SwipeDirection,
  TouchAction,
  GestureEvents,
  GesturesObserver,
  observe,
} from '../platform/gestures.js'
export const isAndroid = false,
  isIOS = false,
  isVisionOS = false,
  isApple = false,
  isWeb = true
export const Device = {
  os: 'Web',
  deviceType: 'Browser',
  language: navigator.language,
  manufacturer: navigator.vendor,
}
export const Screen = {
  mainScreen: {
    get widthDIPs() {
      return innerWidth
    },
    get heightDIPs() {
      return innerHeight
    },
    get widthPixels() {
      return Math.round(innerWidth * devicePixelRatio)
    },
    get heightPixels() {
      return Math.round(innerHeight * devicePixelRatio)
    },
    get scale() {
      return devicePixelRatio
    },
  },
}
export const Utils = {
  layout,
  isMainThread: () => true,
  dispatchToMainThread: queueMicrotask,
  dispatchToUIThread: queueMicrotask,
  queueMacrotask: (fn: () => void) => setTimeout(fn, 0),
  openUrl(url: string) {
    const u = new URL(url, document.baseURI)
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol)) return false
    window.open(u.href, '_blank', 'noopener,noreferrer')
    return true
  },
}
const prefix = 'ns-settings:'
export function setString(key: string, value: string) {
  localStorage.setItem(prefix + key, String(value))
}
export function getString(key: string, fallback?: string) {
  return localStorage.getItem(prefix + key) ?? fallback
}
export function setBoolean(key: string, value: boolean) {
  setString(key, String(value))
}
export function getBoolean(key: string, fallback?: boolean) {
  return hasKey(key) ? getString(key) === 'true' : fallback
}
export function setNumber(key: string, value: number) {
  setString(key, String(value))
}
export function getNumber(key: string, fallback?: number) {
  return hasKey(key) ? Number(getString(key)) : fallback
}
export function hasKey(key: string) {
  return localStorage.getItem(prefix + key) != null
}
export function remove(key: string) {
  localStorage.removeItem(prefix + key)
}
export function getAllKeys() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length))
}
export function clear() {
  getAllKeys().forEach(remove)
}
export const flush = () => true
export const ApplicationSettings = {
  flush,
  setString,
  getString,
  setBoolean,
  getBoolean,
  setNumber,
  getNumber,
  hasKey,
  remove,
  getAllKeys,
  clear,
}

export const DialogStrings = {
  STRING: 'string',
  PROMPT: 'Prompt',
  CONFIRM: 'Confirm',
  ALERT: 'Alert',
  LOGIN: 'Login',
  OK: 'OK',
  CANCEL: 'Cancel',
}
export const inputType = {
  text: 'text',
  number: 'number',
  phone: 'phone',
  decimal: 'decimal',
  email: 'email',
  password: 'password',
}
export const capitalizationType = { none: 'none', all: 'all', sentences: 'sentences', words: 'words' }
type Options = {
  inputType?: string
  capitalizationType?: string
  title?: string
  message?: string
  okButtonText?: string
  cancelButtonText?: string
  neutralButtonText?: string
  defaultText?: string
  actions?: string[]
  userName?: string
  password?: string
}
function show(kind: string, options: string | Options) {
  const o = typeof options === 'string' ? { message: options } : options
  const modal = document.createElement('dialog')
  const form = document.createElement('form')
  form.method = 'dialog'
  modal.append(form)
  for (const [tag, text] of [
    ['h2', o.title],
    ['p', o.message],
  ])
    if (text) {
      const el = document.createElement(tag!)
      el.textContent = text
      form.append(el)
    }
  const fields: HTMLInputElement[] = []
  function field(name: string, value = '', type = 'text') {
    const input = document.createElement('input')
    input.placeholder = name
    input.setAttribute('aria-label', name)
    input.type = type
    input.value = value
    form.append(input)
    fields.push(input)
  }
  if (kind === 'prompt') {
    field(
      'Text',
      o.defaultText,
      o.inputType === 'phone' ? 'tel' : o.inputType === 'decimal' ? 'text' : o.inputType,
    )
    if (o.inputType === 'decimal') fields[0].inputMode = 'decimal'
    if (o.capitalizationType)
      fields[0].autocapitalize = o.capitalizationType === 'all' ? 'characters' : o.capitalizationType
  }
  if (kind === 'login') {
    field('Username', o.userName)
    field('Password', o.password, 'password')
  }
  const add = (text: string, key: string) => {
    const b = document.createElement('button')
    b.value = key
    b.textContent = text
    form.append(b)
  }
  if (kind === 'action') o.actions?.forEach((a, i) => add(a, String(i)))
  else add(o.okButtonText ?? 'OK', 'ok')
  if (o.neutralButtonText) add(o.neutralButtonText, 'neutral')
  if (kind !== 'alert') add(o.cancelButtonText ?? 'Cancel', 'cancel')
  return new Promise<any>((resolve) => {
    modal.onclose = () => {
      const key = modal.returnValue
      modal.remove()
      const result = key === 'neutral' ? undefined : key === 'ok'
      switch (kind) {
        case 'action':
          resolve(key && key !== 'cancel' ? o.actions?.[Number(key)] : o.cancelButtonText)
          break
        case 'prompt':
          resolve({ result, text: fields[0].value })
          break
        case 'login':
          resolve({ result, userName: fields[0].value, password: fields[1].value })
          break
        case 'confirm':
          resolve(result)
          break
        default:
          resolve(undefined)
      }
    }
    document.querySelector('.ns-root')!.append(modal)
    modal.showModal()
  })
}
export const alert = (opts: string | Options) => show('alert', opts)
export const confirm = (opts: string | Options) => show('confirm', opts)
export const prompt = (opts: string | Options, defaultText?: string) =>
  show('prompt', typeof opts === 'string' ? { message: opts, defaultText } : opts)
export const login = (opts: string | Options) => show('login', opts)
export const action = (opts: string | Options, cancelButtonText?: string, actions?: string[]) =>
  show('action', typeof opts === 'string' ? { message: opts, cancelButtonText, actions } : opts)
export const Dialogs = { alert, confirm, prompt, login, action }
