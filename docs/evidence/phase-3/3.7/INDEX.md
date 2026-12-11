# Phase 3.7 application evidence

Actual screenshots of the running Tavern application with synthetic fixtures and a temporary data root. Desktop is 1920 × 1080. Mobile is 390 × 844 in Chrome viewport emulation. [Checksums](SHA256SUMS.txt)

## Desktop

| Capture | View |
| --- | --- |
| [01 · Quick Inspector](01-desktop-quick.png) | Compact status, input estimate, output reserve and entry to Pro |
| [02 · Overview](02-desktop-overview.png) | Frozen revisions, operation, budget summary and fingerprint |
| [03 · Canonical messages](03-desktop-final-messages.png) | Message order, role filter, estimates and source references |
| [04 · Provider projection](04-desktop-projected-messages.png) | Explicit developer-role projection and merged messages |
| [05 · Module Activation](05-desktop-activation.png) | Friendly identifiers, search and emitted-message navigation |
| [06 · Macro Trace](06-desktop-macros.png) | Safe variable name, source, declaration and execution sequence |
| [07 · Context Budget](07-desktop-budget.png) | Allocated input, reserves, remaining capacity and partition |
| [08 · Removed context](08-desktop-history-reductions.png) | History Priority with whole-turn grouping |
| [09 · Effective model](09-desktop-model.png) | Pinned revision, effective values, source precedence and assumptions |
| [10 · OMP Contracts](10-desktop-omp.png) | World State, Nexus and enabled output schemas |
| [11 · Comparison](11-desktop-comparison.png) | Compatibility versus Native on frozen synthetic input |
| [12 · History](12-desktop-historical.png) | Original attempt, available usage, transport and OMP evidence |
| [13 · Safe export](13-desktop-safe-export.png) | Redacted local JSON preview and download |
| [19 · Grouped diagnostics](19-desktop-diagnostics.png) | Blocking nested-macro explanation and diagnostic details |

## Mobile

| Capture | View |
| --- | --- |
| [14 · Navigation](14-mobile-navigation.png) | Full-screen layout and localized section control |
| [15 · Messages](15-mobile-messages.png) | Wrapped canonical message inspection |
| [16 · Budget](16-mobile-budget.png) | Responsive context allocation and limits |
| [17 · Diagnostics](17-mobile-diagnostics.png) | Blocking issue on a narrow display |
| [18 · Comparison](18-mobile-comparison.png) | Stacked comparison results |
| [20 · PT-BR](20-mobile-portuguese.png) | Localized macro diagnostic and Inspector navigation |

## Reproduction

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n node_modules/vite/bin/vite.js build apps/web
& $n node_modules/@playwright/test/cli.js test inspector.spec.ts
```

The browser case creates Inspector Quay and Blocked Workshop in a temporary data root. It opens Quick Inspector, reviews the draft artifact, compares both strategies, downloads redacted diagnostics and performs one in-process mock generation. It then inspects a stored attempt with unavailable exact content and the new attempt with retained evidence. It checks keyboard navigation and the full-screen 390 × 844 presentation. Captures are saved in `test-results/phase-3.7/`.

## Comparison fixtures

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
& $n --import tsx --import ./test/child-guard.ts scripts/audit-inspector.mts
& $n --import tsx --import ./test/child-guard.ts scripts/audit-inspector.mts references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json
```

The fixture JSON combines both command outputs. Prompt excerpts are hashed and the supplied reference stays outside the archive. [Sanitized comparison fixture](COMPARISON_FIXTURES.json) · [Exact results](TEST_RESULTS.md)
