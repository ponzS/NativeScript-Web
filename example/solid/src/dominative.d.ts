declare module 'dominative' {
  import type { ContentView, Page } from '@nativescript/core'
  export const document: ContentView & { body: Page }
}
