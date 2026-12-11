# Obsidian Tavern · Phase 1.3 Live Chat Usability

10 December 2026 · Windows x64 · **Ready for owner review and manual validation**

## 1. Implementation summary

Ordinary chat now supports a reusable, limited authorization selected by the owner. Demo remains the initial mode. A saved remote profile stays supervised until explicitly enabled. The paired browser can send directly under an active authorization without approving a hash for each message.

**No real inference, discovery or connectivity probes ran in this phase.** No owner grant was activated. The local practice story is prepared in demo with a separate, unselected BeaverNet profile and no credential. No new cost was incurred through provider requests. The earlier owner-operated BeaverNet success applies only to Phase 1.2.

## 2. Architecture changes

The paired HTTP service coordinates profile selection, OwnerAccess, LiveReviews, Narrative and the existing gateway. A direct command is first simulated on a detached snapshot. The host compiles the resulting context, checks guard and payload consistency, reserves the operation and begins the actual revision. An internal single-use permit constrains the production adapter to the exact destination, model, operation, body digest and deadline. The browser receives displayable scope metadata and a version for stale-tab detection. That version alone confers no authority.

API Connections saves context, optional input ceiling, response limit, timeout, streaming, terminal policy, manual model and authentication. Temperature, Top P, Top K, presence and frequency penalties, reasoning effort, Min P and repetition penalty are included only when explicitly supported and populated. Custom fields use bounded numeric validation. Discovery still requires a separate deliberate approval. The prompt planner uses saved limits and reserves a 128-token margin. No provider-specific branch was added to the Chat Engine. See the [decision log](DECISIONS.md).

## 3. Persistent authorization design

| Decision | Behavior |
| --- | --- |
| Mode | Demo uses scripted replies. Supervised mode reviews one normal request. Reusable mode skips that step only for approved operations. A supervised send cannot bypass an active budget. |
| Scope | Exact saved profile and selection, authentication, credential presence and encrypted-file fingerprint, session owner, consent version and chosen operations. |
| Limits | 1–1,000 requests, 1–100,000,000 estimated tokens with the initial allowance greater than the response limit, and 1–43,200 minutes. Defaults are 12 requests, at least 24,576 tokens and 60 minutes. |
| Accounting | Debit one request and estimated input plus maximum output before dispatch. No refund after a failed send or cancellation. Insufficient budget blocks the operation. Expiry or depletion disables direct sends. |
| Billing | The free path requires the owner's explicit confirmation of free access without paid fallback. A distinct potentially paid path requires affirmative charge consent. No provider-reported price was verified. Local estimates cannot guarantee a monetary ceiling. |
| Restart | Session-only by default. Opt-in saves remaining limits and original expiry under Windows DPAPI CurrentUser. Pairing and binding checks precede restoration. Startup never sends a request. |
| Invalidation | Explicit revocation, profile saves or selection changes, mismatching settings, credentials or model, expiry and replaced consent prevent further use. Revocation also aborts the owner's active work. |

## 4. Supported narrative operations

| Action | Publication and recovery |
| --- | --- |
| Send | The user turn is retained. A complete validated stop can publish a visible assistant answer on the unchanged branch. |
| Continue and regenerate | Continue extends the locked prefix against the pre-answer state. Regenerate plans from that state without the old answer. Tests check the resulting balance and prompt. |
| Alternative and swipe | A completed proposal remains private until accepted. Discard leaves the selection alone. Arrows choose an existing sibling locally and restore its snapshot and ancestry. |
| Impersonate | A temporary editable composer draft. No automatic user turn, assistant turn or state effect. |
| Edit and branch | Immutable paths preserve the source. Subsequent plans use the new ancestry and eligible evidence. Rollback preserves recovery history. |
| Stop, stale result and failure | Cancellation and stale results cannot publish a new assistant revision. No recovery path resubmits a request. Ordinary provider errors are sanitized. |
| Partial and resume | Eligible nonempty length-limited, interrupted or timed-out text can remain private in reusable mode. Accept explicitly validates the candidate. Resume requires a matching profile, permission and a fresh budget reservation. A resumed result still needs a decision. |

The bilingual web client includes copy, edit, branch, swipe position, elapsed time, Stop and generation actions. It distinguishes connection, waiting, reasoning presence, visible streaming, completion, cancellation, interruption, rate limit, timeout and provider failure. A local lock and server-side active operation check supplement idempotent command receipts.

## 5. Security analysis

