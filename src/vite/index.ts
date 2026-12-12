import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadConfigFromFile, normalizePath, type InlineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import selectors from 'postcss-selector-parser'
import type { Plugin as CSSPlugin } from 'postcss'
import { cssValue, viewTypes } from '../styles/values.js'

export interface WebConfig {
  entry?: string
  base?: string
  outDir?: string
  theme?: 'web' | 'ios' | 'android' | 'unstyled'
  aliases?: Record<string, string>
  server?: { port?: number; host?: string | boolean; open?: boolean }
}
export const defineConfig = (config: WebConfig) => config
const runtimeDir = fileURLToPath(new URL('../', import.meta.url))
const runtime = resolve(runtimeDir, 'runtime/index.js')
const moduleId = 'virtual:ns-web-start'
const find = (...paths: string[]) => paths.find((p) => statSync(p, { throwIfNoEntry: false })?.isFile())
const platforms = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.vue', '.css', '.scss']
const mapping = new Set([
  'application',
  'color',
  'data/observable',
  'data/observable-array',
  'application-settings',
  'globals',
  'utils',
  'platform',
  'ui/dialogs',
  'ui/core/view',
  'ui/core/view-base',
  'ui/gestures',
  'ui',
  'ui/layouts',
  ...Array.from(
    viewTypes,
    (k) =>
      'ui/' +
      (k.endsWith('Layout') ? 'layouts/' : '') +
      k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()).slice(1),
  ),
])

function webVariant(path: string) {
  const suffix = platforms.find((ext) => path.endsWith(ext))
  if (suffix) return find(path.slice(0, -suffix.length) + '.web' + suffix)
  return find(
    ...[path, resolve(path, 'index')].flatMap((base) => platforms.map((ext) => base + '.web' + ext)),
  )
}

const nativePlugin = (id: string) => /^(?:@nativescript(?:-community)?\/|(?:@[^/]+\/)?nativescript-)/.test(id)

// Allow a plugin's own browser implementation, never a native fallback selected by `main`.
function pluginEntry(id: string, importer: string) {
  const parts = id.split('/')
  const name = parts.splice(0, id.startsWith('@') ? 2 : 1).join('/')
  const paths = createRequire(importer).resolve.paths(name) ?? []
  const manifest = find(...paths.map((dir) => resolve(dir, name, 'package.json')))
  if (!manifest) return
  const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
  const sub = parts.length ? './' + parts.join('/') : '.'
  const entry = pkg.exports?.[sub] ?? (sub === '.' ? pkg.exports : undefined)
  if (entry?.browser || (sub === '.' && !pkg.exports && typeof pkg.browser === 'string')) return 'browser'
  if (!pkg.exports && !parts.includes('..'))
    return webVariant(resolve(dirname(manifest), parts.join('/') || 'index'))
}

export function nativeCSS(): CSSPlugin {
  return {
    postcssPlugin: 'ns-web',
    Once(root) {
      if (root.source?.input.file?.startsWith(runtimeDir)) return
      root.walkRules((rule) => {
        if (!/[A-Z]/.test(rule.selector)) return
        rule.selector = selectors((ast) =>
          ast.walkTags((tag) => {
            if (viewTypes.has(tag.value))
              tag.replaceWith(
                selectors.attribute({
                  attribute: 'data-ns',
                  operator: '=',
                  value: tag.value,
                  quoteMark: '"',
                  raws: {},
                }),
              )
          }),
        ).processSync(rule.selector)
      })
      root.walkDecls((decl) => {
        if (decl.prop.startsWith('--')) return
        const [name, value] = cssValue(decl.prop, decl.value)
        if (name === 'justify-self' && decl.prop.startsWith('horizontal-'))
          decl.cloneBefore({ prop: '--ns-horizontal', value })
        if (name === 'align-self' && decl.prop.startsWith('vertical-'))
          decl.cloneBefore({ prop: '--ns-vertical', value })
        decl.prop = name
        decl.value = value
      })
    },
  }
}

