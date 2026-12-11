# Phase 3.8 offline verification

Windows x64, pinned Node 24.24.0, pnpm 11.25.0, Vitest 5.1.2, Playwright 1.65.2 and Chrome 158.0.8127.108. Vitest completed before Playwright started. Playwright used one worker and zero configured retries.

```powershell
$pinnedNode = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $pinnedNode .\node_modules\typescript\bin\tsc --noEmit
& $pinnedNode scripts/boundaries.mjs
& $pinnedNode .\node_modules\vite\bin\vite.js build apps/web
& $pinnedNode .\node_modules\vitest\vitest.mjs run
& $pinnedNode .\node_modules\@playwright\test\cli.js test
.\tavern.cmd start prepare-phase3-practice '.\references\Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json'
```

The final TypeScript, boundaries, build and browser commands were rerun together after Vitest. Their order in the block describes the dependency and verification workflow. Playwright output passed through a filter for pairing URLs before capture. The test guard blocks non-loopback traffic, and browser cases reject foreign origins. No external inference or authenticated discovery was performed. The new reference case uses the locally supplied file and only skips when that file is unavailable to the runner.

| Check | Final result |
| --- | --- |
| TypeScript | Exit 0, no output |
| Package boundaries | Exit 0, `Package boundaries checked` |
| Vite production build | 144 modules, 510 ms, 483.67 kB main JS, 63.24 kB lazy Inspector JS, zero chunk warnings |
| Vitest | 216 passed across 30 files in 10.50 s, zero failed or skipped |
| Playwright | 19 passed in 1.5 min, zero failed or skipped |
| New coverage | Two Vitest cases plus one reference browser case. Existing OMP browser case adds assertions and captures for the presentation preference. |
| Windows startup | Wrapper reported pinned pnpm 11.25.0, accepted pinned Node 24.24.0 and prepared the dedicated practice root. Only the synthetic SQLite store and marker were present at initial preparation. |
| Visual and source checks | 37 PNGs, two viewports, reference SHA-256 unchanged |

The first full Vitest pass during development recorded two failures. The new recovery test initially expected no user turn before accepting a recovered assistant reply. It now verifies that the already submitted user turn is present and the assistant partial is unpublished. The existing asset security case hit Windows sandbox `EPERM` on a temporary NTFS hard link. The full offline rerun on the Windows host passed with the security assertion intact.

Focused browser runs exposed selector mistakes for the expanded module field, Preset Library tab, unopened session, operation selector, live-preview text, historical selector and dismissal of the mobile drawer. One full browser run caught the structured preview selector and passed the 18 previous cases. A later full run passed the new case and recorded a 45-second timeout in the existing Characters case. The final full run passed that case in 3.2 seconds and all other cases. Existing timeouts and assertions were preserved. The new reference workflow uses a 105-second ceiling and a 9-second per-action timeout.

[Build log](BUILD.txt) · [Unit and integration log](VITEST.txt) · [Browser log](PLAYWRIGHT.txt) · [Visual evidence](INDEX.md)
