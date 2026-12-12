import {
  Device,
  LiquidGlass,
  LiquidGlassContainer,
  SplitView,
  isIOS,
  type SearchBar,
} from '@nativescript/core'
import { registerElement } from 'nativescript-vue'
export const platform = isIOS ? 'iOS' : 'Android'
export const glass = isIOS && parseInt(Device.osVersion) >= 26
export const split = isIOS && Device.deviceType === 'Tablet'
export function registerPlatform() {
  registerElement('LiquidGlass', () => LiquidGlass, { viewFlags: 4 })
  registerElement('LiquidGlassContainer', () => LiquidGlassContainer, { viewFlags: 4 })
  registerElement('SplitView', () => SplitView, { viewFlags: 4 })
}
export function prepareSearch({ object }: { object: SearchBar }) {
  if (isIOS) {
    // Keep the system search field, not the opaque toolbar behind it.
    const bar = object.ios as UISearchBar
    bar.searchBarStyle = UISearchBarStyle.Minimal
    bar.backgroundImage = UIImage.new()
  } else object.android.clearFocus()
}
export function createPlaceholder(e: any) {
  if (isIOS) {
    const label = UILabel.new()
    label.text = 'UIKit · UILabel'
    label.textColor = UIColor.labelColor
    e.view = label
  } else {
    const text = new android.widget.TextView(e.object._context)
    text.setText('Android · TextView')
    e.view = text
  }
}
