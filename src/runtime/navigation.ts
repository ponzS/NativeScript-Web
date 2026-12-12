import { View, ContentView, RootLayout } from './view.js'
import { Observable } from './observable.js'
import { addTaggedAdditionalCSS } from './support.js'
import { assets } from './controls.js'

export class ActionItem extends View {
  constructor() {
    super('button')
  }
}
export class NavigationButton extends ActionItem {}
export class ActionItems {
  private items: ActionItem[] = []
  private owner: ActionBar
  constructor(owner: ActionBar) {
    this.owner = owner
  }
  getItems() {
    return this.items.slice()
  }
  getItemAt(index: number) {
    return this.items[index]
  }
  addItem(item: ActionItem) {
    if (!this.items.includes(item)) {
      this.items.push(item)
      this.owner.addChild(item)
    }
  }
  removeItem(item: ActionItem) {
    this.owner.removeChild(item)
    this.items = this.items.filter((i) => i !== item)
  }
  setItems(items: ActionItem[]) {
    for (const item of this.items) this.owner.removeChild(item)
    this.items = []
    for (const item of items) this.addItem(item)
  }
}
export class ActionBar extends View {
  private heading = document.createElement('div')
  private nav?: NavigationButton
  private titleChild?: View
  readonly actionItems = new ActionItems(this)
  constructor() {
    super('header')
    this.heading.setAttribute('role', 'heading')
    this.heading.setAttribute('aria-level', '1')
    this.element.append(this.heading)
  }
  set navigationButton(v: NavigationButton | undefined) {
    if (this.nav === v) return
    if (this.nav) this.removeChild(this.nav)
    this.nav = v
    if (v) {
      this.addChild(v)
      this.element.prepend(v.element)
    }
  }
  get navigationButton() {
    return this.nav
  }
  set titleView(v: View | undefined) {
    if (this.titleChild === v) return
    if (this.titleChild) this.removeChild(this.titleChild)
    this.titleChild = v
    if (v) this.addChild(v)
    this.heading.replaceChildren(v?.element ?? this.title ?? '')
  }
  get titleView() {
    return this.titleChild
  }
  override update(key: string, v: any) {
    if (key === 'title' && !this.titleChild) this.heading.textContent = v ?? ''
    else super.update(key, v)
  }
}
export class Page extends ContentView {
  static navigatingToEvent = 'navigatingTo'
  static navigatingFromEvent = 'navigatingFrom'
  static navigatedToEvent = 'navigatedTo'
  static navigatedFromEvent = 'navigatedFrom'
  private bar?: ActionBar
  frame?: Frame
  navigationContext: unknown
  constructor() {
    super('main')
  }
  set actionBar(bar: ActionBar | undefined) {
    this.bar?.unload()
    if (this.bar) this.bar.parent = undefined
    this.bar?.element.remove()
    this.bar = bar
    if (bar) {
      bar.parent = this
      this.element.prepend(bar.element)
      bar.element.hidden = this.actionBarHidden
      if (this.isLoaded) bar.load()
    }
  }
  get actionBar() {
    return this.bar
  }
  override load() {
    super.load()
    this.bar?.load()
  }
  override unload() {
    this.bar?.unload()
    super.unload()
  }
  override dispose() {
    super.dispose()
    this.bar?.dispose()
  }
  override update(key: string, v: any) {
    if (key === 'actionBarHidden' && this.bar) this.bar.element.hidden = v
    else super.update(key, v)
  }
}
interface Entry {
  create: () => Page
  context?: unknown
  clearHistory?: boolean
  backstackVisible?: boolean
  animated?: boolean
  transition?: { name?: string; duration?: number }
}
interface RecordPage {
  resolvedPage: Page
  entry: Entry
}
const frames = new Set<Frame>()
let seq = 0
export class Frame extends View {
  private serial = ++seq
  private generation = 0
  private cursor = -1
  private stack: RecordPage[] = []
  private pending = false
  static topmost() {
    return [...frames].at(-1)
  }
  static getFrameById(id: string) {
    return [...frames].find((f) => f.id === id)
  }
  static goBack() {
    this.topmost()?.goBack()
  }
  get currentPage() {
    return this.stack[this.cursor]?.resolvedPage
  }
  get currentEntry() {
    return this.stack[this.cursor]?.entry
  }
  get backStack() {
    return this.stack.slice(0, Math.max(0, this.cursor))
  }
  canGoBack() {
    return this.cursor > 0
  }
  private onPop = (e: PopStateEvent) => {
    const target = e.state?.nsWeb
    this.pending = false
    if (
      target?.frame !== this.serial ||
      target.generation !== this.generation ||
      !this.stack[target.index] ||
      target.index === this.cursor
    )
      return
    this.activate(target.index)
  }
  override load() {
    super.load()
    frames.add(this)
    window.addEventListener('popstate', this.onPop)
    this.saveHistory(false)
  }
  override unload() {
    frames.delete(this)
    window.removeEventListener('popstate', this.onPop)
    super.unload()
  }
  private saveHistory(push: boolean) {
    if (!this.isLoaded) return
    const state = {
      ...history.state,
      nsWeb: { frame: this.serial, generation: this.generation, index: this.cursor },
    }
    if (push) history.pushState(state, '')
    else history.replaceState(state, '')
  }
  private activate(index: number, isBackNavigation = index < this.cursor, replacing = false) {
    const from = this.content,
      to = this.stack[index].resolvedPage
    const args = { isBackNavigation, context: this.stack[index].entry.context }
    from?.emit('navigatingFrom', args)
    to.frame = this
    to.navigationContext = args.context
    to.emit('navigatingTo', args)
    this.cursor = index
    this.content = to
    const entry = this.stack[index].entry
    const transition = entry.transition
    if (
      from &&
      entry.animated !== false &&
      transition?.name &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const start: Keyframe = { opacity: 0 }
      if (transition.name.startsWith('slide')) {
        const distance = isBackNavigation ? '-8%' : '8%'
        start.translate = /Top|Bottom/i.test(transition.name) ? `0 ${distance}` : distance
      }
      to.element.animate([start, {}], { duration: transition.duration ?? 180, easing: 'ease-out' })
    }
    from?.emit('navigatedFrom', args)
    to.emit('navigatedTo', args)
    // The Vue HMR hook subscribes immediately after replacePage returns.
    if (replacing) queueMicrotask(() => this.emit('navigatedTo', args))
    else this.emit('navigatedTo', args)
  }
  navigate(entry: Entry) {
    if (typeof entry?.create !== 'function')
      throw Error('Web Frame.navigate requires a create() function or $navigateTo(component).')
    const page = entry.create()
    if (!(page instanceof Page)) throw Error('Frame requires a Page root.')
    if (entry.clearHistory) this.generation++
    const replace = entry.clearHistory || this.currentEntry?.backstackVisible === false
    const index = entry.clearHistory ? 0 : replace ? Math.max(0, this.cursor) : this.cursor + 1
    const removed = this.stack.splice(index, Infinity, { resolvedPage: page, entry })
    this.activate(index, false)
    this.saveHistory(index > 0 && !replace)
    for (const old of removed) if (old.resolvedPage !== page) old.resolvedPage.dispose()
  }
  replacePage(entry: Entry) {
    if (this.cursor < 0) return this.navigate(entry)
    const old = this.currentPage
    this.stack[this.cursor] = { entry, resolvedPage: entry.create() }
    this.activate(this.cursor, false, true)
    if (old !== this.currentPage) old.dispose()
  }
  goBack(to?: RecordPage) {
    const index = to ? this.stack.indexOf(to) : this.cursor - 1
    if (this.pending || index < 0 || index >= this.cursor) return
    if (history.state?.nsWeb?.frame === this.serial) {
      this.pending = true
      history.go(index - this.cursor)
    } else this.activate(index)
  }
  override dispose() {
    super.dispose()
    for (const r of this.stack) if (r.resolvedPage !== this.content) r.resolvedPage.dispose()
    this.stack = []
  }
}

