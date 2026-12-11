# Phase 1.2 · Interactive Live Chat

**2026-12-10 · Ready for owner review.** The paired Windows web application was launched with an isolated synthetic conversation. No remote inference, authenticated or public model discovery, account checks or connection probes were performed. Public documentation was reviewed. The BeaverNet validation remains unapproved and unsent.

## 1. Implementation summary

The existing chat composer and API Connections screen now support offline demo and supervised single-request operation in English and Brazilian Portuguese. The owner can review the compiled prompt, approve a single chat request, watch progress, stop generation and reload accepted turns. Remote model listing has its own confirmation. Persistent live mode has no activation path.

## 2. Architecture changes

[LiveReviews](../apps/server/src/live.ts) runs the usual begin command on an isolated repository snapshot. The draft includes the proposed user turn and the same world, lore, history and memory evaluation as a real send. It calls the existing planner with the selected context and output limits and checks an optional estimated input ceiling. Preview does not create a persistent turn. The chat and prompt engines contain no provider-specific selection logic.

The [paired HTTP service](../apps/server/src/http.ts) accepts a reviewed normal turn through the production gateway. The browser reads same-origin NDJSON events. Visible text is provisional until terminal validation. Provider reasoning becomes a presence signal only. The host checks the compiled revision again and uses the existing transactional begin, finish and accept operations. Publication requires an unchanged branch and epoch and a complete stop. Failed, stale, interrupted, length-limited and cancelled responses do not become accepted assistant turns. The submitted user turn persists. Recovery never automatically dispatches a request.

## 3. Interactive authorization design

| Mode | Authority and limits |
| --- | --- |
| Demo | Scripted gateway only. The original generate route refuses saved profiles. |
| Supervised | The paired owner reviews one operation. Confirmation is valid for the current review for at most 120 seconds. Each operation consumes its review before dispatch. |
| Persistent | Disabled. Future design would require a separate review of durable owner consent, revocation, destination scope, expiry, aggregate spend and request caps. No persistent grant is stored. |

The browser sees a review revision, command UUID and public configuration. Neither is a bearer grant. The server retains the staged command and binds it to the paired owner, selected UUID, profile configuration, encrypted record fingerprint when used, branch head and epoch, compiled digest, projected request body and expiry. A new review supersedes the previous one. Dismissal, profile updates, selection and renewal invalidate reviews. The host rechecks the draft and issues a one-operation permit only on explicit confirmation. The adapter compares the serialized body hash before unlocking. Receipt keys, exclusive review consumption and the one-use gateway block duplicate sends. Restart drops pending reviews.

Discovery requires a saved, selected profile with discovery enabled and a separate confirmation for one GET. No discovery is implied by chat approval. The trust boundary is the paired browser session. Protect the pairing link and Windows account. No secret or adapter permit crosses into the browser.

## 4. Provider compatibility findings

