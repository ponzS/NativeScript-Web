import { View, GridLayout, viewFor, bool } from './view.js'
import { viewTypes } from '../styles/values.js'
import type { Observable, EventData } from './observable.js'

export const platformNames = { ios: 'iOS', android: 'Android', web: 'Web' }
export const AccessibilityEvents = {
  accessibilityBlurEvent: 'accessibilityBlur',
  accessibilityFocusEvent: 'accessibilityFocus',
  accessibilityFocusChangedEvent: 'accessibilityFocusChanged',
  accessibilityPerformEscapeEvent: 'accessibilityPerformEscape',
}
export const ios = undefined,
  android = undefined
export const booleanConverter = bool
export const getCurrentFontScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
export const sanitizeModuleName = (name: string, removeExtension = true) => {
  const clean = name.trim().replace(/^(?:~\/?|\/)/, '')
  return removeExtension ? clean.replace(/\.(?:js|mjs|ts|xml|html|css|scss)$/i, '') : clean
}
export function getTransformedText(text: string, mode: string) {
  switch (mode) {
    case 'uppercase':
      return text.toLocaleUpperCase()
    case 'lowercase':
      return text.toLocaleLowerCase()
    case 'capitalize':
      return text.replace(/(^|\s)\p{L}/gu, (s) => s.toLocaleUpperCase())
    default:
      return text
  }
}
export enum NavigationType {
  back,
  forward,
  replace,
}
export { View as ContainerView, View as CustomLayoutView }
export function getViewById(view: View, id: string) {
  return view.getViewById(id)
}
export function getAncestor(view: View, type: string | Function) {
  for (let node = view.parent; node; node = node.parent)
    if (typeof type === 'string' ? node.typeName === type : node instanceof type) return node
}
export function eachDescendant(view: View, callback: (child: View) => boolean) {
  view.eachChild((child) => {
    if (callback(child) !== false) eachDescendant(child, callback)
  })
}
function selectorFor(selector: string) {
  return viewTypes.has(selector) ? `[data-ns="${selector}"]` : selector
}
export function querySelectorAll(view: View, selector: string) {
  return Array.from(view.element.querySelectorAll<HTMLElement>(selectorFor(selector)), viewFor).filter(
    Boolean,
  )
}
const styleTags = new Map<unknown, Set<HTMLStyleElement>>()
export function addTaggedAdditionalCSS(css: string, tag?: unknown) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  if (tag != null) {
    const entries = styleTags.get(tag) ?? new Set<HTMLStyleElement>()
    entries.add(style)
    styleTags.set(tag, entries)
  }
}
export function removeTaggedAdditionalCSS(tag: unknown) {
  styleTags.get(tag)?.forEach((style) => style.remove())
  styleTags.delete(tag)
}
export const CSSHelper = {
  createSelector(selector: string) {
    const css = selectorFor(selector)
    return { match: (view: View) => view.element?.matches(css) ?? false }
  },
}
// Keep native-only surface content accessible. Never claim a UIKit effect on the Web.
export class LiquidGlass extends GridLayout {}
export class LiquidGlassContainer extends GridLayout {}
export class SplitView extends GridLayout {
  constructor() {
    super()
    this.columns = '*,2*'
  }
  set master(view: View) {
    this.setPane(0, view)
  }
  get master() {
    return this.getChildAt(0)
  }
  set detail(view: View) {
    this.setPane(1, view)
  }
  get detail() {
    return this.getChildAt(1)
  }
  private setPane(column: number, view: View) {
    const old = this.getChildAt(column)
    if (old) this.removeChild(old)
    if (view) {
      view.col = column
      this.insertChild(view, column)
    }
  }
}
type Handler = (e: EventData) => void
interface WeakListener {
  name: string
  target: WeakRef<object>
  fn: Handler
  invoke: Handler
}
const weak = new WeakMap<Observable, Set<WeakListener>>()
export function addWeakEventListener(source: Observable, name: string, fn: Handler, target: object) {
  const entries = weak.get(source) ?? new Set<WeakListener>()
  weak.set(source, entries)
  const ref = new WeakRef(target)
  const record: WeakListener = {
    name,
    target: ref,
    fn,
    invoke(event) {
      const owner = ref.deref()
      if (owner) fn.call(owner, event)
      else {
        source.off(name, record.invoke)
        entries.delete(record)
      }
    },
  }
  entries.add(record)
  source.on(name, record.invoke)
}
export function removeWeakEventListener(source: Observable, name: string, fn: Handler, target: object) {
  const entries = weak.get(source)
  entries?.forEach((item) => {
    if (item.name === name && item.fn === fn && item.target.deref() === target) {
      source.off(name, item.invoke)
      entries.delete(item)
    }
  })
}
