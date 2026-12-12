export type Message = {
  id: string
  me: boolean
  text?: string
  photo?: string
  sound?: string
  seconds?: number
}
export const initial: Message[] = [
  { id: 'm0a', me: false, text: 'Finally, sunshine tomorrow!' },
  { id: 'm0c', me: true, text: 'I’ll charge the camera tonight.' },
  { id: 'm1', me: false, text: 'Still up for the lake tomorrow?' },
  { id: 'm2', me: true, text: 'Definitely. Remember this view?' },
  { id: 'm3', me: true, photo: '~/assets/lake.jpg' },
  { id: 'm4', me: false, text: 'How could I forget? Which way do I go from the dock?' },
  { id: 'm5', me: true, sound: '~/assets/directions.m4a', seconds: 5 },
  { id: 'm6', me: false, text: 'Got it. I’ll bring coffee. What time should we meet?' },
]
export type Request = { op: 'read' | 'clear' | 'write'; value?: Message }
export const schema = 'CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, body TEXT NOT NULL)'
export const insert = 'INSERT OR REPLACE INTO messages(id,body) VALUES(?,?)'
export const read = 'SELECT body FROM messages ORDER BY rowid'
export const clear = 'DELETE FROM messages'
