# Native controls

[Run the examples](../README.md) · [Chat](../chat/README.md) · [Runtime design](../../docs/design.md)

Compare the default appearance of NativeScript controls on iOS, Android and Web. The gallery uses the same Vue templates, data and initial properties on each platform. The catalog and explanatory text have their own styles; controls in the preview use platform defaults unless a change is noted or you explicitly override a property. The Android segmented control uses a lighter selection color for contrast.

## Start with a switch

Search for `Switch` or `toggle`, open the matching sample and tap the switch. Check the `checkedChange` event and its value. Turn off **Enabled** to disable the control. **Reset** restores the initial state and clears the event log. Go back to the catalog to find your search and scroll position preserved.

In **Button**, turn on **Override background**. Only the background color changes. Compare type, padding, keyboard focus and press feedback with the default control.

## What is included

The catalog covers NativeScript Core UI elements, not every API in the underlying OS SDKs. [samples.ts](src/samples.ts) defines the searchable names, purposes, related elements and Vue snippets. [Detail.vue](src/Detail.vue) renders the actual controls. Related elements such as `Span` and `ActionItem` are searchable within their parent examples.

| Area | Controls and related elements |
| --- | --- |
| Navigation | `Frame`, `Page`, `ActionBar`, `ActionItem`, `NavigationButton` |
| Layouts | `StackLayout`, `GridLayout`, `FlexboxLayout`, `WrapLayout`, `DockLayout`, `AbsoluteLayout`, `RootLayout` |
| Containers | `ContentView`, `ProxyViewContainer`, `Placeholder`, `SplitView` |
| Text and media | `Label`, `FormattedString`, `Span`, `Image`, `HtmlView`, `WebView` |
| Input | `Button`, `TextField`, `TextView`, `SearchBar` |
| Selection | `Switch`, `Slider`, `ListPicker`, `DatePicker`, `TimePicker` |
| Segments and tabs | `SegmentedBar`, `SegmentedBarItem`, `TabView`, `TabViewItem` |
| Lists | `ScrollView`, `ListView`, `Repeater` |
| Feedback | `ActivityIndicator`, `Progress` |
| Platform materials | `LiquidGlass`, `LiquidGlassContainer` |

**Dialogs** demonstrates `alert`, `confirm`, `prompt`, `login` and `action`. These are APIs, not embedded views. Use fictional input only. The demo displays the result, not login details.

## Platform differences

Mobile builds use NativeScript’s native views. The Web build uses DOM controls, CSS layout, browser history and a window of reusable rows for the 200-item list. Changing the Web preview theme does not change the platform label. Platform-specific examples stay searchable even where unavailable: the iPad split view and iOS 26 glass material are not imitated with screenshots or CSS effects.

See [Core UI exports](https://github.com/NativeScript/NativeScript/blob/main/packages/core/ui/index.ts), [Core layouts](https://github.com/NativeScript/NativeScript/blob/main/packages/core/ui/layouts/index.ts), the [NativeScript Vue 3.1.3 registry](https://unpkg.com/nativescript-vue@3.1.3/dist/nativescript/elements.js) and [built-in components](https://unpkg.com/nativescript-vue@3.1.3/dist/components/index.js).
