import * as React from 'react'

export function Controls() {
  const [name, setName] = React.useState('')
  const [enabled, setEnabled] = React.useState(true)
  const [level, setLevel] = React.useState(40)
  const [count, setCount] = React.useState(0)
  function reset() {
    setName('')
    setEnabled(true)
    setLevel(40)
    setCount(0)
  }
  return (
    <page actionBarHidden={true}>
      <scrollView className="canvas">
        <stackLayout className="controls">
          <label className="framework" text="React" />
          <label className="title" text="Native controls" />
          <stackLayout className="group">
            <label className="heading" text="TextField" />
            <textField hint="Enter a name" text={name} onTextChange={(e) => setName(e.value)} />
            <label className="result" text={`Hello, ${name || 'world'}!`} />
          </stackLayout>
          <gridLayout className="group" columns="*,auto">
            <label className="heading" text={enabled ? 'Switch · On' : 'Switch · Off'} />
            <switch col={1} checked={enabled} onCheckedChange={(e) => setEnabled(e.value)} />
          </gridLayout>
          <stackLayout className="group">
            <label className="heading" text={`Slider · ${level}%`} />
            <slider value={level} isEnabled={enabled} onValueChange={(e) => setLevel(Math.round(e.value))} />
            <progress value={level} />
            <label className="result" text="Progress follows the slider." />
          </stackLayout>
          <stackLayout className="group">
            <label className="heading" text={`Button · Taps: ${count}`} />
            <gridLayout className="actions" columns="*,12,*">
              <button text="Tap me" isEnabled={enabled} onTap={() => setCount((n) => n + 1)} />
              <button col={2} text="Reset" onTap={reset} />
            </gridLayout>
          </stackLayout>
        </stackLayout>
      </scrollView>
    </page>
  )
}
