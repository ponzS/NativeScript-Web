export interface EventData {
  eventName: string
  object: any
  [key: string]: any
}
type Handler = (event: EventData) => void
interface Listener {
  fn: Handler
  ctx?: unknown
  once: boolean
}
export class Observable {
  static propertyChangeEvent = 'propertyChange'
  private listeners = new Map<string, Listener[]>()
  on(names: string, fn: Handler, ctx?: unknown, once = false) {
    for (const name of names.split(',').map((n) => n.trim())) {
      const group = this.listeners.get(name) ?? []
      group.push({ fn, ctx, once })
      this.listeners.set(name, group)
    }
  }
  once(name: string, fn: Handler, ctx?: unknown) {
    this.on(name, fn, ctx, true)
  }
  off(names: string, fn?: Handler, ctx?: unknown) {
    for (const name of names.split(',').map((n) => n.trim())) {
      const next = fn
        ? this.listeners.get(name)?.filter((l) => l.fn !== fn || (ctx !== undefined && l.ctx !== ctx))
        : []
      if (next?.length) this.listeners.set(name, next)
      else this.listeners.delete(name)
    }
  }
  hasListeners(name: string) {
    return !!this.listeners.get(name)?.length
  }
  notify(event: EventData) {
    for (const l of this.listeners.get(event.eventName)?.slice() ?? []) {
      if (l.once) {
        const group = this.listeners.get(event.eventName)
        const index = group?.indexOf(l) ?? -1
        if (group && index >= 0) group.splice(index, 1)
      }
      l.fn.call(l.ctx ?? this, event)
    }
  }
  addEventListener(name: string, fn: Handler, ctx?: unknown) {
    this.on(name, fn, ctx)
  }
  removeEventListener(name: string, fn?: Handler, ctx?: unknown) {
    this.off(name, fn, ctx)
  }
  emit(eventName: string, props: Record<string, unknown> = {}) {
    const e: EventData = { ...props, eventName, object: this }
    this.notify(e)
    return e
  }
  get(key: string) {
    return Reflect.get(this, key)
  }
  set(key: string, value: unknown) {
    const oldValue = this.get(key)
    if (!Object.is(oldValue, value)) {
      Reflect.set(this, key, value)
      this.notifyPropertyChange(key, value, oldValue)
    }
  }
  notifyPropertyChange(propertyName: string, value: unknown, oldValue?: unknown) {
    this.emit('propertyChange', { propertyName, value, oldValue })
  }
}
export function fromObject<T extends object>(value: T) {
  return Object.assign(new Observable(), value)
}
export class ObservableArray<T = any> extends Observable implements Iterable<T> {
  static changeEvent = 'change'
  private values: T[]
  constructor(items: T[] | number = []) {
    super()
    this.values = typeof items === 'number' ? new Array(items) : Array.from(items)
  }
  get length() {
    return this.values.length
  }
  getItem(i: number) {
    return this.values[i]
  }
  setItem(index: number, item: T) {
    const old = this.length,
      removed = [this.values[index]]
    this.values[index] = item
    this.emit('change', { index, removed, addedCount: 1, action: 'update' })
    if (old !== this.length) this.notifyPropertyChange('length', this.length, old)
  }
  private change(action: string, index: number, count: number, items: T[]) {
    const old = this.length
    index = Math.min(old, index < 0 ? Math.max(0, old + index) : index)
    const removed = this.values.splice(index, count, ...items)
    if (removed.length || items.length)
      this.emit('change', { index, removed, addedCount: items.length, action })
    if (old !== this.length) this.notifyPropertyChange('length', this.length, old)
    return removed
  }
  splice(index: number, count = this.length, ...items: T[]) {
    return this.change('splice', index, count, items)
  }
  push(...items: T[]) {
    this.change('add', this.length, 0, items)
    return this.length
  }
  pop() {
    return this.change('delete', -1, 1, [])[0]
  }
  shift() {
    return this.change('delete', 0, 1, [])[0]
  }
  unshift(...items: T[]) {
    this.change('add', 0, 0, items)
    return this.length
  }
  slice(start?: number, end?: number) {
    return this.values.slice(start, end)
  }
  indexOf(item: T, from?: number) {
    return this.values.indexOf(item, from)
  }
  map<U>(fn: (item: T, index: number) => U) {
    return this.values.map(fn)
  }
  forEach(fn: (item: T, index: number) => void) {
    this.values.forEach(fn)
  }
  [Symbol.iterator]() {
    return this.values[Symbol.iterator]()
  }
}