Production transport retains HTTPS identity verification, public IPv4 validation, pinning, redirect refusal, cancellation and a single overall timeout. Access is numeric loopback with host and origin checks, one-use pairing, an HttpOnly SameSite session and CSRF-protected mutations. Windows provisioning stays outside the browser. Status exposes presence and public binding metadata only. Credential replacement is checked before new operations. Prior validation roots cannot acquire reusable authorization.

Separate reasoning fields normally produce a signal only. Optional transient text is limited to recognized string fields, capped at 4,096 characters per choice, checked for credential echoes and cleared at the end. Structured details are never replayed. Configured inline filters discard matching spans. No hidden reasoning is inferred. Recognized reasoning stays outside revisions, tracker effects, lore, memory and subsequent prompts. No durable reasoning store was added.

## 6. Exact test results

| Final offline check | Result |
| --- | --- |
| TypeScript and dependency boundaries | Passed |
| Production web build | Passed, 116 modules |
| Vitest | 105/105 across 15 files, 4.48 s |
| Playwright | 6/6 in one worker, 18.1 s |
| Native evidence | 23/23 indexed and byte-matched to Playwright output |

See [automated test results and reproduction](evidence/phase-1.3/TEST_RESULTS.md). The production path used mocked HTTPS and DNS. Browser generation used a deterministic local server. Guards denied external network use in test workers.

## 7. Regression results

All 87 earlier Vitest cases and five Playwright cases remain unchanged. Eighteen new Vitest cases cover authorization changes, invalid destinations, session isolation, restart, budgets, duplicate and concurrent operations, stale output, candidate handling, reasoning isolation and practice setup. One new browser scenario checks exactly seven mock requests, including interruption and a simulated 503. Local swipes and inspection add none.

The two NVIDIA reservations and the prior BeaverNet reservation still contain their consumed markers. Prior reports were unchanged from `bb31e73`. The ordinary launch path does not depend on those directories. Work was confined to Tavern and temporary test roots. No changes were made to Obsidian Preset or either Laboratory project. No remote push, Phase 2, character manager, advanced memory or native preset integration.

## 8. Performance benchmark results

Run `.\tavern.cmd run benchmark`. [Raw samples and byte counts](evidence/phase-1.3/benchmark.json) were collected with Node 24.24.0 on Windows x64. Each size uses deterministic alternating synthetic turns and a temporary SQLite file. The table gives medians of three samples in milliseconds. File size and resident process memory are in MiB.

| Messages | Load | Plan | Publish | Select | SQLite | RSS |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 0.53 | 0.59 | 4.19 | 3.76 | 0.16 | 82.05 |
| 1,000 | 5.12 | 1.81 | 17.73 | 17.35 | 0.91 | 116.58 |
| 5,000 | 29.39 | 10.23 | 105.15 | 93.73 | 4.34 | 311.82 |
| 10,000 | 57.86 | 17.15 | 218.16 | 204.34 | 8.60 | 418.66 |

Load measures the application view. Plan starts with prepared context and uses 4,096 context and 512 output tokens. Publish accepts a prepared alternative. Select restores the prior sibling. Database seeding, context construction, network and browser rendering are outside these timings. RSS is the whole process sampled after each size and includes runtime allocations. Three local samples do not measure tail latency.

At 10,000 messages, both publication and selection exceeded 200 ms. The built-in additive estimator now subtracts trimmed message costs while other estimators recount. No SQLite redesign was made. Profile repeated snapshot reads and full writes first. Evaluate incremental persistence, indexed ancestry reads and a virtualized feed against the same fixtures before adopting changes.

## 9. Desktop and mobile UI evidence

[Full index with state, viewport, reproduction and limitations](evidence/phase-1.3/INDEX.md). All captures show the actual application with synthetic content. The local mock never uses the community provider.

**Desktop · 1920 × 1080**

[1. Application overview](evidence/phase-1.3/01-desktop-overview.png) · [2. API Connections](evidence/phase-1.3/02-api-connections.png) · [3. Generation settings](evidence/phase-1.3/03-generation-settings.png) · [4. Reusable consent](evidence/phase-1.3/04-live-authorization.png)

[5. Conversation](evidence/phase-1.3/05-chat-conversation.png) · [6. Narrative stream](evidence/phase-1.3/06-streaming-response.png) · [7. Reasoning signal](evidence/phase-1.3/07-reasoning-indicator.png) · [8. Message actions](evidence/phase-1.3/08-message-actions.png)

