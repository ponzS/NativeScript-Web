export const layout = {
  getDisplayDensity: () => devicePixelRatio,
  toDevicePixels: (n: number) => n * devicePixelRatio,
  toDeviceIndependentPixels: (n: number) => n / devicePixelRatio,
  round: Math.round,
  UNSPECIFIED: 0,
  EXACTLY: 0x40000000,
  AT_MOST: -0x80000000,
  getMeasureSpecSize: (spec: number) => spec & 0x3fffffff,
  getMeasureSpecMode: (spec: number) => spec & 0xc0000000,
  makeMeasureSpec: (size: number, mode: number) => (Math.round(size) & 0x3fffffff) | mode,
}
export const hasDuplicates = (items: unknown[]) => new Set(items).size !== items.length
export const time = () => performance.now()
export const profilingTime = time,
  profilingUptime = time
const timers = new Map<string, number>()
let enabled = false
export function profilingEnable() {
  enabled = true
}
export function profilingDisable() {
  enabled = false
}
export function profilingStart(name: string) {
  timers.set(name, time())
}
export function profilingStop(name: string) {
  const start = timers.get(name)
  if (start == null) return
  timers.delete(name)
  return performance.measure('ns-web:' + name, { start, end: time() }).duration
}
export function profilingIsRunning(name: string) {
  return timers.has(name)
}
export function profilingDumpProfiles() {
  return performance.getEntriesByType('measure').filter((v) => v.name.startsWith('ns-web:'))
}
export function profilingResetProfiles() {
  timers.clear()
  for (const item of profilingDumpProfiles()) performance.clearMeasures(item.name)
}
export function profile(target: unknown, fn?: unknown, descriptor?: PropertyDescriptor): unknown {
  if (descriptor) return descriptor
  if (typeof target === 'function') return target
  if (typeof fn !== 'function') return fn
  return function (this: unknown, ...args: unknown[]) {
    if (!enabled) return fn.apply(this, args)
    const start = time()
    try {
      return fn.apply(this, args)
    } finally {
      performance.measure('ns-web:' + String(target), { start, end: time() })
    }
  }
}
