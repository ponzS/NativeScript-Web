// These implementations are shared with iOS and Android, not DOM imitations.
// The Vite resolver permits only reviewed dependencies and redirects their
// platform edges to the browser runtime.
export * from '@nativescript/core/core-types/index.js'
export { Trace } from '@nativescript/core/trace/index.js'
export { XmlParser, ParserEvent, ParserEventType } from '@nativescript/core/xml/index.js'
export { VirtualArray } from '@nativescript/core/data/virtual-array/index.js'
export {
  AccessibilityLiveRegion,
  AccessibilityRole,
  AccessibilityState,
  AccessibilityTrait,
  FontScaleCategory,
  VALID_FONT_SCALES,
  getLastFocusedViewOnPage,
} from '@nativescript/core/accessibility/accessibility-common.js'
export {
  Property,
  CoercibleProperty,
  InheritedProperty,
  CssProperty,
  InheritedCssProperty,
  ShorthandProperty,
  CssAnimationProperty,
  makeParser,
  makeValidator,
} from '@nativescript/core/ui/core/properties/index.js'
export * from '@nativescript/core/ui/styling/style-properties.js'
export { Style } from '@nativescript/core/ui/styling/style/index.js'
export { PercentLength, FixedLength, Length } from '@nativescript/core/ui/styling/length-shared.js'
export {
  Font,
  FontStyle,
  FontWeight,
  FontVariationSettings,
} from '@nativescript/core/ui/styling/font-common.js'
export { Background } from '@nativescript/core/ui/styling/background-common.js'
export { LinearGradient } from '@nativescript/core/ui/styling/linear-gradient.js'
export { timeConverter, animationTimingFunctionConverter } from '@nativescript/core/ui/styling/converters.js'
export {
  CssAnimationParser,
  parseKeyframeDeclarations,
} from '@nativescript/core/ui/styling/css-animation-parser.js'
export {
  KeyframeAnimation,
  KeyframeAnimationInfo,
  KeyframeDeclaration,
  KeyframeInfo,
} from '@nativescript/core/ui/animation/keyframe-animation.js'
export { Color } from './color.js'
export { CSSUtils } from '@nativescript/core/css/system-classes.js'
export { parseCSSShadow } from '@nativescript/core/ui/styling/css-shadow.js'
export { parseCSSStroke } from '@nativescript/core/ui/styling/css-stroke.js'
