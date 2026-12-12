import type { View } from './view.js'
import type { EventData } from './observable.js'
export interface BindingOptions {
  sourceProperty: string
  targetProperty: string
  twoWay?: boolean
  expression?: string
}
function key(name: string) {
  if (!name || ['__proto__', 'prototype', 'constructor'].includes(name))
    throw Error('Invalid binding path: ' + name)
  return name
}
export class Binding {
  private source: any
  private unsub: (() => void)[] = []
  private syncing = false
  private path: string[]
  private target: View
  private options: BindingOptions
  constructor(target: View, options: BindingOptions) {
    if (options.expression)
      throw Error(
        'NSWEB_UNSUPPORTED_API: use a computed property or a .web.ts adapter for binding expressions',
      )
    this.target = target
    this.options = options
    key(options.targetProperty)
    this.path = options.sourceProperty === '$value' ? [] : options.sourceProperty.split('.').map(key)
  }
  bind(source: unknown) {
    this.unbind()
    this.source = source
    this.refresh()
    if (this.options.twoWay) this.target.on(this.options.targetProperty + 'Change', this.write)
  }
  private write = (e: EventData) => {
    if (this.syncing || !this.path.length) return
    let owner = this.source
    for (const prop of this.path.slice(0, -1)) owner = owner?.[prop]
    if (owner == null) return
    const prop = this.path.at(-1)!
    if (typeof owner.set === 'function') owner.set(prop, e.value)
    else owner[prop] = e.value
  }
  private refresh() {
    this.detach()
    let value = this.source
    for (const prop of this.path) {
      if (value == null) break
      const parent = value
      if (typeof parent.on === 'function' && typeof parent.off === 'function') {
        const changed = (e: EventData) => {
          if (e.propertyName === prop) this.refresh()
        }
        parent.on('propertyChange', changed)
        this.unsub.push(() => parent.off('propertyChange', changed))
      }
      value = typeof parent.get === 'function' ? parent.get(prop) : parent[prop]
    }
    this.syncing = true
    try {
      this.target[this.options.targetProperty] = value
    } finally {
      this.syncing = false
    }
  }
  private detach() {
    for (const stop of this.unsub) stop()
    this.unsub = []
  }
  unbind() {
    this.detach()
    this.source = undefined
    this.target.off(this.options.targetProperty + 'Change', this.write)
  }
  clearBinding() {
    this.unbind()
  }
  clearSource() {
    this.unbind()
  }
}
