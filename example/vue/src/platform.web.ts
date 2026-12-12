import { registerElement } from 'nativescript-vue'
export const platform = 'Web'
export const glass = false,
  split = false
export function registerPlatform() {
  for (const name of ['SplitView', 'LiquidGlass', 'LiquidGlassContainer']) {
    registerElement(name, () => {
      throw Error(`${name} requires a supported Apple device.`)
    })
  }
}
export function prepareSearch() {}
export function createPlaceholder(e: any) {
  const el = document.createElement('mark')
  el.textContent = 'HTML · mark'
  e.view = el
}
