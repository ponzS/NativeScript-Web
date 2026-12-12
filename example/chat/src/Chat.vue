<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'nativescript-vue'
import { Application, Dialogs, type View } from '@nativescript/core'
import { initial, type Message } from './messages'
import {
  store,
  glass,
  pickPhoto,
  record,
  play,
  stopPlayback,
  dispose,
  media,
  discardMedia,
  watchKeyboard,
  fitDraft,
} from './services'

const surface = glass ? 'LiquidGlass' : 'GridLayout'
const topHeight = ref(62)
const dockHeight = ref(78)
function measureChrome({ object }: { object: View }) {
  if (!glass) return
  const height = object.getActualSize().height
  if (height > 0) {
    if (object.row === 2) dockHeight.value = height
    else topHeight.value = height
  }
}
const messages = ref<Message[]>(initial.slice())
const draft = ref(''),
  photo = ref(''),
  preview = ref(''),
  sound = ref(''),
  playing = ref(''),
  error = ref('')
const input = ref(),
  feed = ref(),
  header = ref(),
  dock = ref(),
  elapsed = ref(0),
  voice = ref(false),
  recording = ref(false),
  pending = ref(false),
  ready = ref(false),
  temporary = ref(false)
const hasContent = computed(() => !!(draft.value.trim() || photo.value || sound.value))
const composing = computed(() => voice.value || recording.value || sound.value)
const inset = ref(0),
  dark = ref(Application.systemAppearance() === 'dark')
const glyph = (icon: string) => `~/assets/${icon}${dark.value ? '-light' : ''}.png`
function appearance() {
  dark.value = Application.systemAppearance() === 'dark'
}
let stopWatching: (() => void) | undefined
watch(draft, async () => {
  await nextTick()
  fitDraft(input.value?.nativeView)
  follow()
})
let endRecording: Awaited<ReturnType<typeof record>> | undefined
let timer: ReturnType<typeof setInterval> | undefined,
  dead = false,
  suspended = false,
  shouldFollow = true,
  session = 0
function problem(e: unknown, fallback = 'Could not record audio. You can still send text and photos.') {
  if (
    (e instanceof Error && e.name === 'NotAllowedError') ||
    /RECORD_AUDIO|microphone permission/i.test(String(e))
  )
    error.value = 'Microphone access is off. Allow access to record a voice message.'
  else
    error.value =
      e instanceof Error &&
      /^(Choose |Open the chat |Recording |Allow photo |Could not save )/.test(e.message)
        ? e.message
        : fallback
}
let scrollTimer: ReturnType<typeof setTimeout> | undefined
let previousExtent = 0
let animateScroll = false
function follow(animated = false) {
  if (!ready.value || !shouldFollow || dead) return
  animateScroll ||= animated
  // Restoring SQLite rows, loading an image and opening the keyboard can each
  // finish in a different layout pass. Coalesce them, then read the final extent.
  clearTimeout(scrollTimer)
  scrollTimer = setTimeout(() => {
    const view = feed.value?.nativeView
    if (view && shouldFollow) {
      previousExtent = view.scrollableHeight
      view.scrollToVerticalOffset(previousExtent, animateScroll)
    }
    animateScroll = false
  }, 16)
}
function scrolled(e: { object: { scrollableHeight: number }; scrollY: number }) {
  const extent = e.object.scrollableHeight
  if (shouldFollow && extent !== previousExtent) {
    follow()
    return
  }
  shouldFollow = extent - e.scrollY < 48
  previousExtent = extent
}
function halt() {
  playing.value = ''
  stopPlayback()
}
async function playback(source: string) {
  if (!source || recording.value) return
  if (playing.value === source) {
    halt()
    return
  }
  halt()
  playing.value = source
  try {
    await play(source, () => {
      if (playing.value === source) playing.value = ''
    })
  } catch {
    halt()
    error.value = 'Could not play this recording.'
  }
}
async function choose() {
  if (pending.value || composing.value) return
  pending.value = true
  error.value = ''
  try {
    const result = await pickPhoto()
    if (!result) return
    if (dead) {
      await discardMedia(result)
      return
    }
    await discardMedia(photo.value)
    photo.value = result
    follow()
  } catch (e) {
    if (!/cancel|abort/i.test(String(e))) problem(e, 'Could not open the photo. Try another image.')
  } finally {
    pending.value = false
  }
}
async function begin() {
  if (pending.value || recording.value || sound.value) return
  const id = ++session
  halt()
  error.value = ''
  pending.value = true
  try {
    const end = await record()
    if (dead || suspended || session !== id) {
      voice.value = false
      await end(true)
      return
    }
    endRecording = end
    recording.value = true
    elapsed.value = 0
    const start = Date.now()
    timer = setInterval(() => {
      elapsed.value = Math.floor((Date.now() - start) / 1000)
      if (elapsed.value >= 60) void finish()
    }, 250)
  } catch (e) {
    voice.value = false
    problem(e)
  } finally {
    pending.value = false
  }
}
async function finish(discard = false) {
  if (!endRecording) return
  clearInterval(timer)
  recording.value = false
  pending.value = true
  const end = endRecording
  endRecording = undefined
  const id = session
  try {
    const clip = await end(discard)
    if (id !== session || dead) {
      await discardMedia(clip)
      return
    }
    sound.value = clip
    elapsed.value = Math.max(1, elapsed.value)
  } catch (e) {
    problem(e)
  } finally {
    pending.value = false
    voice.value = false
  }
}
async function cancel() {
  clearTimeout(hold)
  session++
  halt()
  voice.value = false
  if (recording.value) await finish(true)
  await discardMedia(photo.value)
  await discardMedia(sound.value)
  photo.value = ''
  sound.value = ''
}
function suspend() {
  suspended = true
  clearTimeout(hold)
  halt()
  if (recording.value) void finish(true)
}
function resume() {
  suspended = false
}
let hold: ReturnType<typeof setTimeout> | undefined,
  held = false
