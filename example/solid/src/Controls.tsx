import { createSignal } from 'solid-js'
import type { PropertyChangeData } from '@nativescript/core'

export function Controls() {
  const [name, setName] = createSignal('')
  const [enabled, setEnabled] = createSignal(true)
  const [level, setLevel] = createSignal(40)
  const [count, setCount] = createSignal(0)
  function reset() {
    setName('')
    setEnabled(true)
    setLevel(40)
    setCount(0)
  }
  return (
    <scrollview class="canvas">
      <stacklayout class="controls">
        <label class="framework" text="Solid" />
        <label class="title" text="Native controls" />
        <stacklayout class="group">
          <label class="heading" text="TextField" />
          <textfield
            hint="Enter a name"
            text={name()}
            on:textChange={(e: PropertyChangeData) => {
              if (name() !== e.value) setName(e.value)
            }}
          />
          <label class="result" text={`Hello, ${name() || 'world'}!`} />
        </stacklayout>
        <gridlayout class="group" columns="*,auto">
          <label class="heading" text={enabled() ? 'Switch · On' : 'Switch · Off'} />
          <switch
            col={1}
            checked={enabled()}
            on:checkedChange={(e: PropertyChangeData) => {
              if (enabled() !== e.value) setEnabled(e.value)
            }}
          />
        </gridlayout>
        <stacklayout class="group">
          <label class="heading" text={`Slider · ${level()}%`} />
          <slider
            value={level()}
            isEnabled={enabled()}
            on:valueChange={(e: PropertyChangeData) => {
              if (level() !== Math.round(e.value)) setLevel(Math.round(e.value))
            }}
          />
          <progress value={level()} />
          <label class="result" text="Progress follows the slider." />
        </stacklayout>
        <stacklayout class="group">
          <label class="heading" text={`Button · Taps: ${count()}`} />
          <gridlayout class="actions" columns="*,12,*">
            <button text="Tap me" isEnabled={enabled()} on:tap={() => setCount((n) => n + 1)} />
            <button col={2} text="Reset" on:tap={reset} />
          </gridlayout>
        </stacklayout>
      </stacklayout>
    </scrollview>
  )
}
