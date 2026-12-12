import {
  Application,
  Page,
  ScrollView,
  StackLayout,
  GridLayout,
  Label,
  TextField,
  Switch,
  Slider,
  Progress,
  Button,
  type View,
  type LayoutBase,
} from '@nativescript/core'

function add<T extends View>(parent: LayoutBase, view: T, className = '') {
  if (className) view.className = className
  parent.addChild(view)
  return view
}
function label(parent: LayoutBase, text: string, style = 'heading') {
  const view = add(parent, new Label(), style)
  view.text = text
  return view
}
function create() {
  const page = new Page()
  page.actionBarHidden = true
  const scroll = new ScrollView()
  page.content = scroll
  scroll.className = 'canvas'
  const main = new StackLayout()
  scroll.content = main
  main.className = 'controls'
  label(main, 'TypeScript', 'framework')
  label(main, 'Native controls', 'title')
  const field = add(main, new StackLayout(), 'group')
  label(field, 'TextField')
  const input = add(field, new TextField())
  input.hint = 'Enter a name'
  const greeting = label(field, 'Hello, world!', 'result')
  const toggle = add(main, new GridLayout(), 'group')
  toggle.columns = '*,auto'
  const state = label(toggle, 'Switch · On')
  const enabled = add(toggle, new Switch())
  GridLayout.setColumn(enabled, 1)
  const range = add(main, new StackLayout(), 'group')
  const value = label(range, 'Slider · 40%')
  const slider = add(range, new Slider())
  const progress = add(range, new Progress())
  label(range, 'Progress follows the slider.', 'result')
  const buttons = add(main, new StackLayout(), 'group')
  const taps = label(buttons, 'Button · Taps: 0')
  const actions = add(buttons, new GridLayout(), 'actions')
  actions.columns = '*,12,*'
  const tap = add(actions, new Button())
  tap.text = 'Tap me'
  const reset = add(actions, new Button())
  GridLayout.setColumn(reset, 2)
  reset.text = 'Reset'
  let count = 0
  function restore() {
    input.text = ''
    enabled.checked = true
    slider.value = 40
    count = 0
    taps.text = 'Button · Taps: 0'
  }
  input.on('textChange', () => (greeting.text = `Hello, ${input.text || 'world'}!`))
  enabled.on('checkedChange', () => {
    state.text = enabled.checked ? 'Switch · On' : 'Switch · Off'
    slider.isEnabled = tap.isEnabled = enabled.checked
  })
  slider.on('valueChange', () => {
    progress.value = Math.round(slider.value)
    value.text = `Slider · ${progress.value}%`
  })
  tap.on('tap', () => (taps.text = `Button · Taps: ${++count}`))
  reset.on('tap', restore)
  restore()
  return page
}
Application.run({ create })
