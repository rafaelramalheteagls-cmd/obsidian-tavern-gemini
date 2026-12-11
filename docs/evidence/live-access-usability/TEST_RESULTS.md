# Live Access offline verification

Windows x64, Node 24.24.0, Vitest 5.1.2, Playwright 1.65.2 and Chrome 158.0.8127.108. Vitest completed before Playwright started. Playwright used one worker and zero configured retries.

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
| Production build | Exit 0, Vite 8.4.2, 144 modules in 273 ms, 494.20 kB main entry, no chunk warning |
| Vitest | 221 passed across 31 files in 13.56 s, zero failed or skipped |
| Playwright | 21 passed in 1.4 min, zero failed or skipped |
| Additional coverage | Three Vitest cases and one Playwright case |
| External requests | 0 |
| Evidence | Six desktop and two mobile screenshots |

A development TypeScript check found a stale setter after removing the standalone Live Access navigation. The final type check passed after removing the remaining call. An earlier focused browser run passed all nine selected cases. The final full run retained all existing cases and their timeouts. Existing browser scenarios explicitly open Advanced controls when exercising scoped restrictions or per-message review. The existing provider failure case also verifies the new connection-error indicator.

The Windows host run uses DPAPI and supports the pre-existing NTFS hard-link and loopback socket fixtures. Browser output was filtered for pairing fragments. Mock provider traffic is loopback or simulated transport only.

[Build log](BUILD.txt) · [Vitest log](VITEST.txt) · [Playwright log](PLAYWRIGHT.txt) · [Visual index](INDEX.md)
