# Phase 3 · Live Access usability hotfix

The ordinary workflow is **API Connections → save the profile, key and model → Connect → chat**. Previously the owner selected the profile and opened Live Access to configure request count, cumulative tokens, duration and operation permissions before sending. Those restrictions now live in **Advanced Connection Controls** and start disabled on new connections.

## Connection behavior

**Connect** displays the exact saved provider, model and destination and asks for consent to the billing policy. It enables ordinary user-initiated chat operations. The default acknowledges unknown or possible charges. An owner can explicitly choose confirmed free access under Advanced. Tavern does not verify that declaration, cap remote charges or select a paid fallback.

**Connected** indicates local permission. **Test connection** remains an explicit and separate operation. Disconnect, profile changes, credential changes, expiration or exhausted optional limits can require reconnecting. The chat header opens the relevant API Connections state. A provider error has a separate indicator and does not silently enable another provider or retry. In ordinary disconnected chat the send control is disabled. Per-message review remains an explicit Advanced diagnostic option. Isolated validation profiles keep their earlier review restrictions.

The **Generation** checkbox for provider-exposed reasoning is separate from authorization. Its value is a boolean. The renderer discards the transient reasoning text when the request ends. Provider reasoning remains isolated from the narrative.

## Authorization and migration

- The access record uses explicit null values for unlimited request count, cumulative estimated tokens and expiry. The default also permits Normal, Continue, Regenerate, generated Alternative, Impersonate and partial Resume when each operation is applicable. Only explicitly enabled cumulative restrictions are decremented.
- The existing planner still verifies the active session configuration, prompt budget, context capacity, per-request output, branch guards and provider capabilities. Each deliberate send acquires one bounded, exact dispatch approval through the existing Gateway. The optional authorization expiry is separate from that short-lived approval and the provider timeout.
- **Restore connection after restart** keeps the exact consent and authorization in the existing Windows DPAPI record. A fresh pairing revalidates the profile hash and bound ciphertext before restoring it. Disconnect removes the remembered authorization. A subsequent connection requires fresh local consent. Nothing from restoration initiates inference, discovery or a connection test.
- Compatible v4 records restore their exact remaining allowance, expiry, operations, billing policy and previous transient reasoning setting. The new setting takes precedence once selected. Additional legacy files and validation reservations retain their existing handling. There is no data or SQLite migration.

## Security verification

The prior DPAPI, destination, exact Host and Origin, session, CSRF, TLS, DNS and redirect checks remain in use. The browser uses only its paired application origin. Authorization is bound to the saved profile and encrypted credential record, and changing either invalidates that authorization. Revocation clears pending approvals, and existing cancellation, duplicate prevention, runtime budget and narrative publication rules still apply.

The real application exercised all six chat operations against a loopback mock with persistence across restart. The mock observed seven deliberate chat requests, including one interrupted continuation and a deliberate resume. Connect, restoration, profile editing, swipes, Disconnect and reconnect generated zero automatic requests. Simulated HTTPS verification checks per-request context refusal with unlimited access and that opted-in exposed reasoning never enters the repository.

## Exact offline results

| Check | Result |
| --- | --- |
| TypeScript and package boundaries | Both passed |
| Production build | 144 modules in 273 ms, 494.20 kB main JavaScript, no chunk warning |
| Vitest | 221 passed across 31 files in 13.56 seconds |
| Playwright | 21 passed in 1.4 minutes, one worker and zero configured retries |
| Visual evidence | Eight actual captures at 1920 × 1080 and 390 × 844 |
| External traffic | Zero external inference, model discovery or connection tests |

All 218 prior Vitest and 20 prior Playwright cases remain. The final runs had zero failures or skips.

## Known limitations

Local connection state does not establish remote availability, authentication acceptance, output behavior or price. Optional local counters estimate token usage and do not measure spend. Windows CurrentUser DPAPI and a valid local pairing are required for restart restoration. The diagnostic review toggle applies to the current application session and selected profile. Changes to a remembered binding require the owner to reconnect.

[Exact test results](evidence/live-access-usability/TEST_RESULTS.md) · [Actual desktop and mobile evidence](evidence/live-access-usability/INDEX.md)