- **BeaverNet.** Its [developer quickstart](https://net.beaverai.org/docs/consumers/quickstart) documents the OpenAI-compatible base, chat completions, bearer access and limited anonymous use. Keyless requests omit the header and are capped at 512 output tokens. The proposed 1,024-token budget therefore requires a real BeaverNet key and a model that permits that budget. Queue and processing lines are SSE comments. The parser skips comments and requires terminal evidence. A provider error or unmarked EOF cannot count as success.
- **Owner-selected model.** BeaverNet's [public model catalog](https://net.beaverai.org/models) listed `blue/DeepSeek-V4.1-Flash`. Its operator restricts use to personal interaction, disallows automation and bulk processing, and warns of possible targeted abuse logging. Keep this test manual and synthetic. The listing is time-sensitive. Current service availability, the model's accepted output ceiling, account eligibility, actual price and behavior remain unverified.
- **NVIDIA NIM.** The [prior supervised evidence](PHASE_1_1_STREAMING_VALIDATION_REPORT.md) applies to that one request. The interactive flow supports the same HTTPS and bearer contract. No new compatibility claim is made.
- **Generic compatible.** Profiles select model, supported optional parameters, streaming or nonstreaming, response limits, authentication and timeout. Required, optional and keyless policies are distinct. The default streamed policy requires `[DONE]`. The alternative clean-EOF policy still requires a complete frame and terminal evidence. No automatic provider or model substitution occurs.

## 5. Security verification

Only the Windows host handles keys through DPAPI CurrentUser. Required credentials fail closed. Optional mode uses an existing record or sends no authorization. Keyless mode skips resolution and omits the header. No empty or fabricated bearer is sent. Synthetic loopback credentials are isolated to injected test hosts.

Tests exercised profile and credential binding, protected fields, stale reviews, expiry, replay, cancellation, premature EOF, credential echoes and reasoning isolation. Existing origin, CSRF, pairing, loopback binding, HTTPS, pinned public IPv4, redirect and TLS checks remain in place. Browser JavaScript marker inspection found only the UI phrase “Bearer key required” for the bearer search, with no host gateway, DPAPI implementation, SQLite import or synthetic key marker. The checks cover application behavior and exclude OS-wide auditing.

The two NVIDIA reservation files still contained the original reservation hash `c0d03c1239e01842d73cf046314bdc7de6e5d3280afc9776262f78be40a95bab`. No prior validation report was edited. No personal installation or other project was used. The pre-existing archive remains untracked. No push, Electron packaging or Phase 2 work occurred.

## 6. Exact test results

| Command or check | Final result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript no-emit and package boundary checks passed. |
| `.\tavern.cmd run build` | Vite 8.4.2, 115 modules, 180 ms. JavaScript 339.09 kB, gzip 103.96 kB. |
| `.\tavern.cmd test` | Vitest 5.1.2, 12 files, 86/86 passed in 6.37 s. |
| `.\tavern.cmd run browser` | Playwright, one worker, 5/5 passed in 20.9 s with installed Chrome. Only the color-setting warning. |
| `.\tavern.cmd start open` | Windows default URL handler opened the application and the server confirmed local browser pairing. |
| `git diff --check` | Passed. |

Browser reproduction used `$env:TAVERN_CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'`. The suites ran with authorized loopback access and their existing default-deny guards. Early browser work exposed package resolution from the root test folder and ambiguous duplicated status text. The fixture now uses local package paths and the accessible status region. An initial Explorer launch returned an ambiguous error. The default URL handler and a pairing confirmation replaced it. No original assertion was removed.

## 7. Regression test results

All 74 prior Vitest cases and three prior browser tests passed. Twelve new headless cases cover three auth policies, review invalidation and eight integrated scenarios. Simulated production HTTPS checked exact payload projection, pre-header and mid-stream cancellation, timeout, partial rejection, successful publication, redaction and separate discovery exhaustion. Two new browser cases verified the BeaverNet draft without dispatch and the actual paired loopback chat flow. The latter compared reviewed messages with the mock request, observed reasoning and visible deltas, reloaded the accepted reply and stopped a second turn before headers on mobile.

## 8. Desktop and mobile UI evidence

[Desktop prompt review](evidence/live-review.png) · [Reloaded desktop chat](evidence/live-chat.png) · [Portuguese mobile wait and Stop](evidence/live-mobile.png) · [BeaverNet preview without credentials](evidence/beaver-preview.png)

The first three captures use an explicitly synthetic loopback host. The fourth is an offline browser fixture with the proposed settings. No screenshot represents a BeaverNet response.

## 9. Windows launch instructions

The verified session was paired at `http://127.0.0.1:63430`. Use the same browser. The port changes on restart. Stop an existing instance before reopening its root. In PowerShell, from the installed checkout, use the following commands for the prepared conversation.

```powershell
Set-Location E:\Obsidian-Tavern
$env:TAVERN_DATA_ROOT = Join-Path $PWD '.data\beaver-preview'
.\tavern.cmd start open
```

Use Ctrl+C in the launching terminal to stop. If the default browser does not open, stop and run `.\tavern.cmd start` to use the private one-time link. For ordinary demo use a new shell without the preview root variable. See [Operations](OPERATIONS.md) for setup, recovery and credential handling.

Open API Connections to inspect the selected profile. In the English “Lantern crossing” conversation choose **Ask about the lantern**, then **Review prompt**. The shortcut fills the composer. Close the preview without sending. The staged root has no credential and the send confirmation is disabled. No developer tools are needed.

## 10. Known limitations

The live path covers normal chat turns. Alternative generation, continuation and impersonation remain demo-only. A single active review is shared across the paired owner's tabs. The user must review again after expiry or configuration changes. The visible timer describes client progress and does not prove provider receipt. Stop cannot retract an already transmitted prompt. Token counts are estimates. Cost and upstream retention cannot be guaranteed by the compatible protocol. Windows-only credentials, public IPv4 HTTPS and the existing strict destination policy still apply. No remote provider was tested through the web interface during implementation.

## 11. Commit history

| Commit | Validated step |
| --- | --- |
| `14462dd` | Authentication policies and header isolation |
| `34d6f3a` | Scoped review, body binding and transactional dispatch |
| `9c5dbeb` | Bilingual interactive chat, cancellation and UI evidence |
| `8e928b5` | Review revocation, isolated provider preview test and initial Windows launch |
| `45d1153` | Default browser handling and confirmation of successful pairing |

This report and the updated launch documentation follow in a documentation-only commit. Use `git log --oneline 9edd053..HEAD` for the complete sequence.

## 12. Exact proposed BeaverNet validation configuration

**Pending explicit approval.** The fresh ignored root `.data\beaver-preview` contains a new synthetic “Lantern crossing” conversation with zero submitted turns and a selected BeaverNet profile. No key, grant or live attempt was created. The complete preview below came from the real review path. It was independently reproduced through the browser.

| Setting | Proposal |
| --- | --- |
| Operation | One manual owner-approved POST to `https://net.beaverai.org/v1/chat/completions` |
| Model | `blue/DeepSeek-V4.1-Flash` |
| Authentication | Required bearer, provisioned locally only after approval. No reuse of NVIDIA credentials. |
| Request budget | One inference, zero retries, zero discovery or probes, 180-second overall timeout |
| Tokens | 114 estimated input, 512 input ceiling, 1,024 requested output, 128 safety margin, 4,096 local context budget |
| Streaming | Enabled. Require visible narrative, stop and `[DONE]`. Discard separate reasoning and filter literal think spans. No durable reasoning. |
| Optional parameters | Empty allowlist. No temperature, Top P, penalties, seed, tools or provider extensions sent. |
| Cost | USD 0.00 maximum. Stop before sending unless free eligibility and the model's limit are confirmed. |

Complete proposed body, shown with indentation for inspection.

```json
{
  "model": "blue/DeepSeek-V4.1-Flash",
  "stream": true,
  "max_tokens": 1024,
  "messages": [
    {
      "role": "system",
      "content": "Write as Mira. Mira: A ferrymaster who knows the hidden crossings. Rowan: A traveler mapping the river towns."
    },
    {
      "role": "system",
      "content": "Purse before this turn: 10 coins."
    },
    {
      "role": "system",
      "content": "A blue lantern marks the ferry crossing after dusk."
    },
    {
      "role": "system",
      "content": "Keep the scene grounded in the river valley."
    },
    {
      "role": "user",
      "content": "What does the blue lantern mean?"
    }
  ]
}
```

Both SHA-256 digests use compact UTF-8 `JSON.stringify` in the displayed property order, with no trailing newline.

- Messages array, also shown in the inspector — `19be0dc36ec5bc9aa7694a5334ee36ae7b71e0cc1e3833ce6b0f491e782d04ab`
- Full projected body — `3cdfaefe4cb0e5ec15663ba8e66e9df5ecc96d7a0a02c1702f99d6203c94563d`

Approval must cover this exact content, destination, model, authentication, potential logging and zero-cost budget. A new review is required after provisioning. Compare the messages hash before a manual owner click. Do not authorize a changed payload, silently reduce the output budget or retry a failure. No live test was executed.
