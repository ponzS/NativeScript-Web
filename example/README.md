# NativeScript Web examples

Two independent NativeScript Vue apps, each with one set of source files for iOS, Android and the browser. Both use English for app copy, accessibility labels and permission explanations. System dialogs, keyboards and date formats follow the device locale.

| Project | Explore |
| --- | --- |
| [Chat](chat/README.md) | Send text, photos and voice messages in a private, local conversation. Compare keyboard behavior and SQLite storage. |
| [Native controls](components/README.md) | Try the default controls, change properties and compare events and platform behavior. |

## Run from this repository

The examples link to the local `ns-web` package. Build it once before installing either example:

```sh
npm ci
npm run build
cd example/chat  # or example/components
npm ci
npx ns-web dev
```

Run the following commands from the selected app directory:

| Command | Result |
| --- | --- |
| `npx ns-web dev` | Start Vite with hot updates. |
| `npx ns-web build` | Build static files in the app’s `dist/web/`. |
| `npx ns-web preview` | Serve the production build locally. |
| `ns run ios --emulator` | Run the native iOS app in the simulator. |
| `ns run android --emulator` | Run the native Android app in an emulator. |

Native runs require the [NativeScript CLI and platform SDKs](https://docs.nativescript.org/setup/). No native SDK is required for the browser. Both examples use public APIs, not private runtime imports. The gallery does not depend on the chat’s media or SQLite packages.
