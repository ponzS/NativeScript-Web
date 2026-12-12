import { createRequire } from 'node:module'
import { normalizePath, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const renderers = {
  'nativescript-vue': 'NativeScript Vue',
  '@nativescript/angular': 'NativeScript Angular',
  'react-nativescript': 'React NativeScript',
  '@nativescript-community/svelte-native': 'Svelte Native',
  '@nativescript-community/solid-js': 'NativeScript Solid',
  '@nativescript/core': 'NativeScript Core',
}

// Compilers belong to the application. A Core project never loads a template compiler.
export function frameworkFor(file: string, dependencies: Record<string, string>) {
  const req = createRequire(file)
  const renderer = (Object.keys(renderers) as (keyof typeof renderers)[]).find((id) => dependencies[id])
  if (!renderer) throw Error('No NativeScript dependencies found. Run ns-web in a NativeScript project.')
  let entry: string, version: string
  try {
    req.resolve('@nativescript/core/package.json')
    entry = req.resolve(renderer)
    version = req(`${renderer}/package.json`).version
  } catch {
    throw Error(
      `Cannot resolve the project dependencies. Install ${renderer} and @nativescript/core in this project first.`,
    )
  }
  const plugins: Plugin[] = []
  const include: string[] = []
  const exclude: string[] = [renderer]
  const dedupe: string[] = []
  let prelude = ''
  if (renderer === 'nativescript-vue') {
    if (!/^3\./.test(version))
      throw Error(`Unsupported nativescript-vue ${version}. Use nativescript-vue 3.1.x.`)
    plugins.push(
      vue({
        template: {
          transformAssetUrls: false,
          compilerOptions: { isNativeTag: () => false, hoistStatic: false },
        },
      }),
    )
    dedupe.push('@vue/runtime-core', '@vue/reactivity', '@vue/shared')
    include.push(...['set-value', '@vue/runtime-core', '@vue/shared'].map((name) => `${renderer} > ${name}`))
  } else if (renderer === '@nativescript/angular') {
    // The native Angular renderer publishes partially compiled Ivy definitions.
    prelude = `import ${JSON.stringify(normalizePath(req.resolve('@angular/compiler')))};`
    dedupe.push('@angular/core', '@angular/common', 'rxjs')
  } else if (renderer === 'react-nativescript') {
    dedupe.push('react')
    include.push(
      'react',
      `${renderer} > react-reconciler`,
      `${renderer} > react-reconciler/constants`,
      `${renderer} > set-value`,
    )
    // The renderer mixes ESM and two literal CommonJS imports. Keep the Core
    // namespace live instead of letting a dependency optimizer bundle native code.
    plugins.push({
      name: 'ns-web:react',
      enforce: 'pre',
      transform(code, id) {
        if (!id.includes('/react-nativescript/dist/')) return
        // The 5.0 renderer calls a CommonJS namespace as a function. ESM namespaces are not callable.
        if (id.includes('/client/HostConfig.js'))
          return code.replace('import * as ReactReconciler from', 'import ReactReconciler from')
        if (!code.includes('require(')) return
        return `import * as coreModule from '@nativescript/core';\nfunction require(id){if(id==='@nativescript/core') return coreModule; if(id==='../package.json')return {version:${JSON.stringify(version)}};throw Error('Unsupported renderer import: '+id)}\n${code}`
      },
    })
  } else if (renderer === '@nativescript-community/solid-js') {
    const babel = req('@babel/core')
    exclude.push('dominative')
    dedupe.push('solid-js', '@solidjs/signals', '@solidjs/universal')
    plugins.push({
      name: 'ns-web:solid',
      enforce: 'pre',
      async transform(code, id) {
        if (id.split('?')[0].endsWith('/@nativescript-community/solid-js/src/renderer.js'))
          return `import {document} from 'dominative';\n${code}`
        if (!/\.[jt]sx$/.test(id) || id.includes('/node_modules/')) return
        const result = await babel.transformAsync(code, {
          filename: id,
          configFile: false,
          babelrc: false,
          sourceMaps: true,
          presets: [req.resolve('@babel/preset-typescript')],
          plugins: [
            [
              req.resolve('@solidjs/babel-plugin'),
              { moduleName: renderer, generate: 'universal', hydratable: false },
            ],
          ],
        })
        return { code: result.code, map: result.map }
      },
    })
  } else if (renderer === '@nativescript-community/svelte-native') {
    const compiler = req('svelte/compiler')
    const ts = req('typescript')
    exclude.push('svelte', 'svelte/internal')
    // Svelte Native installs its own document. Keep it local to the framework
    // modules; the Web Core and the app must retain the browser's real document.
    const scope = 'virtual:ns-svelte-environment'
    plugins.push({
      name: 'ns-web:svelte',
      enforce: 'pre',
      resolveId(id) {
        if (id === scope) return '\0' + scope
      },
      load(id) {
        if (id === '\0' + scope)
          return `export let document; export const env = {performance:globalThis.performance, requestAnimationFrame:globalThis.requestAnimationFrame.bind(globalThis),get document(){return document},set document(value){document=value;if(value&&!value.createElementNS)value.createElementNS=(_,tag)=>value.createElement(tag)}}`
      },
      async transform(code, id) {
        id = id.split('?')[0]
        if (id.includes('/@nativescript-community/svelte-native/') && id.endsWith('.js'))
          return `import {env as global,env as window,document} from '${scope}';\n${code}`
        if (id.includes('/svelte/src/runtime/internal/') && id.endsWith('.js'))
          return `import {document} from '${scope}';\n${code}`
        if (!id.endsWith('.svelte')) return
        const source = await compiler.preprocess(
          code,
          {
            script({ content, attributes }: { content: string; attributes: Record<string, string> }) {
              if (attributes.lang === 'ts')
                return {
                  code: ts.transpileModule(content, {
                    compilerOptions: {
                      target: ts.ScriptTarget.ES2022,
                      module: ts.ModuleKind.ESNext,
                      verbatimModuleSyntax: true,
                    },
                  }).outputText,
                }
            },
          },
          { filename: id },
        )
        const result = compiler.compile(source.code, {
          filename: id,
          generate: 'dom',
          namespace: 'foreign',
          css: 'injected',
        })
        return { code: `import {document} from '${scope}';\n${result.js.code}`, map: result.js.map }
      },
    })
  }
  return { name: renderers[renderer], renderer, entry, version, include, exclude, dedupe, plugins, prelude }
}
