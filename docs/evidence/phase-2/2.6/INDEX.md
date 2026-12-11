# Phase 2 visual evidence

These are actual screenshots from the completed Tavern build. Tests use original synthetic characters, personas, campaigns, conversations and artwork in temporary roots. Playback uses the offline demo gateway. A separate network guard allows only numeric loopback, and each capture verifies that pairing information has been removed. The narrow images use Chrome viewport emulation.

## Appearance and workspace

| Capture | State | Viewport | Reproduction |
| --- | --- | --- | --- |
| [01-appearance-desktop.png](01-appearance-desktop.png) | Appearance with live typography preview | 1920 × 1080 | Choose sans serif, large type, relaxed lines and narrow reading width. |
| [02-custom-reading-desktop.png](02-custom-reading-desktop.png) | Customized narrative | 1920 × 1080 | Hide avatars and campaign covers, then resume the seeded chronicle. |
| [03-workspace-desktop.png](03-workspace-desktop.png) | Workspace width and collapsed-panel controls | 1920 × 1080 | Persist custom widths and collapsed panels, restart and open Workspace. |
| [04-home-mobile.png](04-home-mobile.png) | Home with recent campaigns in Brazilian Portuguese | 390 × 844 | Reset appearance and workspace, choose Português (BR), then open Início from the drawer. |
| [05-personas-mobile.png](05-personas-mobile.png) | Persona library in Brazilian Portuguese | 390 × 844 | Open Personas from the mobile drawer and inspect the seeded persona. |
| [06-campaign-mobile.png](06-campaign-mobile.png) | Campaign cover and overview in Brazilian Portuguese | 390 × 844 | Open Crônicas, then open the Porto de Cobre campaign. |
| [07-appearance-mobile.png](07-appearance-mobile.png) | Appearance in Brazilian Portuguese | 390 × 844 | Open Configurações and jump to Aparência. Scroll below the first viewport to see the lower controls. |

## Consolidated workflows

These captures were taken by the full browser suite against the same final build. The suite writes the original files under `test-results/phase-2.1/` through `test-results/phase-2.6/`.

| Capture | State | Viewport | Reproduction |
| --- | --- | --- | --- |
| [focus-desktop.png](workflows/focus-desktop.png) | Focused chat with the side panels hidden | 1920 × 1080 | Send a demo reply, then enter Focus mode. `client.spec.ts` |
| [navigation-mobile.png](workflows/navigation-mobile.png) | Mobile navigation drawer | 390 × 844 | Open the Conversations drawer in the narrow layout. `client.spec.ts` |
| [context-mobile.png](workflows/context-mobile.png) | Mobile session details drawer | 390 × 844 | Close navigation and open Session details. `client.spec.ts` |
| [character-grid-desktop.png](workflows/character-grid-desktop.png) | Character library grid | 1920 × 1080 | Open the seeded character library in Grid view. `characters.spec.ts` |
| [character-filters-desktop.png](workflows/character-filters-desktop.png) | Collections and filters | 1920 × 1080 | Create a collection and apply the tag and collection filters. `characters.spec.ts` |
| [character-revisions-desktop.png](workflows/character-revisions-desktop.png) | Character editor and revision history | 1920 × 1080 | Save a second revision and inspect the previous version. `characters.spec.ts` |
| [character-list-mobile.png](workflows/character-list-mobile.png) | Character library on mobile | 390 × 844 | Open List view at mobile width. `characters.spec.ts` |
| [character-editor-mobile.png](workflows/character-editor-mobile.png) | Character editor on mobile | 390 × 844 | Open a character editor at mobile width. `characters.spec.ts` |
| [persona-default-desktop.png](workflows/persona-default-desktop.png) | Global persona default | 1920 × 1080 | Choose the default persona and inspect the library. `personas.spec.ts` |
| [persona-revisions-desktop.png](workflows/persona-revisions-desktop.png) | Persona editor and revision history | 1920 × 1080 | Save a revision, then review the earlier persona. `personas.spec.ts` |
| [persona-editor-mobile.png](workflows/persona-editor-mobile.png) | Persona editor on mobile | 390 × 844 | Open the persona editor at mobile width. `personas.spec.ts` |
| [campaign-creation-desktop.png](workflows/campaign-creation-desktop.png) | Campaign creation with local cover and defaults | 1920 × 1080 | Fill in the campaign form and upload the fixture cover. `chronicles.spec.ts` |
| [campaign-sessions-desktop.png](workflows/campaign-sessions-desktop.png) | Campaign overview and session list | 1920 × 1080 | Create two synthetic sessions in the campaign. `chronicles.spec.ts` |
| [session-revisions-desktop.png](workflows/session-revisions-desktop.png) | Explicit session revision selection | 1920 × 1080 | Choose a different character and persona in Edit session. `chronicles.spec.ts` |
| [active-session-mobile.png](workflows/active-session-mobile.png) | Active chat in a managed session | 390 × 844 | Resume the managed session in the narrow layout. `chronicles.spec.ts` |
| [card-import-desktop.png](workflows/card-import-desktop.png) | V3 PNG import preview | 1920 × 1080 | Open the synthetic V3 PNG in Import card. `card-transfer.spec.ts` |
| [card-warning-desktop.png](workflows/card-warning-desktop.png) | Broken V3 payload with explicit V2 recovery | 1920 × 1080 | Select the mixed-payload PNG. `card-transfer.spec.ts` |
| [card-success-desktop.png](workflows/card-success-desktop.png) | Accepted card import | 1920 × 1080 | Confirm the preview and review the saved revision. `card-transfer.spec.ts` |
| [card-duplicate-desktop.png](workflows/card-duplicate-desktop.png) | Duplicate import decision | 1920 × 1080 | Select the card again and review both duplicate choices. `card-transfer.spec.ts` |
| [card-export-desktop.png](workflows/card-export-desktop.png) | V2 export with conversion warnings | 1920 × 1080 | Review a V3 card export as V2 PNG. `card-transfer.spec.ts` |
| [card-import-mobile.png](workflows/card-import-mobile.png) | Card import on mobile | 390 × 844 | Preview the V3 card at mobile width. `card-transfer.spec.ts` |

Build with `.\tavern.cmd run build` and run `.\tavern.cmd run browser` using the configured Chrome installation. Run `.\tavern.cmd run browser appearance.spec.ts` for the first group only. The evidence shows inspected viewport states. Some lists and settings scroll beyond the frame.