function voiceTouch(e: { action: string }) {
  if (e.action === 'down') {
    held = false
    clearTimeout(hold)
    if (!pending.value && !recording.value)
      hold = setTimeout(() => {
        held = true
        void begin()
      }, 350)
  } else if (e.action === 'up' || e.action === 'cancel') {
    clearTimeout(hold)
    if (held) {
      if (recording.value) void finish(e.action === 'cancel')
      else session++
    }
  }
}
function voiceTap() {
  if (!held) void (recording.value ? finish() : begin())
  held = false
}
function action() {
  if (pending.value) return
  if (hasContent.value) void send()
  else if (recording.value) void finish()
  else voice.value = !voice.value
}
async function send() {
  if (!ready.value || !hasContent.value || pending.value || recording.value) return
  halt()
  pending.value = true
  error.value = ''
  const value: Message = {
    id: Date.now() + '-' + Math.random().toString(36).slice(2),
    me: true,
    text: draft.value.trim() || undefined,
    photo: photo.value || undefined,
    sound: sound.value || undefined,
    seconds: sound.value ? elapsed.value : undefined,
  }
  const typed = draft.value
  try {
    if (!temporary.value) await store({ op: 'write', value })
    messages.value.push(value)
    if (draft.value === typed) draft.value = ''
    photo.value = ''
    sound.value = ''
    voice.value = false
    shouldFollow = true
    follow(true)
    await nextTick()
    if (typed) input.value?.nativeView.focus()
  } catch {
    error.value = 'Message not saved. Your draft is still here. Tap Send to retry.'
  } finally {
    pending.value = false
  }
}
async function menu() {
  if (!ready.value || pending.value || recording.value || preview.value) return
  const choice = await Dialogs.action({
    title: 'Maya Chen',
    actions: ['About this demo', 'Reset conversation'],
    cancelButtonText: 'Cancel',
  })
  if (choice === 'About this demo')
    await Dialogs.alert({
      title: 'Local conversation',
      message:
        'Messages, photos and recordings stay on this device. Nothing is uploaded or sent to another person.',
      okButtonText: 'Got it',
    })
  if (
    choice === 'Reset conversation' &&
    (await Dialogs.confirm({
      title: 'Reset conversation?',
      message: 'This removes the messages, photos and recordings you added to this demo.',
      okButtonText: 'Reset',
      cancelButtonText: 'Cancel',
    }))
  ) {
    pending.value = true
    try {
      await cancel()
      if (!temporary.value) await store({ op: 'clear' })
      messages.value = initial.slice()
      preview.value = ''
      draft.value = ''
      error.value = ''
      shouldFollow = true
      follow()
    } catch (e) {
      problem(e, 'Could not reset the conversation. Please try again.')
    } finally {
      pending.value = false
    }
  }
}
onMounted(async () => {
  if (glass) {
    feed.value.nativeView.addScrollEdgeContainer(header.value.nativeView, 'top')
    feed.value.nativeView.addScrollEdgeContainer(dock.value.nativeView, 'bottom')
  }
  Application.on(Application.suspendEvent, suspend)
  Application.on(Application.resumeEvent, resume)
  Application.on(Application.systemAppearanceChangedEvent, appearance)
  stopWatching = watchKeyboard((height) => {
    inset.value = height
    follow()
  })
  try {
    const rows = await store({ op: 'read' })
    // Store only user messages. Bundled examples can then change without overwriting a conversation.
    const examples = new Set(['m0b', ...initial.map((item) => item.id)])
    messages.value = initial.concat(rows.filter((item) => !examples.has(item.id)))
  } catch (e) {
    console.warn('Local SQLite unavailable:', e)
    temporary.value = true
  } finally {
    ready.value = true
    follow()
  }
})
onUnmounted(() => {
  dead = true
  stopWatching?.()
  Application.off(Application.suspendEvent, suspend)
  Application.off(Application.resumeEvent, resume)
  Application.off(Application.systemAppearanceChangedEvent, appearance)
  clearInterval(timer)
  clearTimeout(scrollTimer)
  clearTimeout(hold)
  session++
  if (endRecording) void endRecording(true).finally(dispose)
  else dispose()
  if (!pending.value) {
    void discardMedia(photo.value)
    void discardMedia(sound.value)
  }
})
</script>
<template>
  <Page class="conversation" actionBarHidden="true">
    <GridLayout rows="auto,*,auto" :class="{ 'glass-ui': glass }" :iosOverflowSafeAreaEnabled="!glass">
      <!-- On iOS 26+ the conversation scrolls behind the native glass surfaces. -->
      <ScrollView iosScrollEdgeEffect="soft" :row="glass ? 0 : 1" :rowSpan="glass ? 3 : 1" ref="feed" @scroll="scrolled" @layoutChanged="follow()" class="chat-width">
        <StackLayout class="history" :paddingTop="glass ? topHeight : 0" :paddingBottom="glass ? dockHeight + inset + 12 : 12" @layoutChanged="follow()">
          <Label text="Today at 9:41 AM" class="timestamp" textAlignment="center" />
          <GridLayout
            v-for="(m, i) in messages"
            :key="m.id"
            :columns="m.me ? '22*,78*' : '78*,22*'"
            :class="[i && messages[i - 1].me === m.me ? 'compact' : 'separate', { first: i === 0 }]"
          >
            <StackLayout
              :col="m.me ? 1 : 0"
              :horizontalAlignment="m.me ? 'right' : 'left'"
              :accessibilityLabel="m.me ? 'You' : 'Maya Chen'"
            >
              <Image
                v-if="m.photo"
                class="photo"
                width="260"
                height="168"
                stretch="aspectFill"
                :src="media(m.photo)"
                accessible="true"
                accessibilityRole="button"
                @tap="preview = m.photo!"
                accessibilityLabel="View photo"
              />
              <GridLayout
                v-if="m.sound"
                class="bubble outgoing audio"
                columns="32,116,40"
                accessible="true"
                accessibilityRole="button"
                @tap="playback(m.sound!)"
                :accessibilityLabel="playing === m.sound ? 'Stop voice message' : 'Play voice message'"
              >
                <Image
                  :src="playing === m.sound ? '~/assets/pause.png' : '~/assets/play.png'"
                  width="24"
                  height="24"
                />
                <Image col="1" src="~/assets/waveform.png" width="112" height="32" />
                <Label col="2" class="duration" :text="m.seconds + '″'" textAlignment="right" />
              </GridLayout>
              <Label
                v-if="m.text"
                :class="['bubble', m.me ? 'outgoing' : 'incoming', { 'with-photo': m.photo }]"
                :text="m.text"
                textWrap="true"
              />
            </StackLayout>
          </GridLayout>
        </StackLayout>
      </ScrollView>
      <GridLayout ref="header" class="top chat-width" columns="48,*,48" @layoutChanged="measureChrome">
        <component :is="surface"
          col="1"
          columns="32,auto"
          iosGlassEffect="regular"
          horizontalAlignment="center"
          verticalAlignment="middle"
          class="identity"
        >
          <Image src="~/assets/flower.png" width="32" height="32" />
          <Label col="1" text="Maya Chen" class="contact" />
        </component>
        <component :is="surface"
          col="2"
          :iosGlassEffect="{ variant: 'regular', interactive: true }"
          class="circle"
          accessible="true"
          accessibilityRole="button"
          @tap="menu"
          accessibilityLabel="More options"
        >
          <Image width="24" height="24" :src="glyph('more')" />
        </component>
      </GridLayout>
      <StackLayout ref="dock" row="2" class="dock chat-width" :marginBottom="inset" @layoutChanged="measureChrome">
        <Label
          v-if="temporary"
          class="notice"
          text="Storage unavailable. New messages will disappear when you leave."
          textWrap="true"
        />
        <Label v-if="error" class="notice" :text="error" textWrap="true" @tap="error = ''" />
        <GridLayout v-if="photo" columns="72,*,44" class="attachment">
          <Image
            :src="media(photo)"
            stretch="aspectFill"
            height="58"
            class="thumb"
            accessibilityLabel="Selected photo"
          />
          <Label col="1" marginLeft="12" text="Photo ready" />
          <GridLayout
            col="2"
            class="icon"
            accessible="true"
            accessibilityRole="button"
            @tap="cancel"
            accessibilityLabel="Remove photo"
            ><Image :src="glyph('close')" width="24" height="24"
          /></GridLayout>
        </GridLayout>
        <component :is="surface" iosGlassEffect="regular" class="composer" columns="44,*,44">
          <GridLayout
            class="icon"
            col="0"
            accessible="true"
            accessibilityRole="button"
            @tap="composing ? cancel() : choose()"
            :accessibilityLabel="composing ? 'Cancel recording' : 'Choose photo'"
          >
            <Image :src="glyph(composing ? 'close' : 'plus')" width="24" height="24" />
          </GridLayout>
          <TextView
            v-if="!composing"
            ref="input"
            col="1"
            v-model="draft"
            class="draft"
            hint="Type a message"
            returnKeyType="send"
            @returnPress="send"
            @focus="follow()"
          />
          <Label
            v-else-if="sound"
            col="1"
            :text="(playing === sound ? 'Stop preview' : 'Preview') + '  ' + elapsed + '″'"
            class="voice"
            textAlignment="center"
            @tap="playback(sound)"
          />
          <Label
            v-else
            col="1"
            :text="recording ? 'Recording · ' + elapsed + 's' : pending ? 'Starting…' : 'Tap to record'"
            class="voice"
            :class="{ active: recording }"
            textAlignment="center"
            @touch="voiceTouch"
            @tap="voiceTap"
          />
          <GridLayout
            col="2"
            :class="['action', { send: hasContent || recording, active: recording }]"
            accessible="true"
            accessibilityRole="button"
            @tap="action"
            :accessibilityLabel="
              hasContent ? 'Send' : recording ? 'Stop recording' : voice ? 'Keyboard' : 'Voice message'
            "
          >
            <Image
              :src="
                recording
                  ? '~/assets/stop.png'
                  : hasContent
                    ? '~/assets/send.png'
                    : glyph(voice ? 'close' : 'wave')
              "
              width="24"
              height="24"
            />
          </GridLayout>
        </component>
      </StackLayout>
      <GridLayout
        v-if="preview"
        rowSpan="3"
        class="viewer"
        accessible="true"
        accessibilityRole="button"
        @tap="preview = ''"
        accessibilityLabel="Close photo"
      >
        <Image :src="media(preview)" width="100%" height="100%" stretch="aspectFit" />
        <Label text="Close" horizontalAlignment="right" verticalAlignment="top" class="dismiss" />
      </GridLayout>
    </GridLayout>
  </Page>
</template>