[9. Swipe navigation](evidence/phase-1.3/09-swipe-alternatives.png) · [10. Impersonation](evidence/phase-1.3/10-impersonate.png) · [11. Edit](evidence/phase-1.3/11-message-editing.png) · [12. Partial recovery](evidence/phase-1.3/12-partial-response.png)

[13. Prompt inspector](evidence/phase-1.3/13-prompt-inspector.png) · [14. Provider failure](evidence/phase-1.3/14-error-handling.png) · [15. Branch management](evidence/phase-1.3/15-branch-management.png) · [16. Portuguese UI](evidence/phase-1.3/16-portuguese-interface.png)

**Mobile · 390 × 844**

[17. Mobile opening](evidence/phase-1.3/17-mobile-overview.png) · [18. Mobile chat](evidence/phase-1.3/18-mobile-chat.png) · [19. Mobile connections](evidence/phase-1.3/19-mobile-api-connections.png) · [20. Mobile parameters](evidence/phase-1.3/20-mobile-generation-settings.png)

[21. Mobile actions](evidence/phase-1.3/21-mobile-message-actions.png) · [22. Mobile stream](evidence/phase-1.3/22-mobile-streaming.png) · [23. Mobile Portuguese](evidence/phase-1.3/23-mobile-portuguese.png)

## 10. Normal Windows startup instructions

In a private Windows x64 checkout with npm, run `.\tavern.cmd bootstrap` and `.\tavern.cmd install --frozen-lockfile` once. Double-click **Start Tavern.cmd** for ordinary use. It builds and invokes `.\tavern.cmd start open` with the normal `.data` directory. The browser opens automatically. Stop with Ctrl+C in the launch window. [Operations](OPERATIONS.md) covers pairing, profiles, masked credential setup, revocation, backup, restore and targeted practice reset.

## 11. Manual live validation checklist

Use the [12-step owner checklist](PHASE_1_3_MANUAL_CHECKLIST.md) after review. Run `.\tavern.cmd start practice` to open **Lantern crossing · Practice**. The isolated fixture has no prior turns and no copied credential. Verify eligibility and configure the profile, explicitly activate, send, continue, regenerate, compare alternatives, swipe locally, draft, cancel, check restart, revoke and select demo. Only the owner may perform that walkthrough. No real requests are authorized by this report.

## 12. Known limitations

- The reference model and free-use terms were not checked live. Authentication, output limits, availability and price must be reconfirmed before use. The practice profile starts with required bearer, manual model, discovery off, 4,096 context, 1,024 output, 180 seconds and no optional sampling parameters. Unlike the spent single-request validation, practice has no separate input ceiling unless configured.
- The Windows launcher was reviewed and its underlying build and server entry point were tested. An interactive double-click and default-browser handoff were not exercised on the owner's desktop. Mobile evidence uses Chrome viewport emulation. Physical keyboards, screen readers and touch devices need owner feedback.
- Session-only candidates cannot be adopted by a new pairing. Unsent composer edits are temporary. Long settings pages and the inspector scroll. Compact message icons rely on labels and tooltips. Existing story titles and messages are preserved when switching languages.
- Provider-specific inline formats outside the configured filter can appear as visible text. The application does not guarantee detection of arbitrary unlabelled reasoning. Transient display is optional and may be observable by local browser tooling.

## 13. Unresolved risks

Local DPAPI assumes a trusted Windows account. Privileged file rollback, a compromised browser or host, and downstream retention remain outside the authorization guarantee. A stale tab may display outdated limits until refresh, but a replaced authorization version cannot dispatch. Revocation cannot recall transmitted data. Billing may differ from token estimates. Large synchronous SQLite operations can delay UI updates. Recheck actual provider behavior only in a separately approved manual session.

## 14. Commit history

| Local commit | Validated change |
| --- | --- |
| `bb31e73` | Accepted Phase 1.2 baseline |
| `f0a6b06` | Permanent UI evidence workflow, estimator and performance baseline |
| `5473c8c` | Owner authorization, billing boundaries, limits and optional DPAPI restart |
| `c997631` | Direct generation, private proposals, partial recovery and reasoning isolation |
| `dfa11ef` | Bilingual controls, stale-tab protection and capture workflow |
| `454fe5c` | Windows launcher and disposable practice setup |
| `a6f9567` | Browser evidence, automated results and manual checklist |

The report itself follows these implementation and evidence commits. The local review ZIP is intentionally untracked.
