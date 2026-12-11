# Obsidian Tavern · Phase 1.3 final corrections

## Confirmed findings

Continue already preserved the accepted reply as the original prefix and appended the provider's suffix before publication. The owner validation database showed the prefix once, followed by new text. The chat displayed the streaming suffix in a separate Mira bubble until publication, which made the operation look like a new reply. This was a rendering defect. The prompt and revision logic needed no change.

With reusable live access, Regenerate publishes a completed replacement and selects its swipe immediately. New alternative keeps the current swipe selected while the completed proposal awaits acceptance. Both preserve immutable siblings. The interface retains both actions and explains the different selection behavior. Demo retains its existing immediate selection for both actions. Previous and Next select saved revisions locally.

The owner confirmed that the controls were unavailable while live authorization was inactive. The controls returned after reactivation. The original cause remains unknown. Expiry, revocation, depleted allowances, profile or credential changes and a new process without a remembered grant can make access inactive. An active grant may also exclude individual operations.

## Changes implemented

- Continue renders each suffix delta inline after the existing reply. Cancel clears the preview and leaves the accepted reply intact. The browser test checks the exact concatenation during streaming and the original after cancellation and reload.
- Chat shows active or inactive access. Active grants show requests, estimated tokens, expiry and authorized operations. The status explains revoked, expired, depleted, invalidated and disabled access separately. Unapproved operations are listed and disabled. A budget that cannot cover the configured output reserve is identified before send. The host still checks each exact reservation.
- **Review live authorization** opens the saved profile's consent form. The owner must affirm the new authorization again. Models, credentials, profile checks and single-operation permits retain their existing protections.
- The latest 32 events in the local `live-diagnostics.json` file record reusable generation requests, refusals, reservations, observed dispatch, terminal status, elapsed time and reasoning presence. The provider dispatch count is read from the production transport at completion. It does not establish provider receipt. The file contains no request content, credential, header or reasoning text. It is excluded from version control and the review archive.

## Unresolved issues

The former owner session did not retain the grant state required to assign a cause. Inactive reasons are tracked within the running process. An ordinary restart with no remembered grant reports that access has not been enabled in the new session. A profile saved before these corrections may lack the new profile fingerprint, so a binding mismatch after manually editing files can appear as a credential change. Profile changes made in Tavern are classified explicitly.

Live compatibility was not rechecked in this correction pass. Test captures use the original fictional ferry conversation and a deterministic loopback mock. Diagnostics deliberately omit provider response text and actual billing.

## Exact test results

See [test results and reproduction](evidence/phase-1.3-corrections/TEST_RESULTS.md). TypeScript and package boundaries passed. The Vite build passed. **106 Vitest cases across 15 files passed**, preserving all 105 existing cases and adding one diagnostics regression. **All six Playwright cases passed**, including the expanded Continue and authorization checks. External provider requests made during verification **0**.

## Affected interface captures

| Capture | Viewport | Reproduction in `test/browser/phase13.spec.ts` |
| --- | --- | --- |
| [Continue streaming](evidence/phase-1.3-corrections/01-continue-streaming.png) | 390 × 844 | Pause the continuation after its first delta. The suffix is inline and Stop is visible. |
| [Alternative navigation](evidence/phase-1.3-corrections/02-alternative-navigation.png) | 1920 × 1080 | Accept a proposal, then select the previous and next saved swipes without increasing the mock request count. |
| [Authorization counters](evidence/phase-1.3-corrections/03-authorization-counters.png) | 390 × 844 | Return to the authorized conversation after reload. The remaining allowances, expiry and operations are visible. |
| [Authorization revoked](evidence/phase-1.3-corrections/04-authorization-revoked.png) | 390 × 844 | Revoke access and return to chat. The managed profile stays selected in supervised mode. |

Mobile captures use browser viewport emulation. Chronological capture order differs from the filenames.

## Remaining owner validation checklist

1. Use the existing practice workflow. Verify the profile, current eligibility, credential and explicit reusable authorization. Record the starting allowance and expiry.
2. Continue one accepted reply and watch the suffix arrive inline. Verify the original opening appears once. If testing cancellation separately, confirm the accepted reply stays unchanged after reload.
3. Compare Regenerate with New alternative. Check proposal review, preserved siblings and swipe navigation without a new reservation.
4. Verify impersonation, cancellation and resume only within the approved session scope. Record each outcome and any unavailable-control reason.
5. Revoke access and verify the displayed reason. Confirm reactivation requires fresh consent. Check restart behavior, then return to Offline demo.
