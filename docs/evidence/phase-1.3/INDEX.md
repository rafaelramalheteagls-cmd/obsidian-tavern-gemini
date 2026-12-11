# Phase 1.3 browser evidence

These native PNGs show Tavern served from its built web assets in an isolated Chrome context at device scale 1. River studio is a deterministic numeric-loopback fixture. Its free-use checkbox is part of the test. No BeaverNet account, model availability or performance is represented. Pairing fragments were removed before capture. The screenshots contain original synthetic content only.

## Repeat offline

Run the build and browser commands in [Test results](TEST_RESULTS.md). The scenario in `test/browser/phase13.spec.ts` writes to `test-results/phase-1.3/`. Compare before deliberately copying reviewed PNGs here. It starts with 01 and 17, captures 07 before 06, then proceeds through the later turns. The mock releases frames at assertion boundaries. Browser font rendering, the mock port, timers and scroll positions can vary. Smaller images are viewport tests in desktop Chrome. No physical handset or assistive technology audit was performed.

| Filename | Feature | Viewport | State | Reproduction within the scenario | Known limitation |
| --- | --- | --- | --- | --- | --- |
| [01-desktop-overview.png](01-desktop-overview.png) | Application overview | 1920 × 1080 | Demo, idle | Pair with a fresh story in demo. | Opening suggestions replace history until the first turn. |
| [02-api-connections.png](02-api-connections.png) | API Connections | 1920 × 1080 | Saved local mock, supervised | Select River studio in API Connections. | Ephemeral mock port varies. More fields below fold. |
| [03-generation-settings.png](03-generation-settings.png) | Generation settings | 1920 × 1080 | Options omitted | Scroll to Generation parameters. | Unchecked values are examples and are omitted. |
| [04-live-authorization.png](04-live-authorization.png) | Reusable consent | 1920 × 1080 | Inactive | Open Live authorization on the selected mock. | Synthetic keyless scope. No remote credential UI shown. |
| [05-chat-conversation.png](05-chat-conversation.png) | Conversation | 1920 × 1080 | Two accepted exchanges | Ask about the lantern, then the far bank in fog. | Latest turn in view. Scene scrolls above the feed. |
| [06-streaming-response.png](06-streaming-response.png) | Narrative stream | 1920 × 1080 | First text before finish | Release the first visible SSE delta and pause. | A still cannot show motion or timer accuracy. |
| [07-reasoning-indicator.png](07-reasoning-indicator.png) | Reasoning signal | 1920 × 1080 | Waiting for narrative | Release only the separate reasoning event before image 06. | Indicator only. No reasoning text shown. |
| [08-message-actions.png](08-message-actions.png) | Message actions | 1920 × 1080 | Latest response selected | Dismiss completion notice and hover Copy response. | Compact icons use titles and accessible names. |
| [09-swipe-alternatives.png](09-swipe-alternatives.png) | Swipe navigation | 1920 × 1080 | Second of two | Generate an alternative, accept it, go back and forward. | Only the selected sibling is visible. |
| [10-impersonate.png](10-impersonate.png) | Impersonation | 1920 × 1080 | Unsent draft | Choose Draft as Rowan with an empty composer. | Draft is temporary. No keyboard in headless Chrome. |
| [11-message-editing.png](11-message-editing.png) | Edit | 1920 × 1080 | Modal open | Clear the draft and choose Edit on the latest reply. | Unsaved edit. The branch appears only on save. |
| [12-partial-response.png](12-partial-response.png) | Partial recovery | 1920 × 1080 | Interrupted continuation | End a nonempty stream without a terminal frame. | The card repeats the original prefix to show the full candidate. |
| [13-prompt-inspector.png](13-prompt-inspector.png) | Prompt inspector | 1920 × 1080 | Local preview | Discard the partial and inspect the current branch. | Scrollable. Trace and digest extend below the viewport. |
| [14-error-handling.png](14-error-handling.png) | Provider failure | 1920 × 1080 | HTTP 503 simulated | Regenerate with a 503 mock response. | Error is sanitized. No raw upstream body. |
| [15-branch-management.png](15-branch-management.png) | Branch management | 1920 × 1080 | Fork selected | Choose Branch here on the selected answer. | Flat branch list. Related branches share a title. |
| [16-portuguese-interface.png](16-portuguese-interface.png) | Portuguese UI | 1920 × 1080 | Fork selected, pt-BR | Switch Language to Português (BR). | Stored title and conversation retain original language. |
| [17-mobile-overview.png](17-mobile-overview.png) | Mobile opening | 390 × 844 | Demo, idle | Narrow the initial demo before selecting a profile. | Conversation drawer closed. No virtual keyboard. |
| [18-mobile-chat.png](18-mobile-chat.png) | Mobile chat | 390 × 844 | Paired mock, English | Return to English and scroll the branch to the top. | Later turns are below the visible area. |
| [19-mobile-api-connections.png](19-mobile-api-connections.png) | Mobile connections | 390 × 844 | Active local authorization | Open conversations and choose API Connections. | Settings and authentication require scrolling. |
| [20-mobile-generation-settings.png](20-mobile-generation-settings.png) | Mobile parameters | 390 × 844 | Read saved settings | Scroll to Generation parameters. | Single column. Lower fields continue below the fold. |
| [21-mobile-message-actions.png](21-mobile-message-actions.png) | Mobile actions | 390 × 844 | Selected alternative | Return to the feed and focus the last Edit control. | Action row wraps to fit the viewport. |
| [22-mobile-streaming.png](22-mobile-streaming.png) | Mobile stream | 390 × 844 | Receiving narrative | Ask who rings the bell and pause before terminal evidence. | Headless browser. Keyboard and physical device timing untested. |
| [23-mobile-portuguese.png](23-mobile-portuguese.png) | Mobile Portuguese | 390 × 844 | Completed, pt-BR | Finish the stream, switch to Portuguese and close the drawer. | Conversation and saved title remain in English. |
