<script lang="ts">
  let name = ''
  let enabled = true
  let level = 40
  let count = 0
  function reset() {
    name = ''
    enabled = true
    level = 40
    count = 0
  }
</script>

<page actionBarHidden={true}>
  <scrollView class="canvas">
    <stackLayout class="controls">
      <label class="framework" text="Svelte" />
      <label class="title" text="Native controls" />
      <stackLayout class="group">
        <label class="heading" text="TextField" />
        <textField hint="Enter a name" text={name} on:textChange={e => name = e.value} />
        <label class="result" text={`Hello, ${name || 'world'}!`} />
      </stackLayout>
      <gridLayout class="group" columns="*,auto">
        <label class="heading" text={enabled ? 'Switch · On' : 'Switch · Off'} />
        <switch col={1} checked={enabled} on:checkedChange={e => enabled = e.value} />
      </gridLayout>
      <stackLayout class="group">
        <label class="heading" text={`Slider · ${level}%`} />
        <slider value={level} {...{ isEnabled: enabled }} on:valueChange={e => level = Math.round(e.value)} />
        <!-- Spread uses the NativeScript attribute setter instead of HTMLProgressElement.value. -->
        <progress {...{ value: level }} />
        <label class="result" text="Progress follows the slider." />
      </stackLayout>
      <stackLayout class="group">
        <label class="heading" text={`Button · Taps: ${count}`} />
        <gridLayout class="actions" columns="*,12,*">
          <button text="Tap me" {...{ isEnabled: enabled }} on:tap={() => count++} />
          <button col={2} text="Reset" on:tap={reset} />
        </gridLayout>
      </stackLayout>
    </stackLayout>
  </scrollView>
</page>
