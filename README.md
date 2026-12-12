# NativeScript Web

English · [简体中文](https://github.com/ponzS/NativeScript-Web/blob/main/README_ZH.md)

[![npm version](https://img.shields.io/npm/v/nativescript-web.svg?logo=npm&label=npm)](https://www.npmjs.com/package/nativescript-web)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/ponzS/NativeScript-Web/blob/main/LICENSE)

Run your NativeScript app on **iOS, Android and the Web** from one codebase. Keep your entry point, views and styles. There’s no second Web project to maintain.

[![The same Local Chat conversation with a lake photo and a voice message on iOS, Android and Web, from left to right](https://raw.githubusercontent.com/ponzS/NativeScript-Web/main/docs/images/chat-comparison.png)](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat)

[Local Chat](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat) running on an iPhone simulator, an Android emulator and Chromium. On iOS 26+, the header and composer use native Liquid Glass. Other platforms use ordinary layout containers.

## Installation

From an existing NativeScript project with its dependencies installed:

```sh
npm install -D nativescript-web
```

Use Node.js 22.12+ or 24 LTS. No mobile SDK is needed for the Web build. The reference version is `@nativescript/core` 9.1.4.

## Usage

```sh
npx ns-web dev       # Start Vite and open a browser
npx ns-web build     # Build a static site in dist/web/
npx ns-web preview   # Serve the production build locally
npx ns-web doctor    # Check the module graph without running the app
```

The CLI reads `package.json` and `nativescript.config.ts`. No `index.html`, Web entry point or Vite config is required. Use `dev --port 8080 --no-open` to choose a port, or `dev --host` for LAN access. Deploy `dist/web/` over HTTP(S). The default base is relative; use `build --out-dir dist/site --base /app/` to change it.

### Examples

The [examples](https://github.com/ponzS/NativeScript-Web/tree/main/example) use real NativeScript integrations. Start with [TypeScript](https://github.com/ponzS/NativeScript-Web/tree/main/example/typescript) for Core without a framework. Compare the same interactive controls in [Angular](https://github.com/ponzS/NativeScript-Web/tree/main/example/angular), [React](https://github.com/ponzS/NativeScript-Web/tree/main/example/react), [Svelte](https://github.com/ponzS/NativeScript-Web/tree/main/example/svelte) and [Solid](https://github.com/ponzS/NativeScript-Web/tree/main/example/solid). The [Vue gallery](https://github.com/ponzS/NativeScript-Web/tree/main/example/vue) has 36 entries, including layouts, navigation and dialogs. Each project pins its own dependencies. These examples demonstrate specific compiler and renderer combinations, not every template or plugin.

### Overriding built-in CSS

**All built-in CSS is overridable.** `base.css` supplies layout and state rules; `controls.css` supplies light and dark control defaults. They use named cascade layers (`ns-layout`, `ns-theme`, `ns-state`). Put ordinary, **unlayered** rules in `app.css` or a component stylesheet. A matching declaration wins over the built-in layers without `!important`. Properties you don’t set keep their defaults.

```css
.ns-root { --ns-accent: #3754b5; --ns-corner: 12px; }
Button { border-radius: 18px; }
.ns-web .conversation { max-width: 760px; }
.ns-web.ns-dark .incoming { background-color: #292a2f; }
```

Use `.ns-web` like `.ns-ios` or `.ns-android`. Global rules belong in the app stylesheet; scoped styles apply to their component. `--theme unstyled` removes the control theme but keeps layout. `--theme ios` and `--theme android` preview proportions without changing the platform. Explicit view properties and inline styles follow normal inline precedence. Overriding layout, hidden state or virtual row geometry can change behavior.

### Web adapters

**Same path, same base name, `.web` before the extension.** In the app source directory, both development and production prefer the Web variant. Keep imports in shared code unchanged. If the variant is missing, the common file is used.

| Shared import or entry | Web chooses first | Common file |
| --- | --- | --- |
| `./services` | `services.web.ts` | `services.ts` |
| `./homepage` or `./homepage.tsx` | `homepage.web.tsx` | `homepage.tsx` |
| `./home.vue` | `home.web.vue` | `home.vue` |
| `./Controls.svelte` | `Controls.web.svelte` | `Controls.svelte` |
| `./feature` (directory) | `feature/index.web.ts` | `feature/index.ts` |
| App stylesheet | `app.web.css` | `app.css` |

`home.web.vue` does **not** replace `homepage.vue`. The same convention applies to `.js`, `.jsx`, `.mjs`, `.css` and `.scss` imports. Use explicit extensions to disambiguate components. A variant replaces the module, not individual lines; export the same interface. For example, [Chat](https://github.com/ponzS/NativeScript-Web/tree/main/example/chat/src) imports `./services` and keeps native SQLite and audio imports out of `services.web.ts`.

If a library imports Core directly, replace a named export in an optional `ns-web.config.ts`. Use `aliases` for a whole plugin or a specific module path:

```ts
import { defineConfig } from 'nativescript-web'

export default defineConfig({
  core: { NativeWindow: './src/window.web.ts' },
  aliases: { '@nativescript/example': './src/example.web.ts' }
})
```

`window.web.ts` must export a **named** `NativeWindow` implementing the operations your app needs. Do not reimport that same replacement from Core. The alias file must provide the plugin exports your code uses. Neither setting changes native builds. Run `doctor` to catch missing imports, then test runtime calls in the browser.

## How it works

Vite provides the HTML shell in memory and loads the existing entry. Your app can construct views directly or use its NativeScript renderer. Web builds resolve Core imports to a shared TypeScript runtime. It reuses portable Core modules and maps platform operations to browser APIs. A `Button` uses a real HTML button, `GridLayout` uses CSS Grid, and `ListView` recycles visible rows. Browser input flows back through NativeScript events such as `tap` and `textChange`. `__WEB__` is true; `__IOS__`, `__APPLE__` and `__ANDROID__` are false.

### Compatibility

See the [Core export inventory](https://github.com/ponzS/NativeScript-Web/blob/main/docs/core-api.md) and [design](https://github.com/ponzS/NativeScript-Web/blob/main/docs/design.md). A matching export is not a guarantee of full API parity.

- `Http` uses Fetch and obeys CORS. `Connectivity` reports online/offline; an unknown online transport falls back to Wi-Fi.
- `File` and `Folder` use a virtual filesystem backed by origin-local storage for small files, subject to browser quotas. They cannot read arbitrary device paths. Use asynchronous reads for bundled assets. Wait for image decoding before reading dimensions.
- Lists require fixed-height rows (48 by default). Browser history tracks the live `Frame` stack, not arbitrary components after a reload. `HtmlView` limits formatting; `WebView` uses a script-free sandbox.
- UIKit, Android SDK objects and native binaries need [Web adapters](#web-adapters). Layout fallbacks preserve content, not native materials. Framework-specific compilation, routing and plugins need separate verification.

### Repository tests

```sh
npm ci
npm run check
npm test
for app in typescript vue angular react svelte solid chat; do npm --prefix example/$app ci; done
npx playwright install chromium webkit
npm run test:browser
BROWSER_ENGINE=webkit npm run test:browser
```

Tests cover production apps under a subdirectory, development servers, platform files, CSS overrides, Core services, hot updates and simulated microphone input. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## License

[MIT](https://github.com/ponzS/NativeScript-Web/blob/main/LICENSE). You may use, modify and distribute the software, including commercially, provided you retain the copyright and permission notices. The software is provided without warranty.
