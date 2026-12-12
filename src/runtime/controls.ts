import { View } from './view.js'
import { ObservableArray } from './observable.js'

import { assetURL } from './files.js'
import { ImageSource, ImageAsset } from './images.js'
export { assets, assetURL } from './files.js'
export class TextBase extends View {}
export class Button extends TextBase {
  constructor() {
    super('button')
    ;(this.element as HTMLButtonElement).type = 'button'
  }
}
export class Label extends TextBase {
  constructor() {
    super('span')
  }
}
export class Span extends Label {}
export class FormattedString extends Label {
  readonly spans = new ObservableArray<Span>()
  constructor() {
    super()
    this.spans.on('change', () => {
      this.element.replaceChildren(...Array.from(this.spans, (s) => s.element))
    })
  }
}
export class Image extends View {
  get imageSource() {
    return this.src instanceof ImageSource ? this.src : undefined
  }
  set imageSource(value: ImageSource | undefined) {
    this.src = value
  }
  constructor() {
    super('img')
    const img = this.element as HTMLImageElement
    img.alt = ''
    img.decoding = 'async'
    img.onload = () => this.emit('load')
    img.onerror = () => this.emit('error')
  }
  override update(key: string, v: any) {
    const img = this.element as HTMLImageElement
    if (key === 'src') {
      if (v instanceof ImageAsset) {
        ImageSource.fromAsset(v).then(
          (source) => {
            if (this.src === v) img.src = source.toString()
          },
          (error) => this.emit('error', { error }),
        )
      } else if (typeof v === 'string' && /^(res:\/\/|\/(documents|temp)\/)/.test(v))
        img.src = ImageSource.fromFileSync(v).toString()
      else if (v) img.src = assetURL(String(v))
      else img.removeAttribute('src')
    } else if (key === 'stretch')
      img.style.objectFit =
        ({ aspectFit: 'contain', aspectFill: 'cover', fill: 'fill', none: 'none' } as Record<string, string>)[
          v
        ] ?? 'contain'
    else super.update(key, v)
  }
}
export class HtmlView extends View {
  override update(key: string, v: any) {
    if (key !== 'html') return super.update(key, v)
    // Allow static formatting only. Never transplant scripts, event attributes or remote media.
    const doc = new DOMParser().parseFromString(String(v), 'text/html')
    const copy = (from: Node, into: HTMLElement) => {
      for (const n of from.childNodes) {
        if (n.nodeType === Node.TEXT_NODE) into.append(n.textContent ?? '')
        else if (n instanceof HTMLElement) {
          if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName)) continue
          if (/^(P|B|STRONG|EM|I|U|S|SMALL|BR|CODE|PRE|UL|OL|LI|H[1-6])$/.test(n.tagName)) {
            const el = document.createElement(n.tagName)
            into.append(el)
            copy(n, el)
          } else copy(n, into)
        }
      }
    }
    this.element.replaceChildren()
    copy(doc.body, this.element)
  }
}
export class WebView extends View {
  constructor() {
    super('iframe')
    this.element.setAttribute('sandbox', '')
    this.element.setAttribute('title', 'Embedded document')
    this.element.onload = () => this.emit('loadFinished', { url: this.src })
  }
  override update(key: string, v: any) {
    if (key !== 'src') return super.update(key, v)
    const el = this.element as HTMLIFrameElement
    const src = String(v ?? '').trim()
    this.emit('loadStarted', { url: src })
    if (!src || src.startsWith('<')) el.srcdoc = src
    else {
      const url = new URL(assetURL(src), location.href)
      if (!['http:', 'https:'].includes(url.protocol))
        throw Error('WebView only supports HTTP(S) or inline HTML')
      el.removeAttribute('srcdoc')
      el.src = url.href
    }
  }
}
const pad = (n: number) => String(n).padStart(2, '0')
const dateValue = (d: Date) =>
  `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export class EditableTextBase extends TextBase {}
class Input extends EditableTextBase {
  static textChangeEvent = 'textChange'
  static returnPressEvent = 'returnPress'
  private syncingParts = false
  input: HTMLInputElement | HTMLTextAreaElement
  constructor(type = 'text') {
    super(type === 'textarea' ? 'textarea' : 'input')
    const el = (this.input = this.element as HTMLInputElement | HTMLTextAreaElement)
    if (el instanceof HTMLInputElement) el.type = type
    if (type === 'checkbox') el.setAttribute('role', 'switch')
    if (type === 'range') {
      el.value = '0'
      el.setAttribute('step', 'any')
    }
    let composing = false
    const read = () => {
      if (composing) return
      if (type === 'checkbox') this.checked = (el as HTMLInputElement).checked
      else if (type === 'range') this.value = Number(el.value)
      else if (type === 'date' || type === 'time') {
        if (!el.value) return
        const d = new Date(this[type] ?? Date.now())
        if (type === 'date') {
          const [year, month, day] = el.value.split('-').map(Number)
          d.setFullYear(year, month - 1, day)
        } else {
          const [hours, minutes] = el.value.split(':').map(Number)
          d.setHours(hours, minutes, 0, 0)
        }
        this[type] = d
      } else this.text = el.value
    }
    el.addEventListener('compositionstart', () => {
      composing = true
    })
    el.addEventListener('compositionend', () => {
      composing = false
      read()
    })
    el.addEventListener('input', () => {
      if (this.updateTextTrigger !== 'focusLost') read()
    })
    el.addEventListener('blur', () => {
      if (this.updateTextTrigger === 'focusLost') read()
    })
    el.addEventListener('keydown', (event) => {
      const e = event as KeyboardEvent
      if (e.key !== 'Enter' || e.isComposing || composing || e.shiftKey || e.keyCode === 229) return
      if (type === 'textarea' && this.returnKeyType !== 'send') return
      if (type === 'textarea' && matchMedia('(pointer: coarse)').matches) return
      e.preventDefault()
      this.emit(type === 'search' ? 'submit' : 'returnPress', { event: e })
    })
    el.addEventListener('search', () => {
      if (!el.value) this.emit('clear')
    })
  }
  override update(key: string, v: any) {
    const el = this.input
    switch (key) {
      case 'text':
      case 'value':
        if (el.value !== String(v ?? '')) el.value = String(v ?? '')
        break
      case 'hint':
        el.placeholder = v ?? ''
        break
      case 'secure':
        ;(el as HTMLInputElement).type = v ? 'password' : 'text'
        break
      case 'checked':
        ;(el as HTMLInputElement).checked = !!v
        break
      case 'autocapitalizationType':
        el.autocapitalize = v === 'all' ? 'characters' : (v ?? 'none')
        break
      case 'autocorrect':
        el.setAttribute('autocorrect', v ? 'on' : 'off')
        break
      case 'editable':
        el.readOnly = !v
        break
      case 'keyboardType':
        el.inputMode =
          ({ number: 'numeric', phone: 'tel', email: 'email', url: 'url' } as Record<string, string>)[v] ??
          'text'
        break
      case 'returnKeyType':
        el.enterKeyHint = v
        break
      case 'maxLength':
        if (v != null) el.maxLength = Number(v)
        else el.removeAttribute('maxlength')
        break
      case 'minValue':
      case 'maxValue':
        el.setAttribute(key === 'minValue' ? 'min' : 'max', String(v))
        if (el.type === 'range') el.value = String(this.value)
        break
      case 'minDate':
      case 'maxDate': {
        const attr = key === 'minDate' ? 'min' : 'max'
        if (v == null) el.removeAttribute(attr)
        else el.setAttribute(attr, dateValue(new Date(v)))
        break
      }
      case 'year':
      case 'month':
      case 'day':
      case 'hour':
      case 'minute': {
        if (this.syncingParts || v == null) break
        const field = key === 'hour' || key === 'minute' ? 'time' : 'date'
        const d = new Date(this[field] ?? Date.now())
        if (key === 'year') d.setFullYear(Number(v))
        if (key === 'month') d.setMonth(Number(v) - 1)
        if (key === 'day') d.setDate(Number(v))
        if (key === 'hour') d.setHours(Number(v))
        if (key === 'minute') d.setMinutes(Number(v))
        if (d.getTime() !== this[field]?.getTime?.()) this[field] = d
        break
      }
      case 'date':
      case 'time': {
        if (!v) {
          el.value = ''
          break
        }
        const date = new Date(v)
        if (Number.isNaN(date.getTime())) break
        this.syncingParts = true
        try {
          if (key === 'date') {
            el.value = dateValue(date)
            this.year = date.getFullYear()
            this.month = date.getMonth() + 1
            this.day = date.getDate()
          } else {
            el.value = `${pad(date.getHours())}:${pad(date.getMinutes())}`
            this.hour = date.getHours()
            this.minute = date.getMinutes()
          }
        } finally {
          this.syncingParts = false
        }
        break
      }
      default:
        super.update(key, v)
    }
  }
}
export class TextField extends Input {}
export class SearchBar extends Input {
  static submitEvent = 'submit'
  static clearEvent = 'clear'
  constructor() {
    super('search')
  }
}
export class TextView extends Input {
  constructor() {
    super('textarea')
    ;(this.input as HTMLTextAreaElement).rows = 1
  }
}
export class Switch extends Input {
  static checkedChangeEvent = 'checkedChange'
  constructor() {
    super('checkbox')
  }
}
export class Slider extends Input {
  static valueChangeEvent = 'valueChange'
  constructor() {
    super('range')
  }
}
export class DatePicker extends Input {
  static dateChangeEvent = 'dateChange'
  constructor() {
    super('date')
    this.date = new Date()
  }
}
export class TimePicker extends Input {
  static timeChangeEvent = 'timeChange'
  constructor() {
    super('time')
    this.time = new Date()
  }
}
export class Progress extends View {
  constructor() {
    super('progress')
    this.element.setAttribute('max', '100')
    this.element.setAttribute('value', '0')
  }
  override update(key: string, v: any) {
    if (key === 'value' || key === 'maxValue')
      this.element.setAttribute(key === 'maxValue' ? 'max' : key, String(v))
    else super.update(key, v)
  }
}
export class ActivityIndicator extends View {
  constructor() {
    super('progress')
    this.element.hidden = true
  }
  override update(key: string, v: any) {
    if (key === 'busy') this.element.hidden = !v
    else super.update(key, v)
  }
}
export class ListPicker extends View {
  static selectedIndexChangeEvent = 'selectedIndexChange'
  private data: any[] = []
  constructor() {
    super('select')
    this.element.onchange = () => {
      this.selectedIndex = (this.element as HTMLSelectElement).selectedIndex
    }
  }
  set items(items: any[]) {
    this.data = items ?? []
    this.element.replaceChildren(...Array.from(this.data, (v) => new Option(String(v))))
    this.update('selectedIndex', this.selectedIndex)
  }
  get items() {
    return this.data
  }
  override update(key: string, v: any) {
    if (key === 'selectedIndex') (this.element as HTMLSelectElement).selectedIndex = Number(v)
    else super.update(key, v)
  }
}
export class SegmentedBarItem extends View {
  constructor() {
    super('button')
    this.element.onclick = () => {
      if (this.parent) this.parent.selectedIndex = this.parent.children.indexOf(this)
    }
  }
  override update(key: string, v: any) {
    if (key === 'title') this.element.textContent = v
    else super.update(key, v)
  }
}
export class SegmentedBar extends View {
  static selectedIndexChangeEvent = 'selectedIndexChange'
  get items() {
    return this.children
  }
  set items(items: View[]) {
    for (const child of this.children.slice()) this.removeChild(child)
    for (const child of items) this.addChild(child)
  }
  override layoutChildren() {
    this.children.forEach((c, i) =>
      c.element.setAttribute('aria-pressed', String(i === Number(this.selectedIndex))),
    )
  }
  override update(key: string, v: any) {
    if (key === 'selectedIndex') this.layoutChildren()
    else super.update(key, v)
  }
}
export class TabViewItem extends View {
  override update(key: string, v: any) {
    if (key === 'title') this.parent?.layoutChildren()
    else super.update(key, v)
  }
}
export class TabView extends SegmentedBar {
  private tabs = document.createElement('nav')
  constructor() {
    super()
    this.element.append(this.tabs)
  }
  override layoutChildren() {
    // Preserve keyboard focus when the selection changes.
    this.children.forEach((v, i) => {
      v.element.hidden = i !== Number(this.selectedIndex)
      let button = this.tabs.children[i] as HTMLButtonElement | undefined
      if (!button) {
        button = document.createElement('button')
        button.onclick = () => {
          this.selectedIndex = i
        }
        this.tabs.append(button)
      }
      button.textContent = v.title
      button.setAttribute('aria-pressed', String(!v.element.hidden))
    })
    while (this.tabs.childElementCount > this.children.length) this.tabs.lastElementChild!.remove()
  }
}
