import { createApp, registerElement } from 'nativescript-vue'
import { Repeater } from '@nativescript/core'
import { registerPlatform } from './platform'
import Catalog from './Catalog.vue'

registerElement('Repeater', () => Repeater)
registerPlatform()
createApp(Catalog).start()
