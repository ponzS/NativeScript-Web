import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { normalizePath } from 'vite'

// Only audited, platform-independent Core implementations may be loaded from
// the application's package. Platform imports inside them must also be routed.
const portable = new Set([
  'core-types',
  'core-types/validators',
  'core-types/animation-types',
  'trace',
  'xml',
  'js-libs/easysax/easysax',
  'color/color-common',
  'color/color-utils',
  'color/known-colors',
  'utils/types',
  'utils/number-utils',
  'accessibility/accessibility-common',
  'data/observable',
  'data/virtual-array',
  'matrix',
  'css/parser',
  'css/system-classes',
  'ui/styling/css-stroke',
  'ui/core/properties',
  'ui/core/properties/property-shared',
  'ui/styling/style',
  'ui/styling/style-properties',
  'ui/styling/length-shared',
  'ui/styling/font-common',
  'ui/styling/background-common',
  'ui/styling/linear-gradient',
  'ui/styling/clip-path-function',
  'ui/styling/converters',
  'ui/styling/css-shadow',
  'ui/styling/css-utils',
  'ui/styling/css-transform',
  'ui/styling/css-animation-parser',
  'ui/animation/keyframe-animation',
])
const redirects: Record<string, string> = {
  color: 'color/color-common',
  'ui/styling/font': 'ui/styling/font-common',
  'ui/styling/background': 'ui/styling/background-common',
}
const clean = (id: string) =>
  id
    .split('?')[0]
    .replace(/\.js$/, '')
    .replace(/\/index$/, '')
const facade = '\0ns-web:core'
export function coreResolver(file: string, runtime: string, overrides: Record<string, string> = {}) {
  const root = dirname(file)
  const core = normalizePath(dirname(createRequire(file).resolve('@nativescript/core/package.json')))
  const web = normalizePath(dirname(runtime))
  const quote = (path: string) => JSON.stringify(normalizePath(path))
  const adapters = Object.entries(overrides).map(([name, path]) => {
    if (!/^[A-Za-z_$][\w$]*$/.test(name) || typeof path !== 'string')
      throw Error(`Invalid Core adapter: ${name}`)
    const target = resolve(root, path)
    if (!existsSync(target)) throw Error(`NSWEB_MISSING_ADAPTER: ${name} in ${target}`)
    return `export { ${name} } from ${quote(target)};`
  })
  const shared = new Set<string>()
  function source(sub: string) {
    const base = resolve(core, sub)
    const module = normalizePath(existsSync(base + '.js') ? base + '.js' : resolve(base, 'index.js'))
    shared.add(module)
    return module
  }
  return {
    load(id: string) {
      if (id === facade) return `export * from ${quote(runtime)};\n${adapters.join('\n')}`
      // Core publishes maps pointing to TypeScript sources missing from its
      // tarball. Debug the published JS instead; never strip application maps.
      const file = id.split('?')[0]
      if (shared.has(file)) {
        const code = readFileSync(file, 'utf8')
        const trailer = code.lastIndexOf('\n//# sourceMappingURL=')
        return trailer < 0 ? code : code.slice(0, trailer)
      }
      if (!id.startsWith(facade + ':')) return
      const name = id.slice(facade.length + 1)
      // Some namespaces have colliding methods (e.g. Http.getString and
      // ApplicationSettings.getString), so bind them to the correct object.
      const members: Record<string, string> = {
        Http: 'getString,getJSON,getBinary,getFile,getImage,request,HttpResponseEncoding',
        Connectivity: 'connectionType,getConnectionType,startMonitoring,stopMonitoring',
        ApplicationSettings:
          'setString,getString,setNumber,getNumber,setBoolean,getBoolean,getAllKeys,remove,clear,flush,hasKey',
        Utils: 'layout,openUrl,isMainThread,dispatchToMainThread,dispatchToUIThread,queueMacrotask',
      }
      return `import {${name}} from '@nativescript/core'; export const {${members[name]}}=${name};`
    },
    resolve(id: string, importer?: string) {
      const internal =
        importer?.startsWith(core + '/') && portable.has(clean(importer.slice(core.length + 1)))
      if (internal && id.startsWith('.')) {
        const sub = clean(normalizePath(relative(core, resolve(dirname(importer!), id))))
        if (sub === 'data/observable' || sub === 'data/observable-array') return resolve(web, 'observable.js')
        if (sub === 'ui/animation') return resolve(web, 'animation.js')
        if (sub === 'utils/layout-helper' || sub === 'utils' || sub === 'profiling')
          return resolve(web, 'helpers.js')
        if (sub === 'color') return resolve(web, 'color.js')
        if (portable.has(sub)) return source(sub)
        if (Object.hasOwn(redirects, sub)) return source(redirects[sub])
        throw Error(`NSWEB_UNSUPPORTED_CORE: unreviewed dependency ${sub} of ${importer}`)
      }
      if (id !== '@nativescript/core' && !id.startsWith('@nativescript/core/')) return
      const sub = clean(id.slice('@nativescript/core/'.length))
      if (importer?.startsWith(web + '/') && portable.has(sub)) return source(sub)
      if (sub === 'utils/types' || sub === 'utils/number-utils') return source(sub)
      const namespaces: Record<string, string> = {
        http: 'Http',
        'http/http-request': 'Http',
        connectivity: 'Connectivity',
        'application-settings': 'ApplicationSettings',
        utils: 'Utils',
      }
      if (Object.hasOwn(namespaces, sub)) return facade + ':' + namespaces[sub]
      // Explicit re-exports take precedence over export *. This works for both
      // static named imports and namespace access in third-party renderers.
      return adapters.length ? facade : runtime
    },
  }
}
