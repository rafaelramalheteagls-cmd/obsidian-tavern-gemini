# Phase 2 final offline test results

Run on Windows x64 on 10 December 2026 against implementation `12901f7`. The test data roots and browser profiles were temporary. The browser and the test process restricted traffic to numeric loopback. Model transports were scripted or mocked.

## Regression suite

```powershell
.\tavern.cmd check
.\tavern.cmd run build
.\tavern.cmd test
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\tavern.cmd run browser
git diff --check
```

| Check | Final result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Vite build | Exit 0 · 122 modules · 227 ms |
| Vitest 5.1.2 | Exit 0 · 19 of 19 files · 129 passed · 0 failed · 0 skipped · 5.72 s |
| Playwright | Exit 0 · 12 passed · 0 failed · 0 skipped · 36.3 s · one installed Chrome worker |
| Git whitespace check | Exit 0 |
| Captures | 28 actual PNGs checked against browser originals by SHA-256 and dimensional equality |
| External provider requests | 0 |

| Browser case | Duration |
| --- | --- |
| Appearance preview, legacy preferences and bilingual mobile routes | 4.6 s |
| Card preview, explicit confirmation, duplicates and export | 1.5 s |
| Character library, editor and pinned revisions | 3.0 s |
| Campaigns, independent sessions and historical configurations | 3.4 s |
| Paired chat, streaming, persistence, edit, branch and cancel | 3.5 s |
| Narrow viewport, Portuguese, Unicode, keyboard and inert HTML | 2.0 s |
| Connections, sessions and authorization gating | 1.3 s |
| Synthetic BeaverNet payload review with send blocked | 837 ms |
| Routes, resize, workspace persistence, focus and drawers | 2.5 s |
| Paired prompt review, explicit mock send and mobile stop | 4.2 s |
| Persona defaults and immutable session bindings | 2.4 s |
| Mock owner chat, swipes, recovery, revocation and bilingual evidence | 5.0 s |

During development the added browser case exposed fixture issues with a missing nullable provider field, an ambiguous focus-control selector and a restart assertion that assumed browser storage was shared across ports. The final case uses valid service input, an explicit checkbox role and a real resume action after restart. It also checks the labels and focus behavior of the new controls. No earlier assertions were removed.

## Supplemental benchmark

The existing synthetic SQLite benchmark ran with its network guard and a separate working directory so the Phase 1.3 baseline output stayed intact. From the repository root, the command was:

```powershell
$phaseTwoBenchmarkRoot = Join-Path (Resolve-Path .).Path ('.tmp\phase-2-benchmark-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $phaseTwoBenchmarkRoot -Force | Out-Null
$env:TAVERN_PHASE_TWO_BENCHMARK_ROOT = $phaseTwoBenchmarkRoot
& .\.tools\node_modules\node-win-x64\bin\node.exe --import tsx --import ./test/child-guard.ts --input-type=module -e 'const entry=import.meta.resolve("./scripts/benchmark.mts");process.chdir(process.env.TAVERN_PHASE_TWO_BENCHMARK_ROOT);await import(entry)'
```

Exit 0. All four benchmark sizes completed. Median milliseconds from three samples are listed below. The measurements are observational and machine-dependent.

| Messages | Load | Plan | Publish | Select |
| --- | ---: | ---: | ---: | ---: |
| 100 | 0.70 | 0.46 | 4.81 | 4.02 |
| 1,000 | 9.25 | 2.12 | 21.27 | 18.96 |
| 5,000 | 33.91 | 12.65 | 115.92 | 126.15 |
| 10,000 | 58.07 | 18.44 | 233.62 | 242.61 |

The owner checklist, live interoperability, native-device testing and independent accessibility tooling were outside this automated run. The dependency inventory was not regenerated because this increment changes no dependencies. Mobile results use Chrome viewport emulation.

[Phase 2 report](PHASE_2_REPORT.md) · [Manual checklist](PHASE_2_MANUAL_CHECKLIST.md) · [Screenshot index](evidence/phase-2/2.6/INDEX.md)
