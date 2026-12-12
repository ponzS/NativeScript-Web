import { Application } from '@nativescript/core'
import { render } from '@nativescript-community/solid-js'
import { document } from 'dominative'
import { Controls } from './Controls'

Application.run({
  create() {
    render(Controls, document.body)
    return document
  },
})
