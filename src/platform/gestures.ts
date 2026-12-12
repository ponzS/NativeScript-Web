import type { View } from '../runtime/view.js'

export enum GestureTypes {
  tap = 1,
  doubleTap = 2,
  pan = 8,
  swipe = 16,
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

const names = ['doubleTap', 'pan', 'swipe', 'longPress', 'touch']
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
  signal.addEventListener('abort', stop)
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
        if (!e.isPrimary || !view.isEnabled || !view.isUserInteractionEnabled) return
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
