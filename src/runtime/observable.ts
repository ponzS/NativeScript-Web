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
export class WrappedValue {
  constructor(readonly wrapped: unknown) {}
  static wrap(value: unknown) {
    return new WrappedValue(value)
  }
  static unwrap(value: unknown) {
    return value instanceof WrappedValue ? value.wrapped : value
  }
}
export const ChangeType = {
  Add: 'add',
  Delete: 'delete',
  Update: 'update',
  Splice: 'splice',
  Change: 'change',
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
  addEventListener(name: string, fn: Handler, ctx?: unknown, once = false) {
    this.on(name, fn, ctx, once)
  }
  removeEventListener(name: string, fn?: Handler, ctx?: unknown) {
    this.off(name, fn, ctx)
  }
  emit(eventName: string, props: Record<string, unknown> = {}) {
    const e: EventData = { ...props, eventName, object: this }
    this.notify(e)
    return e
  }
  get(key: string): any {
    return Reflect.get(this, key)
  }
  set(key: string, value: unknown) {
    const oldValue = this.get(key)
    if (!Object.is(oldValue, value)) {
      const actual = WrappedValue.unwrap(value)
      Reflect.set(this, key, actual)
      this.notifyPropertyChange(key, actual, oldValue)
    }
  }
  setProperty(name: string, value: unknown) {
    this.set(name, value)
  }
  _clearEventListeners() {
    this.listeners.clear()
  }
  _emit(name: string) {
    this.emit(name)
  }
  _createPropertyChangeData(propertyName: string, value: unknown, oldValue?: unknown): EventData {
    return { eventName: 'propertyChange', object: this, propertyName, value, oldValue }
  }
  notifyPropertyChange(propertyName: string, value: unknown, oldValue?: unknown) {
    this.emit('propertyChange', { propertyName, value, oldValue })
  }
}
export function fromObject<T extends object>(value: T) {
  return wrap(value, false)
}
export function fromObjectRecursive<T extends object>(value: T) {
  return wrap(value, true)
}
function wrap<T extends object>(
  value: T,
  recursive: boolean,
  seen = new WeakMap<object, Observable>(),
): Observable & T {
  const previous = seen.get(value)
  if (previous) return previous as Observable & T
  const result = new Observable()
  seen.set(value, result)
  for (const [key, initial] of Object.entries(value)) {
    if (key === '__proto__' || key in result) continue
    let current =
      recursive && initial && Object.getPrototypeOf(initial) === Object.prototype
        ? wrap(initial, true, seen)
        : initial
    Object.defineProperty(result, key, {
      enumerable: true,
      configurable: true,
      get: () => current,
      set(next) {
        const old = current
        current = WrappedValue.unwrap(next)
        if (!Object.is(old, next)) result.notifyPropertyChange(key, current, old)
      },
    })
  }
  const original = result.set
  result.set = function (key, next) {
    if (Object.getOwnPropertyDescriptor(this, key)?.set) Reflect.set(this, key, next)
    else original.call(this, key, next)
  }
  return result as Observable & T
}
export class ObservableArray<T = any> extends Observable implements Iterable<T> {
  static changeEvent = 'change'
  private values: T[]
  constructor(items: T[] | number | T = [], ...rest: T[]) {
    super()
    this.values = rest.length
      ? [items as T, ...rest]
      : typeof items === 'number'
        ? new Array(items)
        : Array.isArray(items)
          ? Array.from(items)
          : [items]
  }
  get length() {
    return this.values.length
  }
  set length(value: number) {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) throw RangeError('Invalid array length')
    const old = this.length
    if (value === old) return
    const removed = value < old ? this.values.slice(value) : []
    this.values.length = value
    this.emit('change', {
      action: 'splice',
      index: Math.min(old, value),
      removed,
      addedCount: Math.max(0, value - old),
    })
    this.notifyPropertyChange('length', value, old)
  }
  getItem(i: number) {
    return this.values.at(i)
  }
  setItem(index: number, item: T) {
    if (index < 0) index += this.length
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
    return new ObservableArray(this.change('splice', index, count, items))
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
    return new ObservableArray(this.values.slice(start, end))
  }
  indexOf(item: T, from?: number) {
    return this.values.indexOf(item, from)
  }
  toJSON() {
    return this.values.slice()
  }
  toString() {
    return this.values.toString()
  }
  toLocaleString() {
    return this.values.toLocaleString()
  }
  join(sep?: string) {
    return this.values.join(sep)
  }
  concat(...items: (T | T[] | ObservableArray<T>)[]) {
    return new ObservableArray(
      this.values.concat(...items.map((v) => (v instanceof ObservableArray ? v.values : v))),
    )
  }
  includes(value: T, start?: number) {
    return this.values.includes(value, start)
  }
  lastIndexOf(value: T, start = this.length - 1) {
    return this.values.lastIndexOf(value, start)
  }
  reverse() {
    this.values.reverse()
    this.reorder()
    return this
  }
  sort(fn?: (a: T, b: T) => number) {
    this.values.sort(fn)
    this.reorder()
    return this
  }
  private reorder() {
    this.emit('change', { action: 'update', index: 0, removed: [], addedCount: this.length })
  }
  private callback<U>(fn: (item: T, index: number, source: this) => U, ctx?: unknown) {
    return (item: T, index: number) => fn.call(ctx, item, index, this)
  }
  map<U>(fn: (item: T, index: number, source: this) => U, ctx?: unknown) {
    return this.values.map(this.callback(fn, ctx))
  }
  filter(fn: (item: T, index: number, source: this) => unknown, ctx?: unknown) {
    return this.values.filter(this.callback(fn, ctx))
  }
  every(fn: (item: T, index: number, source: this) => unknown, ctx?: unknown) {
    return this.values.every(this.callback(fn, ctx))
  }
  some(fn: (item: T, index: number, source: this) => unknown, ctx?: unknown) {
    return this.values.some(this.callback(fn, ctx))
  }
  find(fn: (item: T, index: number, source: this) => unknown, ctx?: unknown) {
    return this.values.find(this.callback(fn, ctx))
  }
  findIndex(fn: (item: T, index: number, source: this) => unknown, ctx?: unknown) {
    return this.values.findIndex(this.callback(fn, ctx))
  }
  forEach(fn: (item: T, index: number, source: this) => void, ctx?: unknown) {
    this.values.forEach(this.callback(fn, ctx))
  }
  reduce(fn: (acc: any, item: T, index: number, source: this) => any, initial?: any) {
    const cb = (acc: any, item: T, index: number) => fn(acc, item, index, this)
    return arguments.length > 1 ? this.values.reduce(cb, initial) : this.values.reduce(cb)
  }
  reduceRight(fn: (acc: any, item: T, index: number, source: this) => any, initial?: any) {
    const cb = (acc: any, item: T, index: number) => fn(acc, item, index, this)
    return arguments.length > 1 ? this.values.reduceRight(cb, initial) : this.values.reduceRight(cb)
  }
  [Symbol.iterator]() {
    return this.values[Symbol.iterator]()
  }
}
