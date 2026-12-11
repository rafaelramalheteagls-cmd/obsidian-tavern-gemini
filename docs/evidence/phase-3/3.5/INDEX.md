# Phase 3.5 application evidence

Actual running-app captures from the offline Playwright case. Desktop images are 1920 × 1080. Mobile images are 390 × 844 in Chrome viewport emulation. The evidence uses an isolated synthetic database and three in-process mock inference attempts. Every PNG matches its original Playwright capture byte for byte. [SHA-256 checksums](SHA256SUMS.txt)

## Desktop trackers

| Capture | Renderer coverage |
| --- | --- |
| [01 · Opening narrative and collapsed Nexus](01-desktop-opening-collapsed-nexus.png) | T01 opening and closing World State, narrative handoff and collapsed Nexus |
| [02 · Expanded Nexus](02-desktop-expanded-nexus.png) | Expandable category overview, opened with the keyboard |
| [03a · Internal States, Relationships and Status](03a-desktop-trackers.png) | T02 repeated minds, T03 directed scores and T04 resource meters |
| [03b · Inventory, Quests and Combat](03b-desktop-trackers.png) | T05 owner and item table with categories, T06 active objective and T07 combat record |
| [03c · Skills, Reputation and Economy](03c-desktop-trackers.png) | T08 capabilities, T09 standing table and T10 wallet |
| [03d · Timeline, Party and Continuity](03d-desktop-trackers.png) | T11 scheduled event, T12 party roster and T13 evidence reference |
| [03e · Factions, NPC Status and Event Log](03e-desktop-trackers.png) | T14 influence, T15 NPC whereabouts and T16 current event outcome |

## Desktop diegetic interfaces

| Capture | Renderer coverage |
| --- | --- |
| [04a · Quest board](04a-desktop-interfaces.png) | D01 consecutive quest notices grouped at their narrative position |
| [04b · Letters and terminal](04b-desktop-interfaces.png) | D02 letter, D03 message and D04 terminal with the inert security fixture |
| [04c · Harbor dispatches](04c-desktop-interfaces.png) | D05 newspaper, D06 poster and D07 shop listing |
| [04d · Watch records](04d-desktop-interfaces.png) | D08 journal, D09 report and D10 broadcast |
| [04e · Reference and system](04e-desktop-interfaces.png) | D11 book excerpt, D12 in-world system window and D13 identity card |
| [04f · Ferry operations](04f-desktop-interfaces.png) | D14 schedule, D15 notification and D16 contract |
| [04g · Watch conversation](04g-desktop-interfaces.png) | D17 group chat and the transition to Nexus |

## Desktop interaction states

| Capture | What it shows |
| --- | --- |
| [05 · Structured streaming](05-desktop-streaming.png) | Visible narrative, pending split Nexus delimiter and Stop |
| [06 · Continue recovery](06-desktop-continue-recovery.png) | Locked prose, pending field recovery and the cutoff explanation |
| [07 · Alternative selected](07-desktop-alternative.png) | Second swipe with different opening and closing World State |
| [08 · Malformed output](08-desktop-diagnostics.png) | Unknown tag, missing closure, tail after the footer and placement diagnostics |
| [09 · Raw response](09-desktop-raw.png) | Original delimiters and English field names in the raw view |
| [10 · Presentation preferences](10-desktop-preferences.png) | Rendering, raw inspection, density, default Nexus state and individual tracker visibility |

## Mobile

| Capture | What it shows |
| --- | --- |
| [11 · Streaming](11-mobile-streaming.png) | Pending block and the responsive Stop control |
| [12 · Narrative](12-mobile-narrative.png) | Opening World State, prose and Nexus |
| [13 · Expanded Nexus](13-mobile-expanded-nexus.png) | Two Internal States records in a narrow layout |
| [14 · Diegetic interfaces](14-mobile-interfaces.png) | Message, fictional terminal and newspaper |
| [15 · Diagnostics](15-mobile-diagnostics.png) | Expanded structural problems and Continue refusal |
| [16 · Raw response](16-mobile-raw.png) | Wrapped, selectable raw response |
| [17 · Brazilian Portuguese](17-mobile-portuguese.png) | Localized World State, fields, Nexus and composer |

## Reproduction

Use the existing installed dependencies and the offline Chrome launch settings. The reference variable lets the browser test verify the source hash and use its first order scope. The server tests exercise both supplied scopes. The bound synthetic fallback uses the same schema registry.

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json).Path
& $n node_modules/@playwright/test/cli.js test omp.spec.ts
```

The test creates Quay Watch for trackers and saved alternatives, Harbor Dispatches for diegetic objects, Interrupted Registry for diagnostics and raw inspection, Coming Through the Fog for pending streaming and Stop, and Mooring Watch for Native Continue. In Settings, open Appearance and expand Tracker visibility to inspect presentation-only controls. The test saves the captures to `test-results/phase-3.5/`, switches language and viewport through the running app, and closes its local server when done. [Synthetic fixtures](OMP_FIXTURES.json) · [Exact test results](TEST_RESULTS.md)
