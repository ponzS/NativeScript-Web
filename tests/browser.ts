import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, webkit, type Page } from 'playwright'
import { build, preview } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { projectConfig } from '../dist/vite/index.js'

async function devServer(dir: string) {
  const child = spawn(process.execPath, [resolve('dist/cli/index.js'), 'dev', '--no-open'], {
    cwd: dir,
    env: { ...process.env, NODE_ENV: 'development', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exited = once(child, 'exit')
  const close = async () => {
    child.kill()
    await exited
  }
  const timer = setTimeout(() => child.kill(), 20000)
  try {
    let output = ''
    const url = await new Promise<string>((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        output += chunk
        const url = output.match(/http:\/\/localhost:\d+\//)?.[0]
        if (url) resolve(url)
      })
      child.once('error', reject)
      child.once('exit', () => reject(Error(`Dev server stopped: ${output}`)))
    })
    return { url, close }
  } finally {
    clearTimeout(timer)
  }
}

async function serve(dir: string) {
  await mkdir(resolve(dir, 'dist'), { recursive: true })
  const outDir = await mkdtemp(resolve(dir, 'dist/browser-'))
  const clean = () => rm(outDir, { recursive: true, force: true })
  try {
    const { vite } = await projectConfig(dir, 'build', { outDir, base: '/demo/', server: { open: false } })
    vite.logLevel = 'error'
    await build(vite)
    const server = await preview({ ...vite, preview: { port: 0, open: false } })
    return {
      url: server.resolvedUrls!.local[0],
      close: async () => {
        await server.close()
        await clean()
      },
    }
  } catch (error) {
    await clean()
    throw error
  }
}

async function gallery(page: Page) {
  const rows = page.locator('.name')
  await rows.first().waitFor()
  const titles = await rows.allTextContents()
  assert.equal(titles.length, 36)
  const search = page.getByPlaceholder('Search by name or purpose')
  await search.fill('toggle')
  await page.waitForFunction(() => document.querySelectorAll('.name').length === 1)
  assert.equal(await rows.innerText(), 'Switch')
  await search.fill('')
  for (const title of titles) {
    await page.locator('.name').getByText(title, { exact: true }).click()
    const preview = page.locator('.preview')
    await preview.waitFor()
    assert.ok((await preview.boundingBox())!.height > 36, title)
    if (title === 'Switch') {
      const toggle = preview.getByRole('switch')
      await toggle.click()
      await page.getByText(/checkedChange.*true/).waitFor()
      await page.getByLabel('Enabled').click()
      assert.ok(await toggle.isDisabled())
      await page.getByRole('button', { name: 'Reset' }).click()
      assert.ok(!(await toggle.isChecked()))
    } else if (title === 'Button') {
      const button = preview.getByRole('button')
      const style = () =>
        button.evaluate((el) => {
          const { backgroundColor, padding, fontWeight } = getComputedStyle(el)
          return { backgroundColor, padding, fontWeight }
        })
      const before = await style()
      await page.getByLabel('Override background').click()
      assert.deepEqual(await style(), { ...before, backgroundColor: 'rgb(90, 66, 213)' })
      await page.getByLabel('Override background').click()
      assert.deepEqual(await style(), before)
    } else if (title === 'ListView') {
      const list = preview.locator('[data-ns=ListView]')
      await list.getByText(/^001/).waitFor()
      for (const first of [2, 7, 3, 1]) {
        await list.evaluate((el, n) => (el.scrollTop = (n + 3) * 48), first)
        const expected = String(first).padStart(3, '0')
        await list
          .locator('[data-ns=Label]')
          .first()
          .getByText(new RegExp(`^${expected}`))
          .waitFor()
        const indices = (await list.locator('[data-ns=Label]').allTextContents()).map((s) =>
          Number(s.slice(0, 3)),
        )
        assert.deepEqual(
          indices,
          indices.map((_, i) => first + i),
        )
      }
      await list.evaluate((el) => (el.scrollTop = el.scrollHeight))
      await list.getByText(/^200/).click()
      await page.getByText('itemTap · 199').waitFor()
      assert.ok((await list.locator('[data-ns=Label]').count()) < 20)
    } else if (title === 'DatePicker') {
      await preview.locator('input').fill('2026-12-28')
      assert.equal(await preview.locator('input').inputValue(), '2026-12-28')
    } else if (title === 'TimePicker') {
      await preview.locator('input').fill('19:32')
      assert.equal(await preview.locator('input').inputValue(), '19:32')
    } else if (title === 'TabView') {
      await preview.getByRole('button', { name: 'Paris' }).click()
      await page.getByText('selectedIndex · 2').waitFor()
    } else if (title === 'Dialogs') {
      await preview.getByText('confirm').click()
      await page.getByRole('button', { name: 'OK' }).click()
      await page.getByText('confirm · true').waitFor()
    }
    if (title === 'Label') {
      await page.goBack()
      await rows.first().waitFor()
      await page.goForward()
      await preview.waitFor()
    }
    await page.getByRole('button', { name: 'Back' }).click()
    await rows.first().waitFor()
  }
}

async function chat(page: Page) {
  const input = page.getByPlaceholder('Type a message')
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await input.waitFor()
  await page.waitForTimeout(500)
  assert.equal(await page.locator('.notice').count(), 0)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.locator('.ns-web.ns-dark').waitFor()
  for (const width of [320, 1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const composer = await page.locator('.composer').boundingBox()
    assert.ok(composer && composer.width <= 760 && composer.x >= 0 && composer.y + composer.height <= 844)
    assert.ok(await page.locator('.history').evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  assert.equal(
    await page.locator('.conversation').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(14, 14, 16)',
  )
  await page.emulateMedia({ colorScheme: 'light' })
  await page.locator('.ns-web.ns-light').waitFor()
  await input.fill('Meet at nine?')
  await input.dispatchEvent('compositionstart')
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  assert.equal(await input.inputValue(), 'Meet at nine?')
  await input.dispatchEvent('compositionend')
  await input.press('Enter')
  await page.getByText('Meet at nine?').waitFor()
  const picker = page.waitForEvent('filechooser')
  await tap('Choose photo')
  await (await picker).setFiles('example/components/src/assets/lake.jpg')
  await page.getByText('Photo ready').waitFor()
  await tap('Send')
  await page.locator('.photo').nth(1).click()
  await tap('Close photo')
  await tap('Voice message')
  await page.getByText('Tap to record').click()
  await page.getByText(/Recording ·/).waitFor()
  await page.waitForTimeout(450)
  await tap('Stop recording')
  await page.getByText(/^Preview/).click()
  await page.getByText(/^Stop preview/).waitFor()
  await tap('Send')
  await page.locator('.audio').nth(1).waitFor()
  await page.reload()
  await page.locator('.audio').nth(1).waitFor()
  assert.equal(await page.getByText('Meet at nine?').count(), 1)
  assert.ok(
    await page
      .locator('.photo')
      .nth(1)
      .evaluate((img: HTMLImageElement) => img.src.startsWith('data:image/jpeg')),
  )
  await tap('More options')
  await tap('Reset conversation')
  await tap('Reset')
  await page.getByText('Meet at nine?').waitFor({ state: 'detached' })
  await page.reload()
  await input.waitFor()
  await page.waitForTimeout(500)
  assert.equal(await page.locator('.audio').count(), 1)
  assert.equal(await page.getByText('Meet at nine?').count(), 0)
  await tap('Voice message')
  const area = await page.getByText('Tap to record').boundingBox()
  assert.ok(area)
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
  await page.mouse.down()
  await page.getByText(/Recording ·/).waitFor()
  await page.waitForTimeout(300)
  await page.mouse.up()
  await page.getByText(/^Preview/).waitFor()
  await tap('Cancel recording')
  await input.waitFor()
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await tap('Voice message')
  await page.getByText('Tap to record').click()
  await page.getByText(/^Microphone access is off/).waitFor()
  await input.fill('I can still type.')
  await tap('Send')
  await page.getByText('I can still type.').waitFor()
}

async function temporaryChat(page: Page) {
  await page.goto(page.url() + '?temporary=1')
  await page.getByText(/^Storage unavailable/).waitFor()
  await page.getByPlaceholder('Type a message').fill('Offline draft')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await page.getByText('Offline draft').waitFor()
}

async function hot(page: Page) {
  const dir = await mkdtemp(resolve('ns-web-hot-'))
  try {
    const file = (name: string, content: string) => writeFile(resolve(dir, name), content)
    await mkdir(resolve(dir, 'src'))
    await file('package.json', JSON.stringify({ dependencies: { 'nativescript-vue': '3.1.3' } }))
    await file(
      'src/app.ts',
      `import { createApp } from 'nativescript-vue';import App from './App.vue';createApp(App).start()`,
    )
    await file(
      'src/Sheet.vue',
      `<template><StackLayout><Button text="Done" @tap="$modal.close('saved')" /></StackLayout></template>`,
    )
    await file(
      'src/stress.ts',
      `
      import { ListView, ObservableArray } from '@nativescript/core'
      export async function stress(){
        const list = new ListView()
        list.height = 240
        list.rowHeight = 48
        const rows = new ObservableArray(Array.from({length:50000}, (_,i)=>i))
        list.items = rows
        let loads = 0, ends = 0
        list.on('itemLoading',()=>loads++)
        list.on('loadMoreItems',()=>ends++)
        document.querySelector('.ns-root').append(list.element)
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
        list.load()
        list.scrollToIndex(100)
        await frame(); await frame(); await frame()
        const before = loads
        for(let i=101; i<=121; i++) { list.scrollToIndex(i); await frame() }
        const updated = loads-before
        list.scrollToIndex(49999); await frame()
        const cells = list.element.querySelectorAll('[data-ns]').length
        rows.splice(2,49998); await frame()
        const left = list.element.querySelectorAll('[data-ns]').length
        list.dispose(); list.element.remove()
        return {cells,updated,ends,left,subscribed:rows.hasListeners('change')}
      }`,
    )
    await file('src/platform.ts', `import 'nativescript-unavailable'`)
    await file('src/platform.web.ts', `export const platform='Web'`)
    const update = (label: string, color: string) =>
      file(
        'src/App.vue',
        `<script setup lang="ts">
      import { ref, $showModal } from 'nativescript-vue'; import {platform} from './platform'; import Sheet from './Sheet.vue'; import {stress} from './stress'; const count=ref(0); const result=ref(''); window.stress=stress;
      async function open(){ result.value=await $showModal(Sheet,{fullscreen:true})??'dismissed' }
    </script><template><Page><StackLayout><Button :text="platform+' ${label} '+count" @tap="count++" /><Button text="Open" @tap="open" /><Label :text="result" /></StackLayout></Page></template>
    <style scoped>.ns-web Button {background-color:${color};padding:12 16}</style>`,
      )
    await update('first', '#123456')
    // Let macOS finish coalescing creation events before watching for edits.
    await new Promise((resolve) => setTimeout(resolve, 350))
    const app = await devServer(dir)
    try {
      await page.goto(app.url)
      await page.getByText('Web first 0').click()
      await page.getByText('Web first 1').waitFor()
      await page.waitForFunction(
        () => getComputedStyle(document.querySelector('button')!).backgroundColor === 'rgb(18, 52, 86)',
      )
      await page.getByText('Open').click()
      await page.getByText('Done').click()
      await page.getByText('saved').waitFor()
      await page.getByText('Open').click()
      await page.getByRole('dialog').waitFor()
      await page.keyboard.press('Escape')
      await page.getByText('dismissed').waitFor()
      assert.equal(await page.locator('dialog').count(), 0)
      assert.deepEqual(await page.evaluate('window.stress()'), {
        cells: 14,
        updated: 21,
        ends: 2,
        left: 2,
        subscribed: false,
      })
      await update('first', '#222222')
      await page.waitForFunction(
        () => getComputedStyle(document.querySelector('button')!).backgroundColor === 'rgb(34, 34, 34)',
      )
      await update('second', '#222222')
      await page.getByText('Web second 1').click()
      await page.getByText('Web second 2').waitFor()
      await file('ns-web.config.ts', `export default {theme:'ios'}`)
      await page.locator('.ns-web[data-theme="ios"]').waitFor({ timeout: 15000 })
      assert.equal(await page.locator('.ns-ios').count(), 0)
      await page.getByText('Web second 0').click()
      await page.getByText('Web second 1').waitFor()
    } finally {
      await page.goto('about:blank')
      await app.close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const useWebKit = process.env.BROWSER_ENGINE === 'webkit'
test(`NativeScript Vue in ${useWebKit ? 'WebKit' : 'Chromium'}`, async (t) => {
  const viewport = { width: 390, height: 844 }
  // WebKit private contexts can deny OPFS. Use an isolated temporary profile.
  const browser = useWebKit
    ? await webkit.launchPersistentContext('', { viewport })
    : await chromium.launchPersistentContext('', {
        viewport,
        executablePath: process.env.CHROMIUM_PATH,
        args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
      })
  try {
    const page = browser.pages()[0] ?? (await browser.newPage())
    page.setDefaultTimeout(6500)
    await page.addInitScript((synthetic) => {
      if (location.search.includes('temporary=1')) {
        window.Worker = class {
          constructor() {
            throw Error('Workers unavailable')
          }
        } as unknown as typeof Worker
      }
      if (!synthetic) return
      const getUserMedia = async () => {
        const ctx = new AudioContext()
        const dst = ctx.createMediaStreamDestination()
        const tone = ctx.createOscillator()
        tone.connect(dst)
        tone.start()
        await ctx.resume()
        return dst.stream
      }
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
    }, useWebKit)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url().slice(0, 200)}`)
    })
    page.on('console', (message) => {
      // WebKit logs the intentional socket disconnect during the CLI restart as an error.
      const restart =
        /^WebSocket connection to 'ws:\/\/localhost:\d+\/\?token=.*failed: The network connection was lost\.$/.test(
          message.text(),
        )
      if (message.type() === 'error' && !restart) errors.push(message.text())
      if (process.env.DEBUG_BROWSER)
        console.log(message.text().slice(0, 200), message.location().url.slice(0, 120))
    })
    for (const [name, run] of [
      ['components', gallery],
      ['chat', chat],
    ] as const) {
      await t.test(name + ' production', async () => {
        const app = await serve('example/' + name)
        try {
          await page.goto(app.url)
          await run(page)
          if (name === 'chat') await temporaryChat(page)
        } catch (error) {
          if (process.env.DEBUG_BROWSER)
            console.error(
              await page.evaluate(() => [
                typeof MediaRecorder,
                typeof navigator.mediaDevices,
                document.body.innerText.slice(-230),
              ]),
            )
          throw error
        } finally {
          await page.goto('about:blank')
          await app.close()
        }
      })
    }
    await t.test('scoped CSS, platform files and HMR', () => hot(page))
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
