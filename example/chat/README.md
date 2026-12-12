# Chat with Maya

[Run the examples](../README.md) · [Native controls](../vue/README.md) · [Runtime design](../../docs/design.md)

Open a local conversation with Maya Chen about tomorrow’s trip to the lake. Play the voice message for directions, then reply to “What time should we meet?” There is no account, server, real recipient or automatic reply. Your messages and attachments stay on your device.

## Try it

- **Text:** Type a reply and tap Send. On desktop, Enter sends and Shift+Enter inserts a line break. Selecting a candidate in an input method editor does not send a message. Scroll up to read earlier messages.
- **Photos:** Tap **+**, choose a picture and review the thumbnail. Remove it without losing your draft, or send it with a caption. Tap a photo in the conversation to enlarge it. The browser accepts PNG, JPEG, WebP and GIF up to 16 MB and saves a resized, still JPEG.
- **Voice:** Tap the waveform and then **Tap to record**. Stop, preview and send, or cancel. You can also hold the recording control and release it to stop. Recordings are limited to 60 seconds. The microphone is requested only when you start recording. Text, photos and playback do not require microphone access.
- **Storage:** Reload or reopen the app to see your messages. Use **More options → About this demo** for the privacy notice or **Reset conversation** to remove messages and attachments added in the demo. Reset requires confirmation and does not clear other site data.

## How it works

All platforms share [Chat.vue](src/Chat.vue), [the message model and SQL](src/messages.ts), and [the stylesheet](src/app.css). The design draws on MoxChat’s grouped bubbles and composer without using its accounts, network or React Native code. A fixed header and composer surround a single scrolling message stream. On wide screens `.ns-web` limits the reading width. On iOS 26+, the profile, menu and composer use NativeScript’s native `LiquidGlass` and the message stream scrolls beneath them. Earlier iOS versions, Android and Web use `GridLayout` instead. The composer follows keyboard frame changes on iOS, window resizing on Android and the visual viewport on Web.

| Capability | iOS and Android | Web |
| --- | --- | --- |
| Platform adapter | [services.ts](src/services.ts) | [services.web.ts](src/services.web.ts) |
| Photo selection | NativeScript ImagePicker | Browser file picker |
| Voice | NativeScript Community Audio | `getUserMedia`, `MediaRecorder` and HTML audio |
| Persistence | SQLite and app-private media files | [SQLite WASM worker](src/database.worker.ts), OPFS and encoded attachments |

Recording in a simulator requires a working audio input on the host. A simulator may grant permission even when no input exists. The app discards empty recordings and lets you keep typing.

Use HTTPS or localhost for microphone access. Browsers without persistent storage, including some private browsing sessions, display a warning and keep new messages only until the session ends. A failed write keeps the draft available for retry. The bundled English conversation is separate from user rows, so updates do not duplicate sample messages.

The lake photo is a resized copy of the generated alpine landscape used in MoxChat’s example conversation. The bundled directions are synthesized in English with meSpeak: “Turn left at the dock, then follow the trail past the trees. I will meet you by the water.” No network access or microphone permission is needed to play them.
