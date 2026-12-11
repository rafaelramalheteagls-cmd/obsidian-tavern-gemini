import { ensure, snapshot, type Snapshot } from '@tavern/core'

// The native fixture recognizes a single, explicit action notation. No prose inference.
export function reduceTurn(base: Snapshot, revision: string, role: string, text: string, recognizeFixtureAction=true) {
  ensure(text.trim() && text.length <= 32000 && !text.includes('\0'), 'invalid-text')
  let coins = base.coins
  if (role === 'assistant' && recognizeFixtureAction) {
    const rest = text.replace(/\[spend ([1-9]\d{0,5})\]/g, (_, value: string) => {
      coins -= Number(value)
      return ''
    })
    ensure(!/\[spend\b/i.test(rest), 'invalid-action')
  }
  return snapshot(revision, coins)
}
