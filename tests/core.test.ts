import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, writeFile, rm, readFile, mkdir, symlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import postcss from 'postcss'
import { nativeCSS, projectConfig } from '../dist/vite/index.js'
import { Observable, ObservableArray } from '../dist/runtime/observable.js'
import { tracks, cssValue } from '../dist/styles/values.js'

test('once and persistent subscriptions can share a callback', () => {
  const source = new Observable(),
    values: unknown[] = []
  const cb = (e: any) => values.push(e.value)
  source.on('propertyChange', cb)
  source.once('propertyChange', cb)
  source.set('value', 1)
  source.set('value', 1)
  source.set('value', 2)
  source.off('propertyChange', cb)
  source.set('value', 3)
  assert.deepEqual(values, [1, 1, 2])
})

test('ObservableArray reports the affected item range and length changes', () => {
  const items = new ObservableArray(['a']),
    edits: unknown[] = [],
    lengths: number[] = []
  items.on('change', (e) => edits.push([e.action, e.index, e.addedCount, e.removed]))
  items.on('propertyChange', (e) => lengths.push(e.value))
  items.push('b', 'c')
  items.setItem(1, 'x')
  items.pop()
  items.splice(-1, 1, 'z')
  assert.deepEqual([...items], ['a', 'z'])
  assert.deepEqual(lengths, [3, 2])
  assert.deepEqual(edits, [
    ['add', 1, 2, []],
    ['update', 1, 1, ['b']],
    ['delete', 2, 0, ['c']],
    ['splice', 1, 1, ['x']],
  ])
})

test('layout, NativeScript colors, platform selectors and CSS variables', async () => {
  assert.equal(tracks('auto, *, 2* 60'), 'auto minmax(0,1fr) minmax(0,2fr) 60px')
  assert.deepEqual(cssValue('backgroundColor', '#801a2b3c'), ['background-color', '#1a2b3c80'])
  assert.deepEqual(cssValue('padding', '0 10dip 2% -3.5'), ['padding', '0px 10px 2% -3.5px'])
  const result = await postcss([nativeCSS()]).process(
    '.ns-web Button.primary[data-v-abc]{font-size:14;--count:3;horizontal-align:right}',
    { from: undefined },
  )
  assert.match(result.css, /\.ns-web \[data-ns="?Button"?\]\.primary\[data-v-abc\]/)
  assert.match(result.css, /font-size:14px;--count:3;--ns-horizontal:end;justify-self:end/)
})

test('doctor builds a real project without writing output or modifying an existing index', async (t) => {
  const dir = await mkdtemp(resolve('.ns-web-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(resolve(dir, 'app'))
  await assert.rejects(projectConfig(dir, 'build'), /missing package.json/)
  await writeFile(
    resolve(dir, 'package.json'),
    JSON.stringify({ name: 'fixture', dependencies: { 'nativescript-vue': '3.1.3' } }),
  )
  await writeFile(resolve(dir, 'index.html'), 'keep')
  const entry = resolve(dir, 'app/app.ts')
  await writeFile(entry, `import {Label} from '@nativescript/core/ui/label'; new Label()`)
  await symlink(resolve(dir, 'app'), resolve(dir, 'linked'), 'junction')
  for (const outDir of [
    '.',
    'app',
    'app/sub',
    '../other',
    'node_modules/out',
    '.git',
    'linked/web',
    'App_Resources/web',
    'platforms/ios',
  ])
    await assert.rejects(projectConfig(dir, 'build', { outDir }), /Unsafe/)
  const doctor = () =>
    execFileSync(process.execPath, [resolve('dist/cli/index.js'), 'doctor'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: 'pipe',
    })
  assert.match(doctor(), /Module graph OK/)
  await assert.rejects(readFile(resolve(dir, 'dist/web/index.html')), /ENOENT/)
  assert.equal(await readFile(resolve(dir, 'index.html'), 'utf8'), 'keep')
  await writeFile(entry, `import '@nativescript-community/native-only'`)
  assert.throws(doctor, /NSWEB_UNSUPPORTED_PLUGIN/)
  const plugin = resolve(dir, 'node_modules/@nativescript-community/native-only')
  await mkdir(plugin, { recursive: true })
  await writeFile(resolve(plugin, 'package.json'), JSON.stringify({ main: 'index.js' }))
  await writeFile(resolve(plugin, 'index.js'), `import '@nativescript/missing'`)
  assert.throws(doctor, /NSWEB_UNSUPPORTED_PLUGIN/)
  await writeFile(resolve(plugin, 'index.web.js'), `export const name = 'Web'`)
  assert.match(doctor(), /Module graph OK/)
  await writeFile(
    resolve(plugin, 'package.json'),
    JSON.stringify({ exports: { '.': { browser: './browser.js', default: './index.js' } } }),
  )
  await writeFile(resolve(plugin, 'browser.js'), `export const name = 'Browser'`)
  assert.match(doctor(), /Module graph OK/)
})
