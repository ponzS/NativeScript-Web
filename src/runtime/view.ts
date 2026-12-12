import { Observable } from './observable.js'
import { Binding, type BindingOptions } from './binding.js'
import { bindPointer, needsPointer, GestureTypes } from '../platform/gestures.js'
import { cssValue, tracks, viewTypes } from '../styles/values.js'

const styleKeys = new Set(
  'color background backgroundColor backgroundImage backgroundSize font fontFamily fontSize fontWeight fontStyle lineHeight letterSpacing textAlignment textAlign textDecoration textTransform whiteSpace textWrap opacity boxShadow width height minWidth minHeight maxWidth maxHeight margin marginTop marginRight marginBottom marginLeft padding paddingTop paddingRight paddingBottom paddingLeft borderWidth borderColor borderRadius borderTopWidth borderBottomWidth borderLeftWidth borderRightWidth borderTopColor borderBottomColor borderLeftColor borderRightColor borderTopLeftRadius borderTopRightRadius borderBottomLeftRadius borderBottomRightRadius horizontalAlignment verticalAlignment horizontalAlign verticalAlign left top zIndex flexGrow flexShrink flexBasis order flexDirection flexWrap alignItems alignContent alignSelf justifyContent gap rowGap columnGap'.split(
    ' ',
  ),
)
const flags = new Set([
  'textWrap',
  'isEnabled',
  'isUserInteractionEnabled',
  'editable',
  'secure',
  'checked',
  'busy',
  'actionBarHidden',
  'isSelected',
  'isScrollEnabled',
  'stretchLastChild',
  'autocorrect',
  'accessible',
  'accessibilityHidden',
])
const propertyKeys = new Set(
  'class className id text hint html src stretch orientation rows columns row col column rowSpan colSpan columnSpan dock title value maxValue minValue selectedIndex accessibilityLabel accessibilityHint accessibilityRole accessibilityIdentifier automationText visibility keyboardType autocapitalizationType updateTextTrigger returnKeyType maxLength date time minDate maxDate year month day hour minute rowHeight icon url translateX translateY scaleX scaleY rotate'.split(
    ' ',
  ),
)
const defaults: Record<string, unknown> = {
  text: '',
  visibility: 'visible',
  isEnabled: true,
  isUserInteractionEnabled: true,
  checked: false,
  busy: false,
  editable: true,
  secure: false,
  textWrap: false,
  actionBarHidden: false,
  autocorrect: true,
  stretchLastChild: true,
  isScrollEnabled: true,
  selectedIndex: 0,
  value: 0,
  minValue: 0,
  maxValue: 100,
  row: 0,
  col: 0,
  rowSpan: 1,
  colSpan: 1,
  orientation: 'vertical',
}
export function bool(v: unknown) {
  return v !== false && v !== 'false' && v != null && v !== 0
}
export const kebabToCamel = (s: string) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
import { unsetValue } from '@nativescript/core/ui/core/properties/property-shared.js'
import { Animation, type AnimationOptions } from './animation.js'
export { unsetValue }
export const _rootModalViews: View[] = []
const views = new WeakMap<HTMLElement, View>()
export const viewFor = (el: HTMLElement) => views.get(el)
export class View extends Observable {
  [property: string]: any
  static layoutChangedEvent = 'layoutChanged'
  static shownModallyEvent = 'shownModally'
  static closedModallyEvent = 'closedModally'
  static loadedEvent = 'loaded'
  static unloadedEvent = 'unloaded'
  static disposeNativeViewEvent = 'disposeNativeView'
  static tapEvent = 'tap'
  static focusEvent = 'focus'
  static blurEvent = 'blur'
  readonly element: HTMLElement
  readonly typeName: string
  readonly children: View[] = []
  parent?: View
  isLoaded = false
  private values = Object.create(null)
  private styles: Record<string, any>
  constructor(tag = 'div') {
    super()
    let proto = Object.getPrototypeOf(this)
    while (!viewTypes.has(proto.constructor.name) && proto !== View.prototype)
      proto = Object.getPrototypeOf(proto)
    this.typeName = proto.constructor.name
    const element = (this.element = document.createElement(tag))
    element.dataset.ns = this.typeName
    // NativeScript Vue writes both dynamic attributes and scoped-style IDs directly on a View.
    const self = new Proxy(this, {
      set(target, key, value, receiver) {
        if (typeof key === 'string') {
          if (key.startsWith('data-v-')) {
            element.setAttribute(key, '')
            return true
          }
          const prop = kebabToCamel(key)
          if (styleKeys.has(prop) || propertyKeys.has(prop) || flags.has(prop)) {
            receiver.assign(prop, value)
            return true
          }
        }
        return Reflect.set(target, key, value, receiver)
      },
      get(target, key, receiver) {
        if (typeof key === 'string' && !(key in target)) {
          const prop = kebabToCamel(key)
          return target.values[prop] ?? defaults[prop]
        }
        return Reflect.get(target, key, receiver)
      },
    })
    views.set(element, self)
    this.styles = new Proxy(Object.create(null), {
      get: (_, key) => self.values[kebabToCamel(String(key))],
      set: (_, key, value) => {
        self.assign(kebabToCamel(String(key)), value, true)
        return true
      },
    })
    element.addEventListener('click', (e) => {
      if (self.isEnabled && self.isUserInteractionEnabled)
        self.emit('tap', { event: e, view: self, type: GestureTypes.tap })
    })
    element.addEventListener('focus', () => self.emit('focus'))
    element.addEventListener('blur', () => self.emit('blur'))
    return self
  }
  // DOMiNATIVE and other View subclasses can use super.className, which bypasses the instance Proxy.
  get className(): string {
    return this.element.className
  }
  set className(value: string) {
    this.assign('className', value)
  }
  get nativeView() {
    return this.element
  }
  get style() {
    return this.styles
  }
  set style(value: Record<string, unknown> | string) {
    if (typeof value === 'string') {
      const css = document.createElement('div').style
      css.cssText = value
      for (const p of css) this.styles[p] = css.getPropertyValue(p)
    } else Object.assign(this.styles, value)
  }
  override set(key: string, value: unknown) {
    const prop = kebabToCamel(key)
    if (styleKeys.has(prop) || propertyKeys.has(prop) || flags.has(prop)) this.assign(prop, value)
    else super.set(key, value)
  }
  private assign(key: string, value: any, style = false) {
    if (value === unsetValue) value = undefined
    if (flags.has(key) && value != null) value = bool(value)
    const oldValue = this.values[key] ?? defaults[key]
    if (Object.is(this.values[key], value) && value !== undefined) return
    if (value == null) delete this.values[key]
    else this.values[key] = value
    const next = value ?? defaults[key]
    if (styleKeys.has(key) || (style && !propertyKeys.has(key))) {
      const [name, v] = cssValue(key, value)
      this.element.style.setProperty(name, v)
      if (/^(horizontal|vertical)Align(ment)?$/.test(key)) {
        this.element.style.setProperty(key.startsWith('horizontal') ? '--ns-horizontal' : '--ns-vertical', v)
      }
    } else this.update(key, next)
    if (!Object.is(oldValue, next)) {
      this.emit(key + 'Change', { value: next, oldValue, propertyName: key })
      this.notifyPropertyChange(key, next, oldValue)
    }
  }
  protected update(key: string, v: any) {
    const el = this.element
    const str = String(v ?? '')
    switch (key) {
      case 'class':
      case 'className':
        el.className = str
        break
      case 'id':
        el.id = str
        break
      case 'text':
        // Vue emits empty text anchors around fragments. They must not erase layout children.
        if (el.matches('button,span') && !this.children.length) el.textContent = str
        break
      case 'automationText':
      case 'accessibilityLabel':
        el.setAttribute('aria-label', str)
        break
      case 'accessibilityIdentifier':
        if (str) el.dataset.testid = str
        else delete el.dataset.testid
        break
      case 'accessibilityHidden':
        if (v) el.setAttribute('aria-hidden', 'true')
        else el.removeAttribute('aria-hidden')
        break
      case 'accessibilityRole': {
        const roles: Record<string, string> = {
          header: 'heading',
          image: 'img',
          imageButton: 'button',
          adjustable: 'slider',
        }
        if (str) el.setAttribute('role', roles[str] ?? str)
        else el.removeAttribute('role')
        break
      }
      case 'accessibilityHint':
        el.title = str
        break
      case 'visibility':
        el.hidden = v === 'collapse' || v === 'collapsed'
        el.style.visibility = v === 'hidden' ? 'hidden' : ''
        break
      case 'isEnabled':
        el.toggleAttribute('disabled', !v)
        el.setAttribute('aria-disabled', String(!v))
        el.inert = !v || !this.isUserInteractionEnabled
        break
      case 'isUserInteractionEnabled':
        el.inert = !v || !this.isEnabled
        break
      case 'orientation':
        el.dataset.orientation = str
        break
      case 'rows':
        el.style.gridTemplateRows = tracks(str)
        break
      case 'columns':
        el.style.gridTemplateColumns = tracks(str)
        break
      case 'row':
      case 'rowSpan':
        el.style.gridRow = `${Number(this.row) + 1} / span ${this.rowSpan}`
        break
      case 'col':
      case 'column':
      case 'colSpan':
      case 'columnSpan':
        el.style.gridColumn = `${Number(this.column ?? this.col) + 1} / span ${this.columnSpan ?? this.colSpan}`
        break
      case 'dock':
        this.parent?.layoutChildren()
        break
      case 'stretchLastChild':
        this.layoutChildren()
        break
      case 'translateX':
      case 'translateY':
      case 'scaleX':
      case 'scaleY':
      case 'rotate':
        el.style.transform = `translate(${this.translateX ?? 0}px,${this.translateY ?? 0}px) rotate(${this.rotate ?? 0}deg) scale(${this.scaleX ?? 1},${this.scaleY ?? 1})`
        break
    }
  }
  private pointer?: AbortController
  private tapKeyHandler?: (e: KeyboardEvent) => void
  private sizeObserver?: ResizeObserver
  private syncListeners() {
    if (this.isLoaded && needsPointer(this)) this.pointer ??= bindPointer(this)
    else {
      this.pointer?.abort()
      this.pointer = undefined
    }
    if (this.isLoaded && this.hasListeners('layoutChanged')) {
      if (!this.sizeObserver) {
        this.sizeObserver = new ResizeObserver(() => this.emit('layoutChanged'))
        this.sizeObserver.observe(this.element)
      }
    } else {
      this.sizeObserver?.disconnect()
      this.sizeObserver = undefined
    }
  }
  override off(name: string, fn?: (e: any) => void, ctx?: unknown) {
    super.off(name, fn, ctx)
    this.syncListeners()
    if (!this.hasListeners('tap') && this.tapKeyHandler) {
      this.element.removeEventListener('keydown', this.tapKeyHandler)
      this.tapKeyHandler = undefined
      if (!this.accessibilityRole) this.element.removeAttribute('role')
      this.element.removeAttribute('tabindex')
    }
  }
  override on(name: string, fn: (e: any) => void, ctx?: unknown, once = false) {
    if (
      name === 'tap' &&
      !this.hasListeners('tap') &&
      !this.element.matches('button,input,textarea,select')
    ) {
      if (!this.accessibilityRole) this.element.setAttribute('role', 'button')
      this.element.tabIndex = 0
      this.tapKeyHandler = (e) => {
        if (e.target === this.element && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          this.element.click()
        }
      }
      this.element.addEventListener('keydown', this.tapKeyHandler)
    }
    super.on(name, fn, ctx, once)
    if (this.isLoaded) this.syncListeners()
  }
  private context?: unknown
  private bindings?: Map<string, { binding: Binding; inherited: boolean }>
  get bindingContext(): unknown {
    return this.context === undefined ? this.parent?.bindingContext : this.context
  }
  set bindingContext(context: unknown) {
    const old = this.bindingContext
    this.context = context
    this.updateContext(old)
  }
  private updateContext(old: unknown) {
    const value = this.bindingContext
    if (Object.is(old, value)) return
    this.bindings?.forEach((record) => {
      if (record.inherited) record.binding.bind(value)
    })
    this.emit('bindingContextChange', { value, oldValue: old, propertyName: 'bindingContext' })
    for (const child of this.children) if (child.context === undefined) child.updateContext(old)
  }
  bind(options: BindingOptions, source?: unknown) {
    this.unbind(options.targetProperty)
    const binding = new Binding(this, options)
    this.bindings ??= new Map()
    this.bindings.set(options.targetProperty, { binding, inherited: source === undefined })
    binding.bind(source === undefined ? this.bindingContext : source)
  }
  unbind(property: string) {
    this.bindings?.get(property)?.binding.unbind()
    this.bindings?.delete(property)
  }
  get page(): View | undefined {
    return this.typeName === 'Page' ? this : this.parent?.page
  }
  get content() {
    return this.children[0] ?? null
  }
  set content(child: View | null) {
    if (child === this.content) return
    if (this.content) this.removeChild(this.content)
    if (child) this.addChild(child)
  }
  addChild(child: View) {
    this.insertChild(child, this.children.length)
  }
  insertChild(child: View, i: number) {
    child.parent?.removeChild(child)
    this.element.insertBefore(child.element, this.children[i]?.element ?? null)
    this.children.splice(i, 0, child)
    child.parent = this
    if (child.context === undefined && this.bindingContext !== undefined) child.updateContext(undefined)
    this.layoutChildren()
    if (this.isLoaded) child.load()
  }
  removeChild(child: View) {
    const i = this.children.indexOf(child)
    if (i < 0) return
    child.unload()
    this.children.splice(i, 1)
    child.parent = undefined
    if (child.context === undefined && this.bindingContext !== undefined)
      child.updateContext(this.bindingContext)
    child.element.remove()
    this.layoutChildren()
  }
  _addChildFromBuilder(_name: string, child: View) {
    this.addChild(child)
  }
  _removeView(child: View) {
    this.removeChild(child)
  }
  getChildAt(i: number) {
    return this.children[i]
  }
  getChildrenCount() {
    return this.children.length
  }
  eachChild(fn: (child: View) => boolean | void) {
    for (const child of this.children) if (fn(child) === false) return
  }
  getViewById(id: string): View | undefined {
    if (this.id === id) return this
    for (const child of this.children) {
      const result = child.getViewById(id)
      if (result) return result
    }
  }
  load() {
    if (this.isLoaded) return
    this.isLoaded = true
    this.syncListeners()
    this.emit('loaded')
    for (const child of this.children) child.load()
  }
  unload() {
    if (!this.isLoaded) return
    this.isLoaded = false
    this.syncListeners()
    for (const child of this.children) child.unload()
    this.emit('unloaded')
  }
  dispose() {
    this.modal?.closeModal()
    this.bindings?.forEach((record) => record.binding.unbind())
    this.bindings?.clear()
    this.unload()
    for (const child of this.children) child.dispose()
    this.emit('disposeNativeView')
  }
  layoutChildren() {}
  _onCssStateChange() {
    this.emit('layoutChanged')
  }
  getLocationInWindow() {
    const { left: x, top: y } = this.element.getBoundingClientRect()
    return { x, y }
  }
  getLocationOnScreen() {
    const point = this.getLocationInWindow()
    return { x: point.x + window.screenX, y: point.y + window.screenY }
  }
  getLocationRelativeTo(other: View) {
    const a = this.getLocationInWindow(),
      b = other.getLocationInWindow()
    return { x: a.x - b.x, y: a.y - b.y }
  }
  getActualSize() {
    return { width: this.element.offsetWidth, height: this.element.offsetHeight }
  }
  focus() {
    this.element.focus()
    return document.activeElement === this.element
  }
  dismissSoftInput() {
    this.element.blur()
  }
  requestLayout() {
    this.layoutChildren()
  }
  createAnimation(opts: AnimationOptions) {
    return new Animation([{ ...opts, target: this }])
  }
  animate(opts: AnimationOptions) {
    return this.createAnimation(opts).play()
  }
  modal?: View
  showModal(view: View, opts: any = {}) {
    if (this.modal || view._modalParent) throw Error('A modal is already open on this view.')
    this.modal = view
    _rootModalViews.push(view)
    const dialog = document.createElement('dialog')
    if (opts.fullscreen) dialog.dataset.fullscreen = ''
    dialog.append(view.element)
    document.querySelector('.ns-root')!.append(dialog)
    view._modalParent = this
    view._modalAnimatedOptions = opts
    view.closeModal = (...args: any[]) => {
      if (this.modal !== view) return
      this.modal = undefined
      _rootModalViews.splice(_rootModalViews.indexOf(view), 1)
      view._modalParent = undefined
      view.dispose()
      dialog.close()
      dialog.remove()
      view.emit('closedModally')
      opts.closeCallback?.(...args)
    }
    dialog.oncancel = (e) => {
      e.preventDefault()
      view.closeModal()
    }
    dialog.showModal()
    view.load()
    view.emit('shownModally', { context: opts.context, closeCallback: view.closeModal })
  }
}
export { View as ViewBase }
export class LayoutBase extends View {
  removeChildren() {
    for (const child of this.children.slice()) this.removeChild(child)
  }
  getChildIndex(view: View) {
    return this.children.indexOf(view)
  }
  eachLayoutChild(fn: (view: View, first: boolean, last: boolean) => void) {
    const visible = this.children.filter((v) => v.visibility !== 'collapse')
    visible.forEach((v, i) => fn(v, i === 0, i === visible.length - 1))
  }
}
export class StackLayout extends LayoutBase {}
export const GridUnitType = {
  auto: 'auto',
  pixel: 'pixel',
  star: 'star',
  parse(value: string) {
    if (!['auto', 'pixel', 'star'].includes(value)) throw Error('Unknown GridUnitType: ' + value)
    return value
  },
}
export class ItemSpec {
  actualLength = 0
  value: number
  gridUnitType: string
  constructor(value = 1, type = 'star') {
    this.value = value
    this.gridUnitType = GridUnitType.parse(type)
  }
  get isAuto() {
    return this.gridUnitType === 'auto'
  }
  get isStar() {
    return this.gridUnitType === 'star'
  }
  get isAbsolute() {
    return this.gridUnitType === 'pixel'
  }
  toString() {
    return this.isAuto
      ? 'auto'
      : this.isStar
        ? this.value === 1
          ? '*'
          : this.value + '*'
        : String(this.value)
  }
  static parse(text: string) {
    return text
      .trim()
      .split(/[,\s]+/)
      .filter(Boolean)
      .map((v) =>
        v === 'auto'
          ? new ItemSpec(1, 'auto')
          : v.endsWith('*')
            ? new ItemSpec(Number(v.slice(0, -1) || 1), 'star')
            : new ItemSpec(Number(v), 'pixel'),
      )
  }
}
export class GridLayout extends LayoutBase {
  private specs: { rows: ItemSpec[]; columns: ItemSpec[] } = { rows: [], columns: [] }
  private readSpecs(axis: 'rows' | 'columns') {
    const text = this[axis] ?? ''
    if (this.specs[axis].join(',') !== text) this.specs[axis] = ItemSpec.parse(text)
    const tracks = getComputedStyle(this.element)[
      axis === 'rows' ? 'gridTemplateRows' : 'gridTemplateColumns'
    ].split(' ')
    return this.specs[axis].map((spec, index) => {
      spec.actualLength = parseFloat(tracks[index]) || 0
      return spec
    })
  }
  getRows() {
    return this.readSpecs('rows')
  }
  getColumns() {
    return this.readSpecs('columns')
  }
  private writeSpecs(axis: 'rows' | 'columns', specs: ItemSpec[]) {
    this.specs[axis] = specs
    this[axis] = specs.join(',')
  }
  addRow(spec: ItemSpec) {
    this.writeSpecs('rows', [...this.getRows(), spec])
  }
  addColumn(spec: ItemSpec) {
    this.writeSpecs('columns', [...this.getColumns(), spec])
  }
  removeRow(spec: ItemSpec) {
    this.writeSpecs(
      'rows',
      this.getRows().filter((row) => row !== spec),
    )
  }
  removeColumn(spec: ItemSpec) {
    this.writeSpecs(
      'columns',
      this.getColumns().filter((col) => col !== spec),
    )
  }
  removeRows() {
    this.writeSpecs('rows', [])
  }
  removeColumns() {
    this.writeSpecs('columns', [])
  }
  static getRow(v: View) {
    return v.row
  }
  static getColumn(v: View) {
    return v.col
  }
  static getRowSpan(v: View) {
    return v.rowSpan
  }
  static getColumnSpan(v: View) {
    return v.colSpan
  }
  static setRow(v: View, n: number) {
    v.row = n
  }
  static setColumn(v: View, n: number) {
    v.col = n
  }
  static setRowSpan(v: View, n: number) {
    v.rowSpan = n
  }
  static setColumnSpan(v: View, n: number) {
    v.colSpan = n
  }
}
export class FlexboxLayout extends LayoutBase {}
export class AbsoluteLayout extends LayoutBase {
  static setLeft(v: View, n: number) {
    v.left = n
  }
  static setTop(v: View, n: number) {
    v.top = n
  }
  static getLeft(v: View) {
    return v.left ?? 0
  }
  static getTop(v: View) {
    return v.top ?? 0
  }
}
export class WrapLayout extends LayoutBase {}
export class RootLayout extends GridLayout {
  async open(v: View) {
    this.addChild(v)
  }
  async close(v: View) {
    this.removeChild(v)
  }
}
export class DockLayout extends LayoutBase {
  static setDock(v: View, dock: string) {
    v.dock = dock
  }
  static getDock(v: View) {
    return v.dock ?? 'left'
  }
  override layoutChildren() {
    const n = this.children.length
    let left = 1,
      top = 1,
      right = n + 2,
      bottom = n + 2
    for (const [i, child] of this.children.entries()) {
      const last = this.stretchLastChild && i === n - 1
      const dock = last ? 'fill' : (child.dock ?? 'left')
      child.element.style.gridArea = `${dock === 'bottom' ? bottom - 1 : top} / ${dock === 'right' ? right - 1 : left} / ${dock === 'top' ? top + 1 : bottom} / ${dock === 'left' ? left + 1 : right}`
      if (dock === 'left') left++
      if (dock === 'top') top++
      if (dock === 'right') right--
      if (dock === 'bottom') bottom--
    }
    const axis = (start: number, end: number) =>
      Array.from({ length: n + 1 }, (_, i) => (i + 1 === start && start < end ? '1fr' : 'auto')).join(' ')
    this.element.style.gridTemplateColumns = axis(left, right)
    this.element.style.gridTemplateRows = axis(top, bottom)
  }
}
export class ContentView extends View {}
export class ProxyViewContainer extends LayoutBase {}
export class Placeholder extends View {
  override load() {
    if (!this.isLoaded) {
      const e = this.emit('creatingView', { view: null })
      if (e.view instanceof HTMLElement) this.element.replaceChildren(e.view)
    }
    super.load()
  }
}
export class ScrollView extends ContentView {
  static scrollEvent = 'scroll'
  constructor() {
    super()
    this.element.addEventListener('scroll', () =>
      this.emit('scroll', { scrollX: this.horizontalOffset, scrollY: this.verticalOffset }),
    )
  }
  get verticalOffset() {
    return this.element.scrollTop
  }
  get horizontalOffset() {
    return this.element.scrollLeft
  }
  get scrollableHeight() {
    return Math.max(0, this.element.scrollHeight - this.element.clientHeight)
  }
  get scrollableWidth() {
    return Math.max(0, this.element.scrollWidth - this.element.clientWidth)
  }
  scrollToVerticalOffset(top: number, animated = false) {
    this.element.scrollTo({ top, behavior: animated ? 'smooth' : 'instant' })
  }
  scrollToHorizontalOffset(left: number, animated = false) {
    this.element.scrollTo({ left, behavior: animated ? 'smooth' : 'instant' })
  }
  override update(key: string, v: any) {
    if (key === 'isScrollEnabled') this.element.style.overflow = v ? '' : 'hidden'
    else super.update(key, v)
  }
}
