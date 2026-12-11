# Phase 3.8 evidence index

The PNGs are unedited application screenshots from Chrome. Desktop is 1920 × 1080, mobile is 390 × 844, and device scale is 1. The browser is paired only to the local test host. Prompt sources are kept collapsed in the Inspector captures. Imported source metadata appears only in the minimum UI needed to document the import.

## Reference workflow

| Capture | What to look for |
| --- | --- |
| [01](01-import-preview.png) | Actual reference filename, source totals, scope IDs and the review before confirmation. |
| [02](02-reference-library.png), [03](03-quick-configuration.png) | Saved revision and its enabled options in Quick Configuration. |
| [04](04-module-categories.png), [05](05-expanded-module.png) | Module categories and expanded editing of a synthetic module in the shared draft. |
| [06](06-campaign-binding.png), [07](07-session-binding.png) | Explicit campaign default and exact existing-session binding. |
| [08](08-model-profile.png) | Synthetic model scope and local limits. |
| [09](09-compiled-overview.png), [10](10-projected-messages.png), [12](12-comparison.png) | Complete compile, projected message ledger and the actual-source strategy comparison. |
| [11](11-unified-narrative.png), [16](16-immersive-narrative.png) | Fictional narrative, World State, letter and Nexus in both appearances. |
| [13](13-continue.png), [14](14-alternative.png), [15](15-impersonate.png) | In-progress Continue, selected alternative with swipes, and a player draft in the composer. |
| [17](17-mobile-narrative.png), [18](18-mobile-pt-br.png), [19](19-mobile-nexus.png), [20](20-mobile-immersive.png) | Narrow narrative, Brazilian Portuguese controls, expanded tracker and immersive diegetic panels. |

## Immersive renderer catalog

| Schemas | Panels |
| --- | --- |
| [D01](immersive-D01.png), [D02](immersive-D02.png), [D03](immersive-D03.png), [D04](immersive-D04.png) | Quest notice, letter, direct message, terminal |
| [D05](immersive-D05.png), [D06](immersive-D06.png), [D07](immersive-D07.png), [D08](immersive-D08.png) | Newspaper, poster, shop listing, journal |
| [D09](immersive-D09.png), [D10](immersive-D10.png), [D11](immersive-D11.png), [D12](immersive-D12.png) | Report, broadcast, book, system window |
| [D13](immersive-D13.png), [D14](immersive-D14.png), [D15](immersive-D15.png), [D16](immersive-D16.png), [D17](immersive-D17.png) | Identity card, schedule, notification, contract, group chat |

## Reproduce

Build the production web assets. Set `TAVERN_ENGINE_REFERENCE` to the original local reference and `TAVERN_CHROMIUM` to the review browser. Check the reference digest against `REFERENCE_COMPARISON.json`. Run Playwright with the pinned Node from the repository:

```powershell
$pinnedNode = '.\.tools\node_modules\node-win-x64\bin\node.exe'
& $pinnedNode .\node_modules\@playwright\test\cli.js test consolidation.spec.ts omp.spec.ts
```

The two cases write the indexed photos to `test-results/phase-3.8`. Captures 19 and 20 come from the same run's `test-results/phase-3.5/13-mobile-expanded-nexus.png` and `14-mobile-interfaces.png`. Both were captured with Immersive selected. The application test creates the character, persona, campaign and session on a disposable root, imports the reference through the actual UI, and sends only to an in-process mock. The catalog test enables every recognized schema in its fixture. Distinct photo captures may contain the same background conversation or surrounding schema panels.

[Synthetic scenario](SYNTHETIC_SCENARIO.json) · [Reference comparison counts](REFERENCE_COMPARISON.json) · [Exact test results](TEST_RESULTS.md) · [File checksums](SHA256SUMS.txt)