export async function projectConfig(directory: string, command: 'serve' | 'build', options: WebConfig = {}) {
  const root = realpathSync(directory)
  const file = resolve(root, 'package.json')
  if (!existsSync(file)) throw Error('Run ns-web in a NativeScript Vue project (missing package.json).')
  const pkg = JSON.parse(readFileSync(file, 'utf8'))
  if (!pkg.dependencies?.['nativescript-vue'] && !pkg.devDependencies?.['nativescript-vue'])
    throw Error('This project needs nativescript-vue 3.1.x and @nativescript/core.')
  const req = createRequire(file)
  let nsv: string, version: string
  try {
    nsv = req.resolve('nativescript-vue')
    version = req('nativescript-vue/package.json').version
    req.resolve('@nativescript/core/package.json')
  } catch {
    throw Error(
      'Cannot resolve the project dependencies. Install nativescript-vue and @nativescript/core in this project first.',
    )
  }
  if (!/^3\./.test(version))
    throw Error(`Unsupported nativescript-vue ${version}. Use nativescript-vue 3.1.x.`)
  const dev = command === 'serve'
  async function load(name: string) {
    const config = find(...['ts', 'js', 'mjs'].map((ext) => resolve(root, name + '.' + ext)))
    if (!config) return {}
    return (
      ((
        await loadConfigFromFile(
          { command, mode: dev ? 'development' : 'production' },
          config,
          root,
          'error',
          undefined,
          'bundle',
        )
      )?.config as Record<string, any>) ?? {}
    )
  }
  const ns = await load('nativescript.config')
  const user: WebConfig = await load('ns-web.config')
  const config = { ...user, ...options, server: { ...user.server, ...options.server } }
  const src = resolve(root, ns.appPath ?? (existsSync(resolve(root, 'src')) ? 'src' : 'app'))
  const tailwind = pkg.dependencies?.tailwindcss ?? pkg.devDependencies?.tailwindcss
  const utilities =
    tailwind && /(?:^|\D)4\./.test(tailwind) ? (await import('@tailwindcss/vite')).default() : []
  const entry = config.entry
    ? resolve(root, config.entry)
    : find(
        ...[pkg.main, 'app.ts', 'app.js', 'main.ts', 'main.js']
          .filter(Boolean)
          .flatMap((p) => [resolve(root, p), resolve(src, p)]),
      )
  if (!entry || !find(entry)) throw Error('Cannot locate the app entry. Set entry in ns-web.config.ts.')
  const theme = config.theme ?? 'web'
  if (!['web', 'ios', 'android', 'unstyled'].includes(theme)) throw Error(`Invalid theme: ${theme}`)
  const outDir = resolve(root, config.outDir ?? 'dist/web')
  const within = (folder: string, path: string) => path === folder || path.startsWith(folder + sep)
  let existing = outDir
  while (!existsSync(existing) && existing !== dirname(existing)) existing = dirname(existing)
  if (
    realpathSync(existing) !== existing ||
    !within(root, outDir) ||
    within(resolve(root, ns.appResourcesPath ?? 'App_Resources'), outDir) ||
    within(resolve(root, 'platforms'), outDir) ||
    within(outDir, entry) ||
    within(outDir, src) ||
    within(src, outDir) ||
    within(resolve(root, 'node_modules'), outDir) ||
    within(resolve(root, '.git'), outDir)
  )
    throw Error('Unsafe output directory. Use dist/web or a dedicated subdirectory.')
  const index = resolve(root, 'index.html')
  const sheet = find(...['app.web.css', 'app.css', 'app.scss'].map((p) => resolve(src, p)))
  const icon = find(resolve(root, 'public/favicon.ico')) ? '/favicon.ico' : 'data:,'
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><link rel="icon" href="${icon}"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><title>${String(pkg.name || 'NativeScript').replace(/[<>&]/g, '')}</title></head><body style="margin:0"><div id="ns-app"></div><script type="module" src="/@ns-web/start.js"></script></body></html>`
  const aliases: Record<string, string> = {}
  for (const [key, value] of Object.entries(config.aliases ?? {}))
    aliases[key] = value.startsWith('.') ? resolve(root, value) : value
  const plugin: Plugin = {
    name: 'ns-web',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.headers.accept?.includes('text/html') || req.url?.startsWith('/@')) return next()
        try {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(await server.transformIndexHtml(req.url || '/', html))
        } catch (err) {
          next(err)
        }
      })
    },
    resolveId(id, importer) {
      if (id === '/@ns-web/start.js') return '\0' + moduleId
      if (id === index && !dev) return index
      if (id === '@nativescript/core' || id.startsWith('@nativescript/core/')) {
        const sub = id.slice('@nativescript/core/'.length)
        if (sub && !mapping.has(sub)) this.error(`NSWEB_UNSUPPORTED_CORE: ${id} imported by ${importer}`)
        return runtime
      }
      if (id === 'nativescript-vue' || id === 'vue') return nsv
      if (nativePlugin(id)) {
        const target = pluginEntry(id, importer && isAbsolute(importer) ? importer : file)
        if (target === 'browser') return this.resolve(id, importer, { skipSelf: true })
        if (target) return target
        this.error(
          `NSWEB_UNSUPPORTED_PLUGIN: ${id} imported by ${importer}. Use a .web.ts file or a Web alias in ns-web.config.ts.`,
        )
      }
      if (
        !importer ||
        importer.startsWith('\0') ||
        id.includes('?') ||
        importer.includes('node_modules') ||
        (!id.startsWith('.') && !isAbsolute(id))
      )
        return
      const path = resolve(dirname(importer), id)
      if (!within(src, path) || path.includes('.web.')) return
      return webVariant(path)
    },
    load(id) {
      if (id === index && !dev) return html
      if (id !== '\0' + moduleId) return
      const imp = (p: string) => `import ${JSON.stringify(normalizePath(p))};`
      const glob =
        '/' + normalizePath(relative(root, src)) + '/**/*.{png,jpg,jpeg,gif,svg,webp,avif,mp3,m4a,wav}'
      return `${imp(resolve(runtimeDir, 'styles/base.css'))}\n${theme !== 'unstyled' ? imp(resolve(runtimeDir, 'styles/controls.css')) : ''}\n${sheet ? imp(sheet) : ''}
        import { install } from ${JSON.stringify(normalizePath(runtime))};
        const assets=import.meta.glob(${JSON.stringify(glob)},{eager:true,import:'default',query:'?url'});
        install(${JSON.stringify(theme)},assets,${JSON.stringify('/' + normalizePath(relative(root, src)) + '/')});
        import(${JSON.stringify(normalizePath(entry))});`
    },
  }
  const vite: InlineConfig = {
    root,
    configFile: false,
    base: config.base ?? './',
    clearScreen: false,
    plugins: [
      plugin,
      ...utilities,
      vue({
        template: {
          transformAssetUrls: false,
          compilerOptions: { isNativeTag: () => false, hoistStatic: false },
        },
      }),
    ],
    define: {
      global: 'globalThis',
      __DEV__: dev,
      __WEB__: true,
      __IOS__: false,
      __APPLE__: false,
      __ANDROID__: false,
    },
    css: { postcss: { plugins: [nativeCSS()] } },
    resolve: {
      alias: { ...aliases, '~': src, '@': src },
      dedupe: ['@vue/runtime-core', '@vue/reactivity', '@vue/shared'],
      tsconfigPaths: true,
    },
    optimizeDeps: {
      entries: [normalizePath(relative(root, entry))],
      exclude: [
        ...new Set([
          'nativescript-vue',
          '@nativescript/core',
          ...Object.keys(pkg.dependencies ?? {}).filter(nativePlugin),
        ]),
      ],
      include: [
        'nativescript-vue > set-value',
        'nativescript-vue > @vue/runtime-core',
        'nativescript-vue > @vue/shared',
      ],
    },
    server: {
      watch: { ignored: ['**/dist/**', '**/platforms/**', '**/App_Resources/**'] },
      port: 5173,
      strictPort: !!config.server.port,
      open: true,
      ...config.server,
      fs: { allow: [root, runtimeDir, dirname(nsv)] },
    },
    build: { outDir, emptyOutDir: false, rolldownOptions: { input: index, output: { keepNames: true } } },
  }
  return { root, version, entry, vite, outDir }
}
