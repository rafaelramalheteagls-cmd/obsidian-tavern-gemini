# Phase 3.7 offline verification

Verified on 11 December 2026 against implementation `2011368`. Windows x64, Node 24.24.0, Vitest 5.1.2, Vite 8.4.2 and installed Chrome. Vitest exited before Playwright began. The browser used one worker and allowed the numeric loopback application and offline fixtures only.

## Commands

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json).Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n node_modules/typescript/bin/tsc --noEmit
& $n scripts/boundaries.mjs
& $n node_modules/vite/bin/vite.js build apps/web
& $n node_modules/vitest/vitest.mjs run
& $n node_modules/@playwright/test/cli.js test
& $n --import tsx --import ./test/child-guard.ts scripts/audit-inspector.mts
& $n --import tsx --import ./test/child-guard.ts scripts/audit-inspector.mts $env:TAVERN_ENGINE_REFERENCE
git diff --check c874dec HEAD
```

| Check | Result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Production build | 144 modules in 731 ms, 483.44 kB main chunk, no chunk warning |
| Vitest | 214 passed in 29 files in 8.93 s, zero failures or skips |
| Playwright | 18 passed in 57.0 s, one Chrome worker, zero failures or skips |
| Preserved regression cases | All 207 Vitest and 17 Playwright cases |
| Comparison audit | Two original source scopes and two synthetic scopes, byte-identical repeated results |
| Comparison fixture SHA-256 | `c24367f530ed5c31eea161ff2d2c6b651467f0095d870ed2917903fbd81a5127` |
| Source SHA-256 | `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3` |
| Actual captures | 20, byte-matched to Playwright originals |
| Phase 3.7 browser inference | One in-process mock call, no discovery |
| External requests and tokenizer downloads | 0 |

Seven new Vitest cases exercise source-linked canonical and wire messages, activation-only decisions, comparison isolation and stale checks, reviewed dispatch equivalence, historical pinning and unavailable evidence, bounded safe exports, and redaction of recognizable patterns in explicit message copies. The new browser case covers keyboard source navigation, body-free metadata export, controlled fixture dispatch and history, OMP, fullscreen, mobile and PT-BR. Existing provider authorization and chat cases remain in the suite.

Earlier passes found an approval-label and transcript-markup mismatch, mobile navigation's missing explicit accessible name, and two short waits expiring during local fixture streaming. The app keeps the original supervised review labels and transcript behavior. The legacy streaming case allows the demo's local completion window while retaining its streaming, acceptance, swipe and cancellation assertions. [Application evidence](INDEX.md)
