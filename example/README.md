# NativeScript examples

Each app uses the same source on iOS, Android and the Web. Choose a folder, install its dependencies and run it from there. `shared/` contains styles and native resources for the five smaller examples; it is not an app.

| Folder | Integration | Start here |
| --- | --- | --- |
| [typescript](typescript/src/app.ts) | NativeScript Core | Construct views, subscribe to changes and run an app without a framework. |
| [vue](vue/README.md) | NativeScript Vue | Search 36 gallery entries and compare controls, layouts, properties and events. |
| [angular](angular/src/main.ts) | NativeScript Angular | A standalone component with an inline template and event bindings. |
| [react](react/src/Controls.tsx) | React NativeScript | JSX and hooks driving native controls. |
| [svelte](svelte/src/Controls.svelte) | Svelte Native | Reactive assignments and a NativeScript component template. |
| [solid](solid/src/Controls.tsx) | NativeScript Solid | Signals and the universal JSX renderer. |
| [chat](chat/README.md) | NativeScript Vue | A local conversation with photos, audio, SQLite and a browser adapter. |

## Run from this repository

```sh
npm ci
npm run build
cd example/vue  # or another app in the table
npm ci
npx ns-web dev
```

The examples depend on `file:../..`, so build the root package first. Use `npx ns-web doctor` to check the module graph, `npx ns-web build` for a static site and `npx ns-web preview` to serve it. No native SDK is needed for these commands.

For native runs, install the [NativeScript CLI and platform SDKs](https://docs.nativescript.org/setup/), then run `ns run ios --emulator` or `ns run android --emulator` in the same app folder.

## Compare the controls

In the TypeScript, Angular, React, Svelte and Solid projects, type a name, drag the slider and tap **Tap me**. The greeting, progress bar and counter should update. Turn the switch off to disable the slider and tap button. **Reset** restores the initial state. The apps share [styles](shared/controls.css), not a renderer or generated UI.

For a platform-specific feature, compare [services.ts](chat/src/services.ts) and [services.web.ts](chat/src/services.web.ts). The same naming rule works with `.web.tsx`, `.web.vue` and `.web.svelte`. See [Web adapters](../README.md#web-adapters) for Core replacements and plugin aliases.
