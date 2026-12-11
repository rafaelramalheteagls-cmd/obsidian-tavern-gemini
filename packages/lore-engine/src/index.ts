import { ensure, messageCost } from '@tavern/core'

export type Entry = {id:string; key:string; text:string}
export const crossing: Entry = { id:'river-1', key:'lantern', text:'A blue lantern marks the ferry crossing after dusk.' }

export function activate(lines:readonly string[], entries:readonly Entry[]=[crossing], budget=96) {
  ensure(entries.length <= 32 && new Set(entries.map(e=>e.id)).size === entries.length,'lore-limit')
  const haystack = lines.slice(-6).map(line=>line.slice(-2048)).join('\n').toLowerCase()
  return entries.map(entry=>{
    ensure(entry.key.length > 0 && entry.key.length <= 64 && entry.text.length <= 1024,'lore-limit')
    const cost = messageCost({role:'system',content:entry.text})
    const reason = !haystack.includes(entry.key.toLowerCase()) ? 'no-match' : cost > budget ? 'lore-budget' : 'included'
    if (reason === 'included') budget -= cost
    return { ...entry, reason }
  })
}
