# Offline verification of the resume review

Windows, Node.js 24.24.0, Vitest 5.1.2 and Playwright 1.65.2 with local Chromium. The runtime implementation remained at `8834180d525b56acbeec8f2491de6725c91f6d9a`. Only documentation, review evidence and the archive ignore rule changed.

```powershell
$n = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n .\node_modules\typescript\bin\tsc --noEmit
& $n scripts/boundaries.mjs
& $n .\node_modules\vite\bin\vite.js build apps/web
& $n .\node_modules\vitest\vitest.mjs run
& $n .\node_modules\@playwright\test\cli.js test
```

| Check | Result |
| --- | --- |
| TypeScript | Exit 0. [Output](typecheck.txt) |
| Architecture boundaries | Exit 0. [Output](boundaries.txt) |
| Production build | Exit 0. 145 modules in 1.01 seconds. The 505.70 kB main chunk triggered Vite’s size warning. [Output](build.txt) |
| Vitest | 234 passed across 33 files in 19.30 seconds, zero failures or skips. [Output](vitest.txt) |
| Playwright | 22 passed in 1.5 minutes, one worker, zero failures, skips or retries. [Output](playwright.txt) |
| Retained order comparison | All five hashed upstream bodies checked against the archived Tavern Native separate request. [Evidence](ORDER_RECHECK.json) |

Vitest and Playwright ran serially. Existing deterministic fixtures ran only as part of the complete regression. The Phase 3 comparison harness was not rerun as a new experiment.
