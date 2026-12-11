# Phase 3.6 application and budget evidence

These screenshots show the running application with a temporary data root, synthetic conversations and an in-process Gateway. Desktop captures are 1920 × 1080. Mobile captures are 390 × 844 in Chrome viewport emulation. The test allows the app's numeric loopback origin and refuses other requests. [Screenshot checksums](SHA256SUMS.txt)

| Capture | State shown |
| --- | --- |
| [01 · Model profile library](01-desktop-profile-library.png) | Reusable local model profiles with pinned revision numbers |
| [02 · Model profile editor](02-desktop-model-editor.png) | Exact identifier, family template, scope and evidence declaration |
| [03 · Capabilities and compatibility](03-desktop-capabilities.png) | Context and output, local tokenizer, overhead, roles, ordering and reasoning |
| [04 · Strict overflow](04-desktop-strict-overflow.png) | Blocked dispatch with required content retained |
| [05 · Effective configuration](05-desktop-effective-provenance.png) | Pinned model revision, effective settings, source precedence and assumptions |
| [06 · Context budget ledger](06-desktop-allocation-ledger.png) | Successful History Priority allocation, reserve, overhead and remaining capacity |
| [07 · Removed context](07-desktop-history-reductions.png) | Whole oldest history units and their estimated costs |
| [08 · Unsupported placement](08-desktop-incompatible-roles.png) | Blocked intermediate system message |
| [09 · Mobile compatibility](09-mobile-incompatible-roles.png) | Readable blocked compilation in the narrow Inspector |
| [10 · PT-BR profile library](10-mobile-pt-br-library.png) | Localized profile library and revision selection |
| [11 · PT-BR model editor](11-mobile-pt-br-editor.png) | Localized model identity, evidence and capability labels |
| [12 · PT-BR budget ledger](12-mobile-pt-br-ledger.png) | Localized input reserve and budget details |

## Reproduce the application captures

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n node_modules/vite/bin/vite.js build apps/web
& $n node_modules/@playwright/test/cli.js test model-budget.spec.ts
```

The browser case creates the Harbor Watch and Signal Tests fixtures. Open Settings and choose Model Profiles. The case saves a model, pins it to the session, compares Strict and History Priority in the Inspector, and sends once to the in-process mock. It then opens the incompatible Signal Tests profile and repeats representative views in Brazilian Portuguese. Captures are saved in `test-results/phase-3.6/`.

## Reproduce the actual-source matrix

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
& $n --import tsx --import ./test/child-guard.ts scripts/audit-budgets.mts references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json
```

The audit prints a deterministic JSON matrix. Its compact row arrays follow the named `columns` header. Representative allocations include removed synthetic IDs and costs. The original reference stays outside the archive. [Budget matrix](BUDGET_MATRIX.json) · [Synthetic selection fixtures](BUDGET_FIXTURES.json) · [Exact test results](TEST_RESULTS.md)
