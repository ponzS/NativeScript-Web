#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { dirname, basename, relative, resolve } from 'node:path'
import { Command, Option } from 'commander'
import { build, createServer, preview, type InlineConfig } from 'vite'
import { projectConfig, type WebConfig } from '../vite/index.js'

async function serve(root: string, options: WebConfig, vite: InlineConfig) {
  const server = await createServer(vite)
  try {
    await server.listen()
  } catch (error) {
    await server.close()
    throw error
  }
  server.printUrls()
  server.bindCLIShortcuts({ print: true })
  // The project files are loaded by ns-web, not Vite's config loader. A Vite
  // restart alone would reuse the stale aliases, theme and virtual entry.
  let timer: ReturnType<typeof setTimeout> | undefined
  let restarting = false
  server.watcher.on('all', (_, path) => {
    if (
      restarting ||
      dirname(resolve(path)) !== root ||
      !/^(?:ns-web|nativescript)\.config\.(?:ts|m?js)$/.test(basename(path))
    )
      return
    clearTimeout(timer)
    timer = setTimeout(async () => {
      restarting = true
      try {
        const { vite: next } = await projectConfig(root, 'serve', options)
        await server.close()
        await serve(root, options, { ...next, server: { ...next.server, open: false } })
      } catch (error) {
        restarting = false
        console.error('ns-web: configuration reload failed:', error)
      }
    }, 150)
  })
  server.httpServer?.once('close', () => clearTimeout(timer))
}

const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version
const cli = new Command('ns-web').version(version).description('NativeScript on the Web')
for (const [name, description] of Object.entries({
  dev: 'Start Vite with hot updates',
  build: 'Create a static Web build',
  preview: 'Serve the production build',
  doctor: 'Check project and resolve the production module graph',
})) {
  const cmd = cli.command(name).description(description)
  if (name === 'dev' || name === 'preview')
    cmd
      .option('--host [host]', 'Expose the server on the network')
      .option('--port <port>', 'Listen on a specific port', Number)
      .option('--no-open', 'Do not open the browser')
  if (name !== 'preview')
    cmd.addOption(new Option('--theme <theme>').choices(['web', 'ios', 'android', 'unstyled']))
  if (name === 'build') cmd.option('--out-dir <dir>').option('--base <path>')
  cmd.action(async () => {
    const options = cmd.opts()
    const args = Object.fromEntries(
      Object.entries(options).filter(([key]) => cmd.getOptionValueSource(key) === 'cli'),
    )
    const { host, port, open, ...overrides } = args
    if (port !== undefined && (!Number.isInteger(port) || Number(port) < 1 || Number(port) > 65535))
      throw Error('Invalid port')
    const config = {
      ...overrides,
      server: Object.fromEntries(Object.entries({ host, port, open }).filter(([, v]) => v !== undefined)),
    }
    const { root, entry, framework, version, vite, outDir } = await projectConfig(
      process.cwd(),
      name === 'dev' ? 'serve' : 'build',
      config,
    )
    console.log(`\n  ns-web ${name} · ${framework} ${version} · ${relative(root, entry)} · DOM\n`)
    if (name === 'dev') {
      await serve(root, config, vite)
    } else if (name === 'preview') {
      if (!existsSync(resolve(outDir, 'index.html'))) throw Error('Run ns-web build before preview.')
      const server = await preview({
        ...vite,
        preview: {
          port: port as number | undefined,
          strictPort: !!port,
          open: open !== false,
          host: host as string | boolean | undefined,
        },
      })
      server.printUrls()
    } else if (name === 'doctor') {
      await build({ ...vite, logLevel: 'warn', build: { ...vite.build, write: false, minify: false } })
      console.log('Module graph OK. Runtime-only native calls still need platform checks.')
    } else {
      await build(vite)
      console.log(`Web output: ${outDir}`)
    }
  })
}
cli.parseAsync().catch((error) => {
  console.error(`ns-web: ${error.message}`)
  if (/MISSING_EXPORT|not exported by|NSWEB_UNSUPPORTED_CORE/i.test(error.message))
    console.error(
      'Wrap the import in a matching .web.ts module, or provide the named export via core in ns-web.config.ts. For a whole module use aliases.',
    )
  if (/port .*in use/i.test(error.message))
    console.error('Choose a different --port or omit --port to select an available one.')
  process.exitCode = 1
})
