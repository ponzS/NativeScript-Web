import sqlite3InitModule from '@sqlite.org/sqlite-wasm'
import { schema, insert, read, clear, type Request } from './messages'

async function open() {
  const sqlite = await sqlite3InitModule()
  if (!navigator.storage?.getDirectory) throw Error('OPFS unavailable')
  // The sync access handle pool runs inside this worker, without COOP/COEP.
  const pool = await sqlite.installOpfsSAHPoolVfs({ name: 'ns-web-chat', initialCapacity: 4 })
  const db = new pool.OpfsSAHPoolDb('/messages.db')
  db.exec(schema)
  return db
}
let database: ReturnType<typeof open> | undefined
self.onmessage = async ({ data }: { data: Request & { id: number } }) => {
  const { op, id, value } = data
  try {
    const db = await (database ??= open())
    if (op === 'write' && value) db.exec({ sql: insert, bind: [value.id, JSON.stringify(value)] })
    if (op === 'clear') db.exec(clear)
    const rows = op === 'read' ? db.selectValues(read).map((item) => JSON.parse(String(item))) : []
    self.postMessage({ id, rows })
  } catch (e) {
    self.postMessage({ id, error: String(e) })
  }
}
