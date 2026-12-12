import { View, ContentView } from './view.js'
import { Observable } from './observable.js'
import { assets } from './controls.js'

export class ActionItem extends View {
  constructor() {
    super('button')
  }
}
export class NavigationButton extends ActionItem {}
export class ActionBar extends View {
  private heading = document.createElement('div')
  private nav?: NavigationButton
  private titleChild?: View
  private actions: ActionItem[] = []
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
  readonly actionItems = {
    getItems: () => this.actions.slice(),
    addItem: (v: ActionItem) => {
      if (this.actions.includes(v)) return
      this.actions.push(v)
      this.addChild(v)
    },
    removeItem: (v: ActionItem) => {
      this.removeChild(v)
      this.actions = this.actions.filter((i) => i !== v)
    },
    setItems: (arr: ActionItem[]) => {
      for (const a of this.actions) this.removeChild(a)
      this.actions = []
      for (const a of arr) this.actionItems.addItem(a)
    },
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
class WebApplication extends Observable {
  launchEvent = 'launch'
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
  run(opts: Start) {
    this.emit('launch')
    this.resetRootView(opts)
  }
  resetRootView({ create }: Start) {
    const view = create()
    if (view === this.root) return
    if (!host) throw Error('ns-web: missing host. Start the application with ns-web dev or build.')
    this.root?.dispose()
    this.root = view
    host.replaceChildren(view.element)
    view.load()
  }
}
export const Application = new WebApplication()
// NativeScript also exposes these as module functions for namespace imports.
export const run = Application.run.bind(Application)
export const resetRootView = Application.resetRootView.bind(Application)
export const getRootView = Application.getRootView.bind(Application)
export const systemAppearance = Application.systemAppearance.bind(Application)
export const on = Application.on.bind(Application),
  off = Application.off.bind(Application)
export const { launchEvent, suspendEvent, resumeEvent, systemAppearanceChangedEvent } = Application
export const topmost = () => Frame.topmost()
export const getFrameById = (id: string) => Frame.getFrameById(id)
export function install(theme: string, urls: Record<string, string>, prefix: string) {
  host = document.getElementById('ns-app')!
  host.classList.add('ns-root', 'ns-web')
  host.dataset.theme = theme
  for (const [path, url] of Object.entries(urls)) assets.set('~/' + path.slice(prefix.length), url)
  const update = () => {
    const appearance = Application.systemAppearance()
    host.classList.toggle('ns-dark', appearance === 'dark')
    host.classList.toggle('ns-light', appearance === 'light')
    Application.emit('systemAppearanceChanged', { newValue: appearance })
  }
  update()
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', update)
  document.addEventListener('visibilitychange', () =>
    Application.emit(document.hidden ? 'suspend' : 'resume'),
  )
  const viewport = window.visualViewport
  if (viewport) {
    const size = () => {
      if (viewport.scale === 1) host.style.height = viewport.height + 'px'
    }
    viewport.addEventListener('resize', size)
    size()
  }
}
