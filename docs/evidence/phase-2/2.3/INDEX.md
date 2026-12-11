# Phase 2.3 persona screenshots

Native Chromium captures from the running application with original synthetic personas and a locally generated raster avatar. No owner data or pairing fragments were captured.

| Capture | Viewport | Reproduction |
| --- | --- | --- |
| [01-persona-library-desktop.png](01-persona-library-desktop.png) | 1920 × 1080 | Open Personas with three active entries and no global default. |
| [02-global-default-desktop.png](02-global-default-desktop.png) | 1920 × 1080 | Select Lark Reed as the global default. The selected card displays the default badge. |
| [03-persona-editor-desktop.png](03-persona-editor-desktop.png) | 1920 × 1080 | Create a persona, fill prompt fields and local notes, and upload a synthetic avatar. |
| [04-persona-revision-history.png](04-persona-revision-history.png) | 1920 × 1080 | Save revision 2 and open the read-only revision 1 preview. |
| [05-persona-library-mobile.png](05-persona-library-mobile.png) | 390 × 844 | Return to the library after editing and set the narrow viewport. |
| [06-persona-editor-mobile.png](06-persona-editor-mobile.png) | 390 × 844 | Open the current persona's editor in the narrow viewport. |

The capture scenario is `test/browser/personas.spec.ts`. Build the web app, then run `.\tavern.cmd run browser personas.spec.ts` with installed Chrome or the configured Playwright browser. Raw captures are saved under `test-results/phase-2.3/`. Mobile uses viewport emulation. The editor and revision preview scroll, so a capture may show only part of the form.
