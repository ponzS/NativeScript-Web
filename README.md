# NativeScript Web

English · [简体中文](https://github.com/ponzS/NativeScript-Web/blob/main/README_ZH.md)

[![npm version](https://img.shields.io/npm/v/ns-web.svg?logo=npm&label=npm)](https://www.npmjs.com/package/ns-web)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/ponzS/NativeScript-Web/blob/main/LICENSE)

Run your NativeScript Vue app on **iOS, Android and the Web** from one codebase. Keep your existing entry point, Vue components and styles. There’s no separate Web project to maintain.

[![The same Local Chat conversation with a lake photo and a voice message on iOS, Android and Web, from left to right](https://raw.githubusercontent.com/ponzS/NativeScript-Web/main/docs/images/chat-comparison.png)](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat)

The [Local Chat example](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat) above uses the same Vue page on an iPhone simulator, an Android emulator and Chromium. Explore the [control gallery](https://github.com/ponzS/NativeScript-Web/tree/main/example/components) to compare 36 interactive examples across platforms.

## Installation

From the root of an existing NativeScript Vue project, install the CLI as a development dependency:

```sh
npm install -D ns-web
```

Use Node.js 22.12+ or 24 LTS. Tested with `nativescript-vue` 3.1.3 and `@nativescript/core` 9.1.4. You don’t need a mobile SDK to run the Web build.

## Usage

Start the development server and open the app in your browser:

```sh
npx ns-web dev
```

The CLI reads `package.json` and `nativescript.config.ts` to find your app. Changes to Vue templates and styles update in the browser. No `index.html` or Vite configuration is required.

Build and preview a static site:

```sh
npx ns-web build
npx ns-web preview
```

Deploy the contents of `dist/web/` over HTTP(S). The default relative base also works under a subdirectory. Use a dedicated output directory: builds do not clear unrelated files.

| Command | Purpose |
| --- | --- |
| `npx ns-web dev --port 8080 --no-open` | Use a specific port without opening the browser. |
| `npx ns-web dev --host` | Allow devices on your local network to connect. |
| `npx ns-web build --out-dir dist/site --base /app/` | Set the output directory and deployment URL prefix. |
| `npx ns-web doctor` | Check the production module graph without writing files. This does not execute native APIs. |

### Styling

Controls have light and dark defaults. Override one property without losing the others. Use `.ns-web` for browser-only rules, just as you would use `.ns-ios` or `.ns-android` for native styles.

```css
Button { background-color: #3754b5; }
.ns-web .conversation { max-width: 760px; }
.ns-web.ns-dark .incoming { background-color: #292a2f; }
```

Scoped Vue styles work too. `--theme ios` and `--theme android` preview different proportions without changing the platform. `--theme unstyled` keeps layout rules but removes the default control theme.

### Native plugins and configuration

If a plugin has no browser implementation, put the native import in `services.ts` and provide the same interface in `services.web.ts`. Import `./services` from your shared component. The Web build selects the `.web.ts` file first. See how [Local Chat handles media and SQLite](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat/src).

For a nonstandard project, you can add `ns-web.config.ts`:

```ts
import { defineConfig } from 'ns-web'

export default defineConfig({
  entry: 'src/app.ts',
  outDir: 'dist/web',
  base: './',
  theme: 'web',
  server: { port: 5173, open: false },
  aliases: { '@nativescript/example': './src/example.web.ts' }
})
```

## How it works

1. **Vite loads the existing app.** The CLI provides an HTML shell and startup module in memory. It doesn’t rewrite your source files or generate a second project.
2. **The official NativeScript Vue renderer creates views.** Native builds still use NativeScript Core. For Web, Vite resolves supported `@nativescript/core` imports in both your app and the renderer to a TypeScript implementation. `__WEB__` is true; `__IOS__`, `__APPLE__` and `__ANDROID__` are false.
3. **The browser renders the views.** A `Button` uses an HTML button, `GridLayout` uses CSS Grid, and `ListView` reuses a window of rows. The Web runtime maps browser events back to NativeScript events such as `tap` and `textChange`.

### Compatibility

The runtime covers a subset of NativeScript Core. Lists use fixed-height rows (48 by default). Browser history follows the live `Frame` stack but cannot recreate arbitrary Vue components after a reload. `HtmlView` supports a restricted set of formatting tags, and `WebView` uses a sandboxed iframe without scripts. Native-only SDKs and platform materials require explicit Web alternatives.

See the [design document](https://github.com/ponzS/NativeScript-Web/blob/main/docs/design.md) and [example setup](https://github.com/ponzS/NativeScript-Web/tree/main/example) for details.

### Running the repository tests

```sh
npm ci
npm test
npm --prefix example/components ci
npm --prefix example/chat ci
npx playwright install chromium webkit
npm run test:browser
BROWSER_ENGINE=webkit npm run test:browser
```

The browser tests run both production apps under a subdirectory and a development fixture with hot updates. They use simulated microphone input. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## License

NativeScript Web is released under the [MIT License](https://github.com/ponzS/NativeScript-Web/blob/main/LICENSE). You may use, modify and distribute it, including commercially, provided you retain the copyright and permission notices. The software is provided without warranty.
