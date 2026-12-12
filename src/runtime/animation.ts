import type { View } from './view.js'
import { cssValue } from '../styles/values.js'
export interface AnimationOptions {
  duration?: number
  delay?: number
  iterations?: number
  curve?: string
  opacity?: number
  rotate?: number
  scale?: { x: number; y: number }
  translate?: { x: number; y: number }
  backgroundColor?: unknown
  width?: number
  height?: number
}
type Definition = AnimationOptions & { target: View }
export function _resolveAnimationCurve(curve = 'ease-out') {
  return CSS.supports('animation-timing-function', curve) ? curve : 'ease-out'
}
export class Animation {
  private active = new Set<globalThis.Animation>()
  isPlaying = false
  constructor(
    public animationDefinitions: Definition[],
    public playSequentially = false,
  ) {}
  cancel() {
    for (const item of this.active) item.cancel()
  }
  private async run({
    target,
    duration = 250,
    delay,
    iterations,
    curve,
    scale,
    translate,
    rotate,
    ...opts
  }: Definition) {
    const end: Keyframe = {}
    const next: Record<string, unknown> = {}
    for (const key of ['opacity', 'backgroundColor', 'width', 'height'] as const) {
      if (opts[key] == null) continue
      next[key] = opts[key]
      end[key] = cssValue(key, opts[key])[1]
    }
    if (scale) {
      end.scale = `${scale.x} ${scale.y}`
      next.scaleX = scale.x
      next.scaleY = scale.y
    }
    if (translate) {
      end.translate = `${translate.x}px ${translate.y}px`
      next.translateX = translate.x
      next.translateY = translate.y
    }
    if (rotate != null) {
      end.rotate = `${rotate}deg`
      next.rotate = rotate
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const anim = target.element.animate([{}, end], {
      duration: reduce ? 0 : duration,
      delay: reduce ? 0 : delay,
      iterations: reduce ? 1 : iterations,
      easing: _resolveAnimationCurve(curve),
      fill: 'forwards',
    })
    this.active.add(anim)
    try {
      await anim.finished
      Object.assign(target, next)
    } finally {
      anim.cancel()
      this.active.delete(anim)
    }
  }
  async play() {
    if (this.isPlaying) throw Error('Animation already playing')
    this.isPlaying = true
    try {
      if (this.playSequentially) for (const def of this.animationDefinitions) await this.run(def)
      else await Promise.all(this.animationDefinitions.map((def) => this.run(def)))
    } finally {
      this.isPlaying = false
    }
  }
}
