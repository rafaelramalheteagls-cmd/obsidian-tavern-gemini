# Offline test results

Windows with pinned Node.js 24.24.0, Vitest 5.1.2 and Playwright 1.65.2. Browser runs used installed Chromium and one worker. Vitest completed before Playwright started.

```powershell
$node = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $node .\node_modules\typescript\bin\tsc --noEmit
& $node scripts/boundaries.mjs
& $node .\node_modules\vite\bin\vite.js build apps/web
& $node .\node_modules\vitest\vitest.mjs run
& $node .\node_modules\@playwright\test\cli.js test
& $node .\node_modules\@playwright\test\cli.js test test/browser/generation-reliability.spec.ts
```

| Check | Final result |
| --- | --- |
| TypeScript | Exit 0. [Output](typecheck.txt) |
| Package boundaries | Exit 0. [Output](boundaries.txt) |
| Vite | Exit 0. 145 transformed modules in 372 ms. Main JavaScript 502.08 kB uncompressed and 149.96 kB gzip. Vite reported one chunk-size warning. [Output](build.txt) |
| Vitest | 231 passed across 32 files in 15.62 seconds. Zero failed, skipped or unhandled errors. Original 221 cases preserved. [Output](vitest.txt) |
| Playwright | 22 passed in 1.5 minutes. Zero failed or skipped. Original 21 cases preserved. [Output](playwright.txt) |
| Screenshot recapture | One targeted Playwright case passed again in 5.7 seconds with the missing Nexus and failed-attempt headings in view. [Output](browser-evidence.txt) |
| Upstream downstream capture | 16 synthetic requests received at loopback. Twelve comparison samples and four history setup requests. [Sanitized fixture](PARITY_FIXTURES.json) |

An earlier full unit run exposed HTTPS mocks that lacked the request listener interface required by always-on diagnostic observation. After the test doubles implemented that interface, the full run passed with existing assertions intact. During upstream fixture setup, failed sandboxed attempts sent zero external requests. The final capture used the exact Custom Chat Completion destination for every generation. No external inference, discovery or connection probes were performed.
