import {
  Application,
  File,
  ImageSource,
  LiquidGlass,
  knownFolders,
  isAndroid,
  isIOS,
  path,
  type TextView,
} from '@nativescript/core'
import { supportsGlass } from '@nativescript/core/utils/constants'
import { registerElement } from 'nativescript-vue'
import { create, ImagePickerMediaType } from '@nativescript/imagepicker'
import { openOrCreate } from '@nativescript-community/sqlite'
import { TNSRecorder, TNSPlayer } from '@nativescript-community/audio'
import { schema, insert, read, clear, type Request, type Message } from './messages'

export const glass = supportsGlass()
if (glass) {
  class ChatGlass extends LiquidGlass {
    override initNativeView() {
      super.initNativeView()
      // NativeScript sizes the surface. UIKit must not shrink it again when the keyboard resizes the dock.
      this.ios.autoresizingMask = UIViewAutoresizing.None
    }
  }
  registerElement('LiquidGlass', () => ChatGlass, { viewFlags: 4 })
}

let db: ReturnType<typeof openOrCreate> | undefined
const folder = () => knownFolders.documents().getFolder('conversation-media')
export function media(src: string) {
  return src.startsWith('~/') ? src : path.join(folder().path, src)
}
export function discardMedia(src?: string) {
  if (src && !src.startsWith('~/') && !src.includes('/') && File.exists(media(src)))
    return File.fromPath(media(src)).remove()
}
export async function store({ op, value }: Request): Promise<Message[]> {
  if (!db) {
    db = openOrCreate('conversation.db')
    await db.execute(schema)
  }
  if (op === 'write' && value) await db.execute(insert, [value.id, JSON.stringify(value)])
  if (op === 'clear') {
    await db.execute(clear)
    await folder().clear()
  }
  if (op === 'read') return (await db.select(read)).map((row) => JSON.parse(String(row.body)))
  return []
}
export async function pickPhoto() {
  const picker = create({
    mode: 'single',
    mediaType: ImagePickerMediaType.Image,
    resolveWhenDismissed: true,
    android: { use_photo_picker: true },
  })
  const auth = await picker.authorize()
  // ImagePicker 6 may report authorized for a denied string-valued permission.
  const status = isIOS ? PHPhotoLibrary.authorizationStatus() : undefined
  if (
    !auth.authorized ||
    (isIOS && (status === PHAuthorizationStatus.Denied || status === PHAuthorizationStatus.Restricted))
  )
    throw Error('Allow photo access in Settings to choose a picture.')
  const [selection] = await picker.present()
  if (!selection) return
  const name = Date.now() + '.jpg'
  selection.asset.options = { width: 1440, height: 1440, keepAspectRatio: true }
  const source = await ImageSource.fromAsset(selection.asset)
  // The iOS picker can return the full-resolution asset despite the size request.
  const maxSize = 1440 / (isIOS ? source.ios.scale : 1)
  const image = Math.max(source.width, source.height) > maxSize ? await source.resizeAsync(maxSize) : source
  if (!(await image.saveToFileAsync(media(name), 'jpg', 85))) {
    await discardMedia(name)
    throw Error('Could not save this photo.')
  }
  return name
}
let recording: TNSRecorder | undefined
let playing: TNSPlayer | undefined
export async function record() {
  const recorder = (recording = new TNSRecorder())
  const name = Date.now() + '.m4a'
  try {
    // The iOS plugin does not settle start() when permission is denied.
    if (isIOS) {
      const allowed = await new Promise<boolean>((resolve) =>
        AVAudioSession.sharedInstance().requestRecordPermission(resolve),
      )
      if (!allowed) throw Object.assign(Error('Microphone access denied'), { name: 'NotAllowedError' })
    }
    if (isAndroid && !(await recorder.hasRecordPermission())) {
      await recorder.requestRecordPermission()
      if (!(await recorder.hasRecordPermission()))
        throw Object.assign(Error('Microphone access denied'), { name: 'NotAllowedError' })
      // Android reports permission results before resuming the activity.
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    await recorder.start({
      filename: media(name),
      channels: 1,
      sampleRate: isIOS ? 48000 : 44100,
      sessionCategory: isIOS ? AVAudioSessionCategoryPlayAndRecord : undefined,
      format: isAndroid ? 2 : undefined,
      android: { encoder: 3 },
      sessionCategoryOptions: 0,
    })
  } catch (error) {
    recording = undefined
    await recorder.dispose().catch(() => {})
    await discardMedia(name)
    throw error
  }
  return async (discard = false) => {
    try {
      try {
        await recorder.stop()
      } finally {
        recording = undefined
        await recorder.dispose()
      }
      if (discard) {
        await discardMedia(name)
        return ''
      }
      // A simulator without an audio input may produce only the MPEG-4 header.
      if (!File.exists(media(name)) || File.fromPath(media(name)).size < 128)
        throw Error('Recording contains no audio. Check your microphone and try again.')
      return name
    } catch (error) {
      await discardMedia(name)
      // MediaRecorder.stop() throws if cancelled before the first audio frame.
      if (discard) return ''
      throw error
    }
  }
}
export async function play(src: string, ended: () => void) {
  stopPlayback()
  const player = (playing = new TNSPlayer())
  const file = src.startsWith('~/') ? path.join(knownFolders.currentApp().path, src.slice(2)) : media(src)
  await player.playFromFile({ audioFile: file, loop: false, completeCallback: ended, errorCallback: ended })
}
export function stopPlayback() {
  const old = playing
  playing = undefined
  if (old) void old.dispose()
}
export function dispose() {
  stopPlayback()
  if (recording) void recording.dispose()
  if (db) void db.close()
  db = undefined
}

export function watchKeyboard(update: (inset: number) => void) {
  if (!isIOS) return () => {}
  const center = NSNotificationCenter.defaultCenter
  const listener = center.addObserverForNameObjectQueueUsingBlock(
    UIKeyboardWillChangeFrameNotification,
    null,
    NSOperationQueue.mainQueue,
    (notification) => {
      const frame = notification.userInfo?.objectForKey(UIKeyboardFrameEndUserInfoKey)?.CGRectValue
      if (!frame) return
      const screen = UIScreen.mainScreen.bounds.size
      const bottom = Application.getRootView()?.nativeView?.window?.safeAreaInsets?.bottom ?? 0
      const overlap = screen.height - frame.origin.y - bottom
      update(frame.size.width >= screen.width ? Math.max(0, overlap) : 0)
    },
  )
  return () => center.removeObserver(listener)
}
export function fitDraft(view: TextView) {
  if (isAndroid && view?.android) {
    if (view.android.getMaxLines() !== 5) view.android.setMaxLines(5)
    return
  }
  if (!isIOS || !view?.ios) return
  const textView = view.ios as UITextView
  const width = textView.bounds.size.width
  if (!width) return
  const height = textView.sizeThatFits(CGSizeMake(width, 10000)).height
  view.height = Math.max(44, Math.min(136, Math.ceil(height)))
}