interface Start {
  create: () => View
}
let host: HTMLElement
export class ApplicationCommon extends Observable {
  launchEvent = 'launch'
  displayedEvent = 'displayed'
  backgroundEvent = 'background'
  foregroundEvent = 'foreground'
  orientationChangedEvent = 'orientationChanged'
  layoutDirectionChangedEvent = 'layoutDirectionChanged'
  lowMemoryEvent = 'lowMemory'
  uncaughtErrorEvent = 'uncaughtError'
  discardedErrorEvent = 'discardedError'
  fontScaleChangedEvent = 'fontScaleChanged'
  autoSystemAppearanceChanged = true
  private entry?: Start
  private resources: Record<string, unknown> = {}
  getMainEntry() {
    return this.entry
  }
  getResources() {
    return this.resources
  }
  setResources(value: Record<string, unknown>) {
    this.resources = value
  }
  get inBackground() {
    return document.hidden
  }
  get suspended() {
    return document.hidden
  }
  orientation() {
    return matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait'
  }
  layoutDirection() {
    return getComputedStyle(document.documentElement).direction
  }
  getNativeApplication() {
    return window
  }
  setAutoSystemAppearanceChanged(value: boolean) {
    this.autoSystemAppearanceChanged = value
  }
  systemAppearanceChanged(root: View | undefined, value: 'light' | 'dark') {
    const node = root?.element ?? host
    node.classList.toggle('ns-dark', value === 'dark')
    node.classList.toggle('ns-light', value === 'light')
    this.emit(this.systemAppearanceChangedEvent, { newValue: value })
  }
  layoutDirectionChanged(root: View, value: string) {
    root.element.dir = value
    this.emit(this.layoutDirectionChangedEvent, { newValue: value })
  }
  exitEvent = 'exit'
  addCss(css: string) {
    addTaggedAdditionalCSS(css)
  }
  private launched = false
  hasLaunched() {
    return this.launched
  }
  suspendEvent = 'suspend'
  resumeEvent = 'resume'
  systemAppearanceChangedEvent = 'systemAppearanceChanged'
  private root?: View
  getRootView() {
    return this.root
  }
  systemAppearance() {
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  run(opts?: Start) {
    this.entry = opts
    this.launched = true
    const event = this.emit('launch')
    if (opts) this.resetRootView(opts)
    else if (event.root) this.resetRootView({ create: () => event.root })
  }
  resetRootView({ create }: Start) {
    const view = create()
    if (view === this.root) return
    if (!host) throw Error('ns-web: missing host. Start the application with ns-web dev or build.')
    this.root?.dispose()
    this.root = view
    host.replaceChildren(view.element)
    view.load()
    requestAnimationFrame(() => {
      if (view === this.root) this.emit(this.displayedEvent, { root: view })
    })
  }
}
export const Application = new ApplicationCommon()
// NativeScript also exposes these as module functions for namespace imports.
export const run = Application.run.bind(Application)
export const resetRootView = Application.resetRootView.bind(Application)
export const getRootView = Application.getRootView.bind(Application)
export const systemAppearance = Application.systemAppearance.bind(Application)
export const on = Application.on.bind(Application),
  off = Application.off.bind(Application)
export const {
  launchEvent,
  exitEvent,
  suspendEvent,
  resumeEvent,
  systemAppearanceChangedEvent,
  backgroundEvent,
  foregroundEvent,
  orientationChangedEvent,
  displayedEvent,
  layoutDirectionChangedEvent,
  fontScaleChangedEvent,
  lowMemoryEvent,
  uncaughtErrorEvent,
  discardedErrorEvent,
} = Application
export const addCss = Application.addCss.bind(Application),
  hasLaunched = Application.hasLaunched.bind(Application),
  hasListeners = Application.hasListeners.bind(Application),
  notify = Application.notify.bind(Application),
  getMainEntry = Application.getMainEntry.bind(Application),
  getResources = Application.getResources.bind(Application),
  setResources = Application.setResources.bind(Application),
  orientation = Application.orientation.bind(Application),
  layoutDirection = Application.layoutDirection.bind(Application),
  layoutDirectionChanged = Application.layoutDirectionChanged.bind(Application),
  getNativeApplication = Application.getNativeApplication.bind(Application),
  systemAppearanceChanged = Application.systemAppearanceChanged.bind(Application),
  setAutoSystemAppearanceChanged = Application.setAutoSystemAppearanceChanged.bind(Application)
export const _resetRootView = resetRootView
export let inBackground = document.hidden,
  suspended = document.hidden
export const getCurrentPage = () => Frame.topmost()?.currentPage ?? getRootView()?.page
export const getRootLayout = () => {
  const view = getRootView()
  return view instanceof RootLayout ? view : undefined
}
export const getRootLayoutById = (id: string) => {
  const view = getRootView()?.getViewById(id)
  return view instanceof RootLayout ? view : undefined
}
export const topmost = () => Frame.topmost()
export const getFrameById = (id: string) => Frame.getFrameById(id)
export function install(theme: string, urls: Record<string, string>, prefix: string) {
  host = document.getElementById('ns-app')!
  host.classList.add('ns-root', 'ns-web')
  host.dataset.theme = theme
  for (const [path, url] of Object.entries(urls)) assets.set('~/' + path.slice(prefix.length), url)
  const update = () => {
    if (Application.autoSystemAppearanceChanged)
      systemAppearanceChanged(undefined, Application.systemAppearance())
  }
  update()
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', update)
  document.addEventListener('visibilitychange', () => {
    inBackground = suspended = document.hidden
    Application.emit(document.hidden ? backgroundEvent : foregroundEvent)
    Application.emit(document.hidden ? suspendEvent : resumeEvent)
  })
  matchMedia('(orientation: landscape)').addEventListener('change', () =>
    Application.emit(orientationChangedEvent, { newValue: orientation() }),
  )
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) Application.emit(exitEvent)
  })
  window.addEventListener('error', (event) => {
    if (event.error) Application.emit(uncaughtErrorEvent, { error: event.error })
  })
  const viewport = window.visualViewport
  if (viewport) {
    const size = () => {
      if (viewport.scale === 1) host.style.setProperty('--ns-viewport-height', viewport.height + 'px')
    }
    viewport.addEventListener('resize', size)
    size()
  }
}
