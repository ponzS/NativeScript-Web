import { Observable } from './observable.js'
import { bindPointer, needsPointer, GestureTypes } from '../platform/gestures.js'
import { cssValue, tracks } from '../styles/values.js'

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
  'class className id text hint html src stretch orientation rows columns row col column rowSpan colSpan columnSpan dock title value maxValue minValue selectedIndex accessibilityLabel accessibilityHint accessibilityRole accessibilityIdentifier automationText visibility keyboardType returnKeyType maxLength date time minDate maxDate year month day hour minute rowHeight icon url translateX translateY scaleX scaleY rotate'.split(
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
    this.typeName = this.constructor.name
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
    this.layoutChildren()
    if (this.isLoaded) child.load()
  }
  removeChild(child: View) {
    const i = this.children.indexOf(child)
    if (i < 0) return
    child.unload()
    this.children.splice(i, 1)
    child.parent = undefined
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
  async animate(opts: {
    duration?: number
    opacity?: number
    scale?: { x: number; y: number }
    translate?: { x: number; y: number }
    rotate?: number
    delay?: number
  }) {
    const end: Keyframe = {}
    if (opts.opacity != null) end.opacity = opts.opacity
    if (opts.scale) end.scale = `${opts.scale.x} ${opts.scale.y}`
    if (opts.translate) end.translate = `${opts.translate.x}px ${opts.translate.y}px`
    if (opts.rotate != null) end.rotate = `${opts.rotate}deg`
    const anim = this.element.animate([{}, end], {
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : (opts.duration ?? 250),
      delay: opts.delay,
      easing: 'ease-out',
      fill: 'forwards',
    })
    await anim.finished
    anim.commitStyles()
    anim.cancel()
  }
  modal?: View
  showModal(view: View, opts: any = {}) {
    if (this.modal || view._modalParent) throw Error('A modal is already open on this view.')
    this.modal = view
    const dialog = document.createElement('dialog')
    if (opts.fullscreen) dialog.dataset.fullscreen = ''
    dialog.append(view.element)
    document.querySelector('.ns-root')!.append(dialog)
    view._modalParent = this
    view._modalAnimatedOptions = opts
    view.closeModal = (...args: any[]) => {
      if (this.modal !== view) return
      this.modal = undefined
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
export { View as ViewBase, View as LayoutBase }
export class StackLayout extends View {}
export class GridLayout extends View {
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
export class FlexboxLayout extends View {}
export class AbsoluteLayout extends View {}
export class WrapLayout extends View {}
export class RootLayout extends View {
  async open(v: View) {
    this.addChild(v)
  }
  async close(v: View) {
    this.removeChild(v)
  }
}
export class DockLayout extends View {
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
export class ProxyViewContainer extends View {}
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
