# API Connections offline verification

Windows x64 with Node 24.24.0, Vitest 5.1.2, Playwright 1.65.2 and Chrome 158.0.8127.108. Full Vitest completed before Playwright started. Playwright used a single worker and zero configured retries.

```powershell
$pinnedNode = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $pinnedNode .\node_modules\typescript\bin\tsc --noEmit
& $pinnedNode scripts/boundaries.mjs
& $pinnedNode .\node_modules\vite\bin\vite.js build apps/web
& $pinnedNode .\node_modules\vitest\vitest.mjs run
& $pinnedNode .\node_modules\@playwright\test\cli.js test
```

| Check | Result |
| --- | --- |
| TypeScript | Exit 0, no output |
| Package boundaries | Exit 0, `Package boundaries checked` |
| Production build | Exit 0, Vite 8.4.2, 144 modules in 274 ms, no chunk warning |
| Vitest | 218 passed, 31 files, 12.10 s, zero failed or skipped |
| Playwright | 20 passed, 1.3 min, zero failed or skipped |
| External provider calls | 0 |
| Evidence | Six desktop captures and two mobile captures, all from the final compiled app |

The development TypeScript check flagged the event-target comparison and passed after it was replaced with DOM identity checking. Focused Playwright runs identified an authentication selector and dialog synchronization issue in the new test. An existing workspace test also reopened its conversation while the answer was still streaming. The test now waits for Stop to disappear before navigating and retains its previous assertions and timeout. The prior connection cases use the new button labels. The final serial suite passed on the first run with these corrections.

Windows host permissions were used to exercise DPAPI, NTFS hard links in the existing asset test and local sockets. Browser output was filtered for pairing fragments before archival. The evidence excludes credentials, app data and provider response bodies.

[Build log](BUILD.txt) · [Vitest log](VITEST.txt) · [Playwright log](PLAYWRIGHT.txt) · [Screenshot index](INDEX.md)
