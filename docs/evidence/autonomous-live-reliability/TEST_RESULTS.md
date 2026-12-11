# Offline verification results

Windows with pinned Node.js 24.24.0, Vitest 5.1.2, Playwright 1.65.2 and installed Chromium. Vitest completed before Playwright. The browser used one worker and zero retries.

```powershell
$node = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_MATRIX_EVIDENCE = Join-Path $PWD '.data/reliability-investigation/tavern-matrix.json'
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $node .\node_modules\typescript\bin\tsc --noEmit
& $node scripts/boundaries.mjs
& $node .\node_modules\vite\bin\vite.js build apps/web
& $node .\node_modules\vitest\vitest.mjs run
& $node .\node_modules\@playwright\test\cli.js test
```

| Check | Result |
| --- | --- |
| TypeScript | Exit 0. [Output](typecheck.txt) |
| Architecture | Exit 0. [Output](boundaries.txt) |
| Vite | Exit 0. 145 modules in 310 ms. Main JavaScript 505.70 kB and 150.91 kB gzip. Vite emitted one chunk-size warning. [Output](build.txt) |
| Vitest | 234 passed across 33 files in 15.16 seconds. Zero failed, skipped or unhandled errors. [Output](vitest.txt) |
| Playwright | 22 passed in 1.8 minutes. Zero failed or skipped. [Output](playwright.txt) |
| Controlled experiment | 25 Tavern simulated HTTPS requests, five pinned upstream loopback requests, and zero external requests. [Machine-readable output](EXPERIMENTS.json) |
| Owner-command rehearsal | Exact scoped review, changed-body rejection, zero discovery and connection tests permitted, simulated consumed scope rejected, and zero dispatches. [Output](owner-command-rehearsal.txt) |

Earlier runs exposed a reasoning-only fixture expectation and two browser selector or presentation issues during the investigation. The fixture correctly expects `reasoning-only`. The Inspector now shows one applicable budget ledger and the generation screenshot test selects the outer provider details disclosure. The original baseline assertions remain in place. The exact upstream capture and screenshot command are in the [evidence index](INDEX.md).
