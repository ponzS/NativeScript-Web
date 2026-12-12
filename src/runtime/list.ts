import { View } from './view.js'
import { Label } from './controls.js'
import { ObservableArray } from './observable.js'

type Items = any[] | ObservableArray
type ListItems = Items | Pick<ObservableArray, 'length' | 'getItem' | 'on' | 'off'>

/** Keep the same pool of NativeScript views while moving the window of visible rows. */
export class ListView extends View {
  private source: ListItems = []
  private space = document.createElement('div')
  private pool: View[] = []
  static itemLoadingEvent = 'itemLoading'
  static itemTapEvent = 'itemTap'
  static loadMoreItemsEvent = 'loadMoreItems'
  private first = -1
  private visibleCount = 0
  private notifiedEnd = -1
  private requestedIndex?: number
  private scheduled = 0
  private resize = new ResizeObserver(() => this.refresh())
  private changed = () => this.refresh()
  constructor() {
    super()
    this.element.append(this.space)
    this.space.setAttribute('data-ns-list-space', '')
    this.element.addEventListener('scroll', () => this.schedule())
  }
  set items(value: ListItems) {
    if (!Array.isArray(this.source)) this.source.off('change', this.changed)
    if (value !== this.source) this.notifiedEnd = -1
    this.source = value ?? []
    if (this.isLoaded && !Array.isArray(this.source)) this.source.on('change', this.changed)
    this.refresh()
  }
  get items() {
    return this.source
  }
  private get size() {
    return Number(this.rowHeight) > 0 ? Number(this.rowHeight) : 48
  }
  scrollToIndex(index: number) {
    this.requestedIndex = index
    this.schedule()
  }
  scrollToIndexAnimated(index: number) {
    this.element.scrollTo({ top: index * this.size, behavior: 'smooth' })
  }
  override load() {
    if (this.isLoaded) return
    super.load()
    if (!Array.isArray(this.source)) this.source.on('change', this.changed)
    this.resize.observe(this.element)
    this.refresh()
  }
  override unload() {
    this.resize.disconnect()
    cancelAnimationFrame(this.scheduled)
    this.scheduled = 0
    if (!Array.isArray(this.source)) this.source.off('change', this.changed)
    for (const cell of this.pool) cell.unload()
    super.unload()
  }
  override dispose() {
    super.dispose()
    for (const cell of this.pool) {
      cell.dispose()
      cell.parent = undefined
      cell.element.remove()
    }
    this.pool = []
  }
  override update(key: string, v: any) {
    if (key === 'rowHeight') this.refresh()
    else super.update(key, v)
  }
  refresh() {
    this.first = -1
    this.schedule()
  }
  private schedule() {
    if (!this.isLoaded || this.scheduled) return
    this.scheduled = requestAnimationFrame(() => {
      this.scheduled = 0
      this.renderWindow()
    })
  }
  private renderWindow() {
    const height = this.size,
      total = this.source.length
    const viewport = this.element.clientHeight
    if (this.first < 0) this.space.style.setProperty('--ns-list-height', total * height + 'px')
    if (this.requestedIndex != null) {
      this.element.scrollTop = this.requestedIndex * height
      this.requestedIndex = undefined
    }
    const offset = Math.min(this.element.scrollTop, Math.max(0, total * height - viewport))
    // Keep the window full at both ends so small scrolls only rebind entering rows.
    const count = Math.min(Math.ceil(viewport / height) + 9, total)
    const start = Math.max(0, Math.min(total - count, Math.floor(offset / height) - 4))
    if (start === this.first && count === this.visibleCount) return
    const delta = start - this.first
    const overlap = this.first >= 0 && count === this.visibleCount && Math.abs(delta) < count
    this.first = start
    this.visibleCount = count
    if (overlap) {
      if (delta > 0) this.pool.splice(count - delta, 0, ...this.pool.splice(0, delta))
      else this.pool.unshift(...this.pool.splice(count + delta, -delta))
    }
    for (let i = 0; i < Math.max(this.pool.length, count); i++) {
      const reused = this.pool[i]
      if (i >= count) {
        reused?.unload()
        reused?.element.remove()
        continue
      }
      if (overlap && i + delta >= 0 && i + delta < count) continue
      const index = start + i
      const item = Array.isArray(this.source) ? this.source[index] : this.source.getItem(index)
      const loaded = this.hasListeners('itemLoading')
        ? this.emit('itemLoading', { index, view: reused, item }).view
        : undefined
      const cell: View = loaded ?? reused ?? new Label()
      if (!loaded) cell.text = String(item)
      if (reused !== cell) {
        if (reused) {
          reused.dispose()
          reused.parent = undefined
          reused.element.remove()
        }
        this.pool[i] = cell
        cell.parent = this
      }
      const el = cell.element
      el.style.setProperty('--ns-row-top', index * height + 'px')
      el.style.setProperty('--ns-row-height', height + 'px')
      el.onclick = () => this.emit('itemTap', { index, view: cell, item })
      if (overlap && delta < 0) this.space.insertBefore(el, this.pool[-delta].element)
      else if (overlap) this.space.append(el)
      else if (el !== this.space.children[i]) this.space.insertBefore(el, this.space.children[i] ?? null)
      cell.load()
    }
    if (start + count < total) this.notifiedEnd = -1
    else if (total && total !== this.notifiedEnd) {
      this.notifiedEnd = total
      this.emit('loadMoreItems')
    }
  }
}
export class Repeater extends View {
  private data: Items = []
  get items() {
    return this.data
  }
  private changed = () => this.refresh()
  set items(value: Items) {
    if (this.data instanceof ObservableArray) this.data.off('change', this.changed)
    this.data = value ?? []
    if (this.isLoaded && this.data instanceof ObservableArray) this.data.on('change', this.changed)
    this.refresh()
  }
  override load() {
    if (this.isLoaded) return
    if (this.data instanceof ObservableArray) {
      this.data.on('change', this.changed)
      this.refresh()
    }
    super.load()
  }
  override unload() {
    if (this.data instanceof ObservableArray) this.data.off('change', this.changed)
    super.unload()
  }
  refresh() {
    for (const child of this.children.slice()) this.removeChild(child)
    for (const item of this.data) {
      const label = new Label()
      label.text = String(item)
      this.addChild(label)
    }
  }
}
