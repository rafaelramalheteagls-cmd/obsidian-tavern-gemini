# Phase 3.3 offline test results

Verified on Windows x64 on 10 December 2026 using implementation `2065c5d`. All provider behavior was exercised with the offline demo, an in-process mock or the existing numeric loopback mocks. The supplied preset was used locally for diagnostics and had zero dispatches.

## Commands

```powershell
.\tavern.cmd check
.\tavern.cmd run build
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
.\tavern.cmd run browser
.\tavern.cmd test
& .\.tools\node_modules\node-win-x64\bin\node.exe --import tsx --import ./test/child-guard.ts scripts/audit-compilation.mts $env:TAVERN_ENGINE_REFERENCE
git diff --check
```

## Results

| Check | Exact result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Vite production build | Exit 0, 127 modules in 221 ms. The JavaScript chunk was 500.61 kB and triggered Vite's 500 kB warning. |
| Playwright with the supplied reference | Exit 0, 14 passed, 0 failed, 0 skipped, 56.6 s, one installed Chrome worker |
| Focused compilation browser case | Exit 0, 1 passed in 5.6 s, with the supplied reference |
| Vitest serial | Exit 0, 22 files, 145 passed, 0 failed, 0 skipped, 9.61 s |
| Compilation fixture audit | Exit 0, byte-identical when repeated, one mock dispatch, zero dispatches for the reference |
| Git whitespace check | Exit 0 |
| Screenshots | Three byte matches against browser originals, two at 1920 × 1080 and one at 390 × 844 |

While both suites were running concurrently, the existing real-entry-point test exceeded its six-second startup deadline. That Vitest run had 144 passes and one failure. The full serial rerun passed without changing the test, its deadline or the implementation. The browser suite completed during the earlier combined run.

New server cases cover scope and role handling, depth order and boundaries, private-field exclusion, exact actor and preset references, deterministic replay, pre-response lineage, Continue prefix count, impersonation and saved swipe selection, unsupported semantics and budget failure. A blocked or mismatched review preserved the live grant's request and token balances. The browser case verified the fingerprint against the persisted mock attempt and equal messages at the mock gateway. It also exercised a stale digest refusal, blocked send, and desktop and Portuguese mobile Inspector states.

[Evidence index](INDEX.md) · [Sanitized fixtures](COMPILATION_FIXTURES.json)
