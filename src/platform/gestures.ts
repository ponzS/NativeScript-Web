import type { View } from '../runtime/view.js'

export enum GestureTypes {
  tap = 1,
  doubleTap = 2,
  pinch = 4,
  pan = 8,
  swipe = 16,
  rotation = 32,
  longPress = 64,
  touch = 128,
}
export enum GestureStateTypes {
  cancelled = 0,
  began = 1,
  changed = 2,
  ended = 3,
}
export enum SwipeDirection {
  right = 1,
  left = 2,
  up = 4,
  down = 8,
}
export enum TouchAction {
  down = 'down',
  up = 'up',
  move = 'move',
  cancel = 'cancel',
}

export const GestureEvents = {
  gestureAttached: 'gestureAttached',
  touchDown: 'touchDown',
  touchUp: 'touchUp',
}
const names = ['doubleTap', 'pinch', 'rotation', 'pan', 'swipe', 'longPress', 'touch']
type Callback = (event: any) => void
export class GesturesObserver {
  private target?: View
  private events = ''
  private handler: Callback
  constructor(target: View, callback: Callback, context?: unknown) {
    this.target = target
    this.handler = callback.bind(context ?? target)
  }
  observe(type: GestureTypes) {
    this.disconnect()
    this.events = ['tap', ...names]
      .filter((n) => type & GestureTypes[n as keyof typeof GestureTypes])
      .join(',')
    if (this.events) this.target?.on(this.events, this.handler)
  }
  disconnect() {
    if (this.events) this.target?.off(this.events, this.handler)
    this.events = ''
  }
}
export function observe(target: View, type: GestureTypes, callback: Callback, context?: unknown) {
  const observer = new GesturesObserver(target, callback, context)
  observer.observe(type)
  return observer
}
export function needsPointer(view: View) {
  return names.some((name) => view.hasListeners(name))
}

// Keep native clicks, scrolling and text selection in charge. Only a subscribed
// gesture needs pointer tracking, and an interrupted sequence never emits a swipe.
export function bindPointer(view: View) {
  const el = view.element,
    controller = new AbortController(),
    { signal } = controller
  let start: PointerEvent | undefined,
    timer: number | undefined,
    dragging = false
  const stop = () => {
    window.clearTimeout(timer)
    start = undefined
    dragging = false
  }
  const fingers = new Map<number, PointerEvent>()
  let initial: { distance: number; angle: number } | undefined
  signal.addEventListener('abort', () => {
    stop()
    fingers.clear()
  })
  el.addEventListener(
    'dblclick',
    (event) => view.emit('doubleTap', { event, view, type: GestureTypes.doubleTap }),
    { signal },
  )
  for (const action of Object.values(TouchAction)) {
    el.addEventListener(
      'pointer' + action,
      (event) => {
        const e = event as PointerEvent
        if (!view.isEnabled || !view.isUserInteractionEnabled) return
        if (view.hasListeners('pinch') || view.hasListeners('rotation')) {
          if (action === 'down' || fingers.has(e.pointerId)) fingers.set(e.pointerId, e)
          const ending = action === 'up' || action === 'cancel'
          if (fingers.size === 2) {
            stop()
            const [a, b] = fingers.values()
            const x = b.clientX - a.clientX,
              y = b.clientY - a.clientY,
              distance = Math.hypot(x, y),
              angle = Math.atan2(y, x)
            const state = ending
              ? action === 'up'
                ? GestureStateTypes.ended
                : GestureStateTypes.cancelled
              : initial
                ? GestureStateTypes.changed
                : GestureStateTypes.began
            initial ??= { distance: distance || 1, angle }
            const data = {
              view,
              event: e,
              state,
              focusX: (a.clientX + b.clientX) / 2 - el.getBoundingClientRect().left,
              focusY: (a.clientY + b.clientY) / 2 - el.getBoundingClientRect().top,
            }
            view.emit('pinch', { ...data, type: GestureTypes.pinch, scale: distance / initial.distance })
            view.emit('rotation', {
              ...data,
              type: GestureTypes.rotation,
              rotation:
                (Math.atan2(Math.sin(angle - initial.angle), Math.cos(angle - initial.angle)) * 180) /
                Math.PI,
            })
            if (ending) {
              fingers.delete(e.pointerId)
              initial = undefined
            }
            return
          }
          if (ending) fingers.delete(e.pointerId)
        }
        if (!e.isPrimary) return
        const data = {
          event: e,
          view,
          getX: () => e.clientX - el.getBoundingClientRect().left,
          getY: () => e.clientY - el.getBoundingClientRect().top,
        }
        if (action === 'down') {
          stop()
          start = e
          if (el.isConnected && el.hasPointerCapture(e.pointerId) === false && e.buttons)
            el.setPointerCapture(e.pointerId)
          if (view.hasListeners('longPress'))
            timer = window.setTimeout(
              () => view.emit('longPress', { ...data, type: GestureTypes.longPress }),
              500,
            )
        }
        if (!start || start.pointerId !== e.pointerId) return
        const deltaX = e.clientX - start.clientX,
          deltaY = e.clientY - start.clientY
        const distance = Math.hypot(deltaX, deltaY)
        if (distance > 6) window.clearTimeout(timer)
        if (view.hasListeners('touch')) view.emit('touch', { ...data, action, type: GestureTypes.touch })
        if (action === 'move' && distance > 6 && !dragging) {
          dragging = true
          view.emit('pan', {
            ...data,
            deltaX,
            deltaY,
            state: GestureStateTypes.began,
            type: GestureTypes.pan,
          })
        } else if (dragging) {
          const state =
            action === 'cancel'
              ? GestureStateTypes.cancelled
              : action === 'up'
                ? GestureStateTypes.ended
                : GestureStateTypes.changed
          view.emit('pan', { ...data, deltaX, deltaY, state, type: GestureTypes.pan })
        }
        if (action === 'up' && start && distance >= 48 && e.timeStamp - start.timeStamp < 600) {
          const direction =
            Math.abs(deltaX) > Math.abs(deltaY)
              ? deltaX > 0
                ? SwipeDirection.right
                : SwipeDirection.left
              : deltaY > 0
                ? SwipeDirection.down
                : SwipeDirection.up
          view.emit('swipe', { ...data, direction, type: GestureTypes.swipe })
        }
        if (action === 'up' || action === 'cancel') stop()
      },
      { signal },
    )
  }
  return controller
}
