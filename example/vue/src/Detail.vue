<script setup lang="ts">
import { ref, computed, $navigateBack, $navigateTo, getCurrentInstance } from 'nativescript-vue'
import { Dialogs } from '@nativescript/core'
import { samples, type Sample } from './samples'
import { platform, glass, split, createPlaceholder, prepareSearch } from './platform'
const props = defineProps<{ sample: Sample }>()
const name = props.sample.name
const self = getCurrentInstance()!.type
const cities = ['Kyoto', 'Seoul', 'Paris']
const items = Array.from({ length: 200 }, (_, i) => `${String(i + 1).padStart(3, '0')}  ${cities[i % 3]}`)
const dialogNames = ['alert', 'confirm', 'prompt', 'action', 'login'] as const
const generation = ref(0),
  checked = ref(false),
  changed = ref(false),
  busy = ref(true),
  enabled = ref(true),
  text = ref(''),
  index = ref(0),
  value = ref(42),
  date = ref(new Date(2025, 3, 6, 14, 30)),
  log = ref('')
const override = computed(() => (changed.value ? { backgroundColor: '#5a42d5' } : undefined))
const info = computed(() => {
  if (name === 'LiquidGlass')
    return 'Requires iOS 26 or later. Other platforms do not imitate the effect with a blur.'
  if (name === 'SplitView')
    return 'This sample uses the native split view on iPad. It is not simulated on phones or in browsers.'
  if (name === 'WebView')
    return 'Web renders this document in a sandboxed iframe without scripts or access to the host page.'
  if (name === 'SegmentedBar')
    return 'Android uses a lighter selection color to keep the active label readable. iOS and Web use their default selection colors.'
  if (name === 'ListView')
    return 'All platforms use the same 200 items. Web reuses rows around the viewport based on the row height.'
  if (['TextField', 'TextView', 'SearchBar'].includes(name))
    return 'iOS and Android use system text controls. Web keeps browser text selection, composition and keyboard behavior.'
  if (name === 'Dialogs')
    return 'Web uses an HTML dialog, while iOS and Android use system dialogs. Never enter real credentials.'
  if (name.endsWith('Layout'))
    return 'NativeScript measures native views on mobile. Web maps alignment, placement and sizing constraints to CSS.'
  if (['ActionBar', 'Frame', 'TabView'].includes(name))
    return 'iOS and Android use platform navigation. On Web, the page stack follows browser history.'
  return 'iOS uses UIKit, Android uses native views and Web uses browser controls. The default control has no app theme.'
})
function observe(e: { eventName: string; value?: string | number | boolean }) {
  if (e.eventName === 'checkedChange') checked.value = Boolean(e.value)
  if (e.eventName === 'valueChange') value.value = Number(e.value)
  log.value = e.eventName + (e.value == null ? '' : '  ·  ' + String(e.value))
}
function reset() {
  checked.value = changed.value = false
  busy.value = enabled.value = true
  text.value = ''
  index.value = 0
  value.value = 42
  date.value = new Date(2025, 3, 6, 14, 30)
  generation.value++
  log.value = ''
}
async function dialog(kind: (typeof dialogNames)[number]) {
  const options = {
    title: 'NativeScript',
    message: kind === 'login' ? 'Use fictional details only.' : 'Continue?',
    okButtonText: 'OK',
    cancelButtonText: 'Cancel',
  }
  const result =
    kind === 'action'
      ? await Dialogs.action({ ...options, actions: cities })
      : kind === 'login'
        ? await Dialogs.login(options)
        : kind === 'prompt'
          ? await Dialogs.prompt(options)
          : kind === 'confirm'
            ? await Dialogs.confirm(options)
            : await Dialogs.alert(options)
  log.value = `${kind} · ${result && typeof result === 'object' ? String(result.result) : String(result ?? 'Dismissed')}`
}
</script>
<template>
  <Page class="screen">
    <ActionBar :title="sample.name">
      <NavigationButton text="Back" android:icon="res://ic_back" @tap="$navigateBack()" />
      <ActionItem text="Reset" ios.position="right" @tap="reset" />
    </ActionBar>
    <ScrollView class="column">
      <StackLayout class="catalog">
        <Label :text="`${sample.title} · ${platform}`" class="section" />
        <StackLayout class="surface preview" :key="generation">
          <Button
            v-if="name === 'Button'"
            text="Tap me"
            :style="override"
            :isEnabled="enabled"
            @tap="observe"
          />
          <Switch
            v-else-if="name === 'Switch'"
            horizontalAlignment="left"
            :checked="checked"
            :isEnabled="enabled"
            @checkedChange="observe"
          />
          <Slider v-else-if="name === 'Slider'" :value="value" :maxValue="100" @valueChange="observe" />
          <TextField
            v-else-if="name === 'TextField'"
            hint="Enter text"
            v-model="text"
            @returnPress="observe"
          />
          <TextView v-else-if="name === 'TextView'" hint="Enter text" v-model="text" />
          <SearchBar v-else-if="name === 'SearchBar'" hint="Search" v-model="text" @loaded="prepareSearch" @submit="observe" />
          <Label
            v-else-if="name === 'Label'"
            text="From Kyoto to Seoul, from phone to browser. This label wraps to fit the available space."
            textWrap="true"
          />
          <Label v-else-if="name === 'FormattedString'"
            ><FormattedString
              ><Span text="Hello, " /><Span fontWeight="bold" text="NativeScript" /></FormattedString
          ></Label>
          <Image v-else-if="name === 'Image'" height="200" src="~/assets/lake.jpg" stretch="aspectFill" />
          <HtmlView v-else-if="name === 'HtmlView'" html="<b>NativeScript</b> · <i>HTML fragment</i>" />
          <WebView
            v-else-if="name === 'WebView'"
            height="160"
            src="<html><head><meta name='viewport' content='width=device-width'><style>:root{color-scheme:light dark}body{font:16px system-ui;color:CanvasText;background:Canvas}</style></head><body><h2>NativeScript</h2><p>This is a local document.</p></body></html>"
          />
          <ListPicker v-else-if="name === 'ListPicker'" :items="cities" v-model="index" />
          <DatePicker v-else-if="name === 'DatePicker'" v-model="date" />
          <TimePicker v-else-if="name === 'TimePicker'" v-model="date" />
          <SegmentedBar
            v-else-if="name === 'SegmentedBar'"
            v-model="index"
            android:selectedBackgroundColor="#9fc6ff"
            ><SegmentedBarItem v-for="city in cities" :key="city" :title="city"
          /></SegmentedBar>
          <Progress v-else-if="name === 'Progress'" :value="value" :maxValue="100" />
          <ActivityIndicator v-else-if="name === 'ActivityIndicator'" :busy="busy" />
          <ScrollView
            v-else-if="name === 'ScrollView'"
            height="180"
            @scroll="log = 'scrollY · ' + Math.round($event.scrollY)"
            ><StackLayout
              ><Label v-for="item in items.slice(0, 20)" :key="item" height="40" :text="item" /></StackLayout
          ></ScrollView>
          <ListView
            v-else-if="name === 'ListView'"
            height="240"
            :items="items"
            rowHeight="48"
            @itemTap="log = 'itemTap · ' + $event.index"
            ><template #default="{ item }"><Label height="48" :text="item" /></template
          ></ListView>
          <Repeater v-else-if="name === 'Repeater'" :items="cities" />
          <Button
            v-else-if="name === 'Frame'"
            text="Open another page"
            @tap="$navigateTo(self, { props: { sample: samples[0] } })"
          />
          <Label
            v-else-if="name === 'ActionBar'"
            text="The header on this page contains a NavigationButton and an ActionItem. Try Back or Reset."
            textWrap="true"
          />
          <TabView v-else-if="name === 'TabView'" height="180" v-model="index"
            ><TabViewItem v-for="city in cities" :key="city" :title="city"><Label :text="city" /></TabViewItem
          ></TabView>
          <StackLayout v-else-if="name === 'Dialogs'"
            ><Button v-for="kind in dialogNames" :key="kind" :text="kind" margin="4" @tap="dialog(kind)"
          /></StackLayout>
          <GridLayout v-else-if="name === 'GridLayout'" height="128" columns="*,2*" rows="auto,*"
            ><Label class="block" text="A" /><Label col="1" class="block alt" text="B" /><Label
              row="1"
              colSpan="2"
              class="block"
              text="C"
          /></GridLayout>
          <StackLayout v-else-if="name === 'StackLayout'"
            ><Label v-for="city in cities" :key="city" class="block" :text="city"
          /></StackLayout>
          <FlexboxLayout v-else-if="name === 'FlexboxLayout'" justifyContent="space-between"
            ><Label v-for="city in cities" :key="city" class="block" :text="city"
          /></FlexboxLayout>
          <DockLayout v-else-if="name === 'DockLayout'" height="128"
            ><Label dock="top" text="A" class="block" /><Label dock="left" class="block alt" text="B" /><Label
              class="block"
              text="C"
          /></DockLayout>
          <WrapLayout v-else-if="name === 'WrapLayout'"
            ><Label v-for="i in 12" :key="i" class="block" width="68" :text="i"
          /></WrapLayout>
          <AbsoluteLayout v-else-if="name === 'AbsoluteLayout'" height="90"
            ><Label text="A" class="block" /><Label left="32" top="16" text="B" class="block alt"
          /></AbsoluteLayout>
          <RootLayout v-else-if="name === 'RootLayout'" height="110"
            ><Label text="A" class="block" /><Label
              class="block alt"
              text="B"
              horizontalAlignment="right"
              verticalAlignment="top"
          /></RootLayout>
          <ContentView v-else-if="name === 'ContentView'"><Label class="block" text="A" /></ContentView>
          <ProxyViewContainer v-else-if="name === 'ProxyViewContainer'"
            ><Label class="block" text="A" /><Label class="block alt" text="B"
          /></ProxyViewContainer>
          <Placeholder v-else-if="name === 'Placeholder'" @creatingView="createPlaceholder" />
          <SplitView v-else-if="name === 'SplitView' && split" height="320"
            ><Frame
              ><Page><Label text="A" /></Page></Frame
            ><Frame
              ><Page><Label text="B" /></Page></Frame
          ></SplitView>
          <LiquidGlassContainer v-else-if="name === 'LiquidGlass' && glass" height="112"
            ><LiquidGlass height="92" width="220"
              ><Label text="Liquid Glass" textAlignment="center" /></LiquidGlass
          ></LiquidGlassContainer>
          <Label v-else :text="`${platform} · No native equivalent in this environment.`" textWrap="true" />
        </StackLayout>
        <GridLayout v-if="name === 'Button' || name === 'Switch'" columns="*,auto" class="setting"
          ><Label text="Enabled" /><Switch col="1" v-model="enabled" accessibilityLabel="Enabled"
        /></GridLayout>
        <GridLayout v-if="name === 'Button'" columns="*,auto" class="setting"
          ><Label text="Override background" /><Switch
            col="1"
            v-model="changed"
            accessibilityLabel="Override background"
        /></GridLayout>
        <Slider v-if="name === 'Progress'" v-model="value" />
        <Switch
          v-if="name === 'ActivityIndicator'"
          horizontalAlignment="left"
          v-model="busy"
          accessibilityLabel="Loading"
        />
        <Label
          class="note"
          textWrap="true"
          :text="
            log ||
            (name === 'Switch'
              ? 'checked · ' + checked
              : name === 'Progress' || name === 'Slider'
                ? 'value · ' + value
                : name === 'ActivityIndicator'
                  ? 'busy · ' + busy
                  : name === 'DatePicker' || name === 'TimePicker'
                    ? date.toLocaleString()
                    : ['SegmentedBar', 'TabView', 'ListPicker'].includes(name)
                      ? 'selectedIndex · ' + index
                      : text || sample.tags)
          "
        />
        <Label text="Vue" class="section" />
        <Label :text="sample.snippet" class="code" textWrap="true" />
        <Label text="Platform notes" class="section" />
        <Label :text="info" class="note" textWrap="true" />
      </StackLayout>
    </ScrollView>
  </Page>
</template>
