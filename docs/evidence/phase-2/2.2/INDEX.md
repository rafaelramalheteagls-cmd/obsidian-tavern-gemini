# Phase 2.2 character library evidence

Native Chromium captures from the running application. All characters, uploaded raster art, metadata and notes are original synthetic fixtures. There are no credentials, pairing fragments or personal records in the captures.

| Capture | State | Viewport | Reproduction |
| --- | --- | --- | --- |
| [01-library-grid.png](01-library-grid.png) | Desktop grid | 1920 × 1080 | Open Characters with four synthetic cards and local cover images. |
| [02-library-list.png](02-library-list.png) | Desktop list | 1920 × 1080 | Choose List and sort by Name. |
| [03-collections-and-filters.png](03-collections-and-filters.png) | Collection and tag filters | 1920 × 1080 | Choose After dark and the Night tag. |
| [04-editor-identity.png](04-editor-identity.png) | Identity | 1920 × 1080 | Open Iona Vale from Favorites. |
| [05-editor-definition.png](05-editor-definition.png) | Definition and estimates | 1920 × 1080 | Upload a local avatar, edit the description and dismiss a navigation warning. |
| [06-editor-greetings.png](06-editor-greetings.png) | Greetings | 1920 × 1080 | Enter a second alternate greeting. |
| [07-editor-advanced.png](07-editor-advanced.png) | Advanced | 1920 × 1080 | Review the system prompt and post-history instructions. |
| [08-editor-lorebook.png](08-editor-lorebook.png) | Lorebook JSON | 1920 × 1080 | Open the preserved embedded lorebook. |
| [09-editor-metadata.png](09-editor-metadata.png) | Local metadata | 1920 × 1080 | Review collections, extension JSON and synthetic notes. |
| [10-revision-history.png](10-revision-history.png) | Immutable revision history | 1920 × 1080 | Save revision 2 and open the read-only revision 1 preview. |
| [11-library-mobile.png](11-library-mobile.png) | Mobile library | 390 × 844 | Start a chronicle and filter the library by Recently played. |
| [12-editor-mobile.png](12-editor-mobile.png) | Mobile editor | 390 × 844 | Open that character and select Definition. |

Build the app and run `.\tavern.cmd run browser characters.spec.ts` with the configured Chrome or Playwright browser. The scenario runs on numeric loopback and saves its captures in `test-results/phase-2.2/`. Mobile viewport emulation is used. Long editor sections and revision previews scroll, so a single frame may show only the top of a form.
