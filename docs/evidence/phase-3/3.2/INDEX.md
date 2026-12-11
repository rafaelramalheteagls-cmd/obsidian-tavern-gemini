# Phase 3.2 visual evidence

Actual headless Chrome screenshots from the running Tavern app. The test uses a temporary paired loopback instance, a synthetic Copper Harbor campaign and the supplied local Obsidian reference file. It captures no pairing links, credentials or private narrative. The reference JSON itself is excluded from the package. Imported labels are shown as provided. Mobile evidence uses viewport emulation.

| Capture | State | Viewport | Reproduction |
| --- | --- | --- | --- |
| [01-preset-library.png](01-preset-library.png) | Preset Library after explicit import | 1920 × 1080 | Confirm the supplied file review, then return to the top of the Library. |
| [02-obsidian-import-preview.png](02-obsidian-import-preview.png) | Actual Obsidian import preview | 1920 × 1080 | Select the supplied v0.9.9.7 JSON and expand Generation settings before confirming. |
| [03-quick-configuration.png](03-quick-configuration.png) | Synchronized Quick Configuration draft | 1920 × 1080 | Enable both verified Concise and Balanced choices in scope 100000. |
| [04-module-categories.png](04-module-categories.png) | Collapsible module categories and order filters | 1920 × 1080 | Open Module Manager, verify the alternate scope and move the Concise row earlier with the keyboard. |
| [05-module-editor.png](05-module-editor.png) | Custom module editor with inert markup | 1920 × 1080 | Create Harbor guidance, choose Foundation and enter the synthetic text. |
| [06-advanced-module-properties.png](06-advanced-module-properties.png) | Advanced module properties | 1920 × 1080 | Duplicate the custom module and choose depth 2, strict override policy and a required dependency. |
| [07-revision-history.png](07-revision-history.png) | Historical revision and restore action | 1920 × 1080 | Save revision 2 and inspect revision 1. |
| [08-activation-preview.png](08-activation-preview.png) | Effective activation order | 1920 × 1080 | Run the Native preview on the unsaved draft and open Effective order. |
| [09-conflict-diagnostics.png](09-conflict-diagnostics.png) | Shortest-length suppression | 1920 × 1080 | With both length choices enabled, run the Native preview and open Conflict diagnostics. |
| [10-session-preset-binding.png](10-session-preset-binding.png) | Explicit session binding | 1920 × 1080 | Bind the selected saved preset revision to the synthetic Lantern watch session. |
| [11-mobile-engine.png](11-mobile-engine.png) | Mobile Engine workspace in Brazilian Portuguese | 390 × 844 | Switch language and narrow the viewport to mobile width. |
| [12-portuguese-engine.png](12-portuguese-engine.png) | Desktop workspace in Brazilian Portuguese | 1920 × 1080 | Select Português (BR) while inspecting the imported preset. |

From the repository root, build with `.\tavern.cmd run build` and configure the installed Chrome as shown in [test results](TEST_RESULTS.md). Set `TAVERN_ENGINE_REFERENCE` to the supplied JSON and run `.\tavern.cmd run browser engine.spec.ts`. Playwright writes the original PNGs to `test-results/phase-3.2/`. Without the reference environment variable, the case uses a repository-owned synthetic fixture with the same exercised identifiers.
