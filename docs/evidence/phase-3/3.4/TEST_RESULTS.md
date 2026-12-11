# Phase 3.4 offline verification

Verified on Windows x64 on 10 December 2026 against implementation `06bd334`. Vitest and Playwright ran serially. Inference verification used scripted and in-process or numeric-loopback mock providers. The supplied source had zero provider requests.

## Commands

```powershell
.\tavern.cmd check
.\tavern.cmd run build
.\tavern.cmd test
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
.\tavern.cmd run browser
& .\.tools\node_modules\node-win-x64\bin\node.exe --import tsx --import ./test/child-guard.ts scripts/audit-protocols.mts $env:TAVERN_ENGINE_REFERENCE
git diff --check
```

The audit prints the sanitized fixture as JSON. The package stores UTF-8 with LF line endings.

| Check | Exact result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Production build | Exit 0, 127 modules in 281 ms, 503.40 kB chunk size warning |
| Vitest | Exit 0, 24 files, 154 passed, 0 failed, 0 skipped, 8.26 s |
| Playwright with the local reference | Exit 0, 15 passed, 0 failed, 0 skipped, 49.1 s, one Chrome worker |
| Reference audit | Exit 0, 2 scopes × 2 strategies × 6 mode contexts × 4 budgets, plus Native conflict probes |
| Deterministic JSON | Same bytes twice, SHA-256 `d075265fab2bc879f5da8b082d94e3ec6fd678361f693980f8f7dbe9e92ae025` |
| Byte-matched screenshots | Six, five at 1920 × 1080 and one at 390 × 844 |
| External inference requests | 0 |

The five added macro tests cover legacy family order, reassignment, empty and undefined reads, whitespace, Unicode, malformed and nested syntax, opaque substitutions, per-compilation scopes and resource bounds. The four added server tests cover fresh trigger paths, disabled trackers, OOC text preservation, Continue prefix variants and cancellation, prefill refusal, overflow, source nudge and player-only impersonation. The new browser case verifies expanded and blocked Inspector views, in-place mode selection, inert markup, and narrow Brazilian Portuguese layout. An earlier fixture assertion expected six supplemental marker rows before those rows had been seeded. The completed fixture and the final suite passed.

The synthetic audit sent exactly one request to an in-process mock. The preview and dispatch message hashes matched, and the gateway used the same fingerprint as the persisted attempt. The reference never reached a provider. [Inspect the sanitized evidence](PROTOCOL_FIXTURES.json) · [Review screenshots](INDEX.md)
