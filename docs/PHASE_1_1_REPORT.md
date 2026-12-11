# Phase 1.1 · Real Provider Foundation

2026-12-10 · Windows x64 · Offline verification complete. Live authorization pending.

## 1. Implementation summary

The paired local application can manage provider profiles, renew a valid session and run the scripted demo. A host-only compatible adapter, Windows credential flow, configurable response normalization and replaceable token counter are available for supervised integration. No real credentials, provider probes, discovery or inference were used. No deployment, push or SQLite redesign occurred.

## 2. Review findings and resolutions

All seven findings were confirmed against `cace46a` before implementation. The [decision log](DECISIONS.md) identifies the source locations and qualifications.

| Original observation | Resolution |
| --- | --- |
| SQLite loads and validates complete state per write | Retain changed-record writes and require a 1k/10k/100k revision benchmark before the full Memory Engine. |
| Fixed gateway capabilities | Keep stable demo and mock contracts. Derive production capabilities from a validated snapshot. |
| Planner reserves 512 output tokens | Keep the demo fallback. Production supplies the configured response and context limits. |
| UTF-8 token estimate | Inject a counter. Keep estimates separate from provider reports. |
| SSE requires DONE | Keep the default. Add an explicit clean-EOF policy with terminal evidence. |
| Only separate reasoning fields | Add selectable field detection and exact inline delimiters per choice. |
| No explicit renewal | Rotate a valid session cookie and CSRF token, preserving owner identity. Expired sessions still require pairing. |

## 3. Architecture changes

`contracts` defines the profile. The host validates and atomically replaces local JSON. `production(root, permit)` checks the selected profile and rechecks its snapshot before credential resolution. No browser or startup path issues a grant. The production and synthetic loopback gateways share bounded normalization while retaining separate transports. The fake remains the application default.

The default SSE policy requires a marker and ended choices. The opt-in `finish-eof` fixture allows a clean close after complete frames with recognized finish reasons for every choice. Incomplete frames, unknown reasons under this policy and unfinished choices fail. Only successful stop results can be published automatically. Length-limited output remains private. Split literal tag pairs are filtered only when configured. Separate reasoning and opaque signatures yield presence metadata at most. No reasoning body or opaque replay state is persisted.

The planner uses the injected input counter, 128-token margin and requested output reservation. The host tracks estimated input and output, reported input and output, and reported reasoning separately. Missing reports remain null. The deterministic fallback counts UTF-8 bytes in groups of three plus message framing. Estimates cannot establish billing.

## 4. Provider profile schema

See [contracts](../packages/contracts/src/index.ts) and [host validation](../apps/server/src/profiles.ts). Up to 32 profiles share one selected ID or `demo`.

| Fields | Validation or default |
| --- | --- |
| `id`, `name`, `base`, `model` | UUID, 1–70 display characters, canonical base up to 256 characters and manual model ID up to 128 characters |
| `credentialRef`, `provisioned` | Host-derived SHA-256 binding and file-presence flag. Excluded from writable profile input. |
| `discovery`, `streaming`, `timeoutMs` | Off, on, 30,000 ms by default. Timeout range 1,000–120,000 ms. |
| `contextLimit`, `maxOutput` | Defaults 4,096 and 512. Ranges 512–2,000,000 and 1–131,072. Must leave space after the response and margin. |
| `temperature`, `top_p`, `top_k` | 0–2, 0–1 and optional integer 1–1,000. Defaults 0.7, 1 and absent. |
| `frequency_penalty`, `presence_penalty`, `reasoning_effort` | Penalties −2 to 2, default zero. Optional low, medium or high effort. |
| `supported`, `custom` | Empty defaults. Only checked, defined values are projected. Custom values restricted to `min_p` 0–1 and `repetition_penalty` 0.1–3. |
| `terminal`, `inline`, `fields` | Default `done`, `none` and detection of `reasoning` and `reasoning_content`. Optional `finish-eof`, `think` or `reasoning` tags and additional `reasoning_details` or `thinking` fields. |

## 5. Security model

The service binds numeric 127.0.0.1 on a dynamic port. Same-origin checks, strict host validation, pairing, HttpOnly SameSite cookie, CSRF and a self-only connection policy protect local access. Generation rejects credential and destination fields. Selecting any saved profile blocks generation before mutation. Only demo discovery is reachable from the UI. Diagnostics use short codes.

Production requires a matching unexpired host permit for profile, base, model and operation. An adapter consumes its permit before unlocking. Discovery also requires a configured opt-in. Remote destinations require canonical HTTPS, implicit port 443 and a restricted path. Reject userinfo, query, fragment, encoded traversal, IP literals and local suffixes. Check all returned IPv4 addresses, refuse mixed or nonpublic answers, pin a vetted address and retain the approved TLS server name and Host. Redirects are refused. Numeric HTTP development profiles are isolated from this path. The loopback adapter requires an exact approved port, `/v1` and synthetic credentials.

## 6. Credential storage decisions

[DPAPI CurrentUser](DECISIONS.md) allows per-root encrypted records without another dependency. The Windows console confirms the UUID and base before set, replacement or deletion. It reads a masked secret and binds encryption to the serialized UUID and base. A bound destination cannot be changed until deletion. The browser can refresh presence only. There is no secret readback route. [Operations](OPERATIONS.md) describes commands and backup boundaries. Synthetic tests exercised the real Windows encryption and decryption APIs.

## 7. Test commands and exact results

Final run on implementation `923280a` with documentation and ignore rules through `79bfad4`. Existing dependencies were used.

| PowerShell command | Observed result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript no-emit and package boundary checks passed. |
| `.\tavern.cmd run build` | Vite 8.4.2 passed, 115 modules in 189 ms. JavaScript 332.53 kB, 101.88 kB gzip. |
| `.\tavern.cmd test` | Vitest 5.1.2 passed 57/57 across 9 files in 2.09 s. Zero failed or skipped. |
| `$env:TAVERN_CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'` then `.\tavern.cmd run browser` | Playwright passed 3/3 with one worker in 8.6 s. Zero failed or skipped. Only a color environment warning. |
| `git diff cace46a --check` | No whitespace errors. |

The browser JavaScript scan found no bearer prefix, production gateway name, ProtectedData, node:sqlite or synthetic key prefix. Both JSON examples parsed and the 29-byte prompt hash matched. The two saved screenshots matched the final run byte for byte by SHA-256.

During development, the restricted runner denied local sockets. Approved runs retained the application network guards. An initial provisioning fixture needed explicit temporary-root propagation and a .NET SecureString mock. Windows PowerShell required an explicit null string for File.Replace's backup argument. The lifecycle passed after these fixes. No regression assertion was relaxed.

## 8. Regression test results

All 47 Phase 1 headless and two browser cases remain in the passing suites. Ten additional headless cases and one browser case cover the foundation. Existing cases also carry extra assertions. Narrative edit, branching, alternative selection, rollback, stale guards, cancellation, restart, backup and recovery still pass.

Synthetic fixtures cover fragmented UTF-8, split and combined SSE frames, usage-only events, terminal reasons, missing markers, truncated frames, empty and reasoning-only content, length limits, invalid JSON, rate and quota errors, cancellation, split credential echoes and response bounds. Exact input fit passes and a one-token overflow fails. A denied profile still compiles with its 2,100 context and 173 response limits. Split hidden text leaves no tracker effect or stored canary. HTTP tests reject overrides and invalidate old session credentials. Simulated DNS and HTTPS verified pinning, blocked private answers, redirect refusal and no retries.

Default-deny worker guards and isolated temporary roots remained in place. The browser test observed zero requests outside the local origin. No actual provider was contacted. Changes were confined to this checkout and disposable test roots. No personal Obsidian Preset, Laboratory, Laboratory Desktop or SillyTavern installation was used or modified. This is a record of actions and repository scope, without a forensic comparison of unrelated directories.

## 9. UI evidence

[English desktop, 1280 × 720](evidence/connections.png) and [Brazilian Portuguese mobile, 390 × 844](evidence/connections-pt.png) show synthetic profiles and locked live controls. Playwright verified validation errors, creation, edits, persistence, selection, renewal, fake model listing, disabled remote actions and no horizontal mobile overflow. No screenshot demonstrates vendor compatibility.

## 10. Known limitations

Windows-only provisioning. IPv4 HTTPS only for production. No proxy, live runner, remote UI activation, arbitrary parameter bag, model-specific tokenizer, durable reasoning or opaque replay. Real local servers require a separate reviewed path. SQLite backups exclude profiles and credentials. File presence does not verify a working key.

## 11. Unresolved risks

A process running as the same Windows user could access DPAPI and host memory. JavaScript strings cannot be reliably zeroed. Literal echo filtering cannot guarantee detection of encoded or transformed secrets. Unrecognized inline formats may be ordinary visible text. Confirm the model's output contract before use. DNS, TLS, upstream routing, token accounting, cost and retention require independent real-world verification. A trusted caller could construct another adapter with a new or copied permit. An eventual runner must enforce one total attempt and the approved input and cost limits independently. Complete-state SQLite performance remains unmeasured.

## 12. Commit history

| Commit | Validated step |
| --- | --- |
| `484be7c` | Review the seven findings and establish scope. |
| `e2c9f79` | Validate profiles and bind DPAPI records. 50 tests passed. |
| `c6a17a1` | Gate production transport, normalize streams and propagate budgets. 55 tests passed. |
| `caf58fa` | Deliver Connections, HTTP controls, renewal and UI evidence. 55 headless and 3 browser tests passed. |
| `923280a` | Compose the saved-profile gateway and exercise mock HTTPS. 57 headless tests passed. |
| `79bfad4` | Record operations, storage decisions and the verified validation plan. |

This report is the final documentation-only commit. Use `git log --oneline cace46a..HEAD` for its own identifier and the complete sequence. No push occurred.

## 13. Live validation readiness

Ready for owner review of the [validation plan](PHASE_1_1_VALIDATION_PLAN.md). Current authorization covers zero live requests and USD 0.00. Availability, prices and provider behavior are unverified. The generic and local candidates are blocked pending concrete prerequisites. A real attempt still requires approval, a verified bound and a reviewed single-use host runner.

## 14. Exact proposed live validation procedure

The [fixed input, request body, hash, candidate table, stop rules and evidence template](PHASE_1_1_VALIDATION_PLAN.md) define the procedure. Proposed first candidate, subject to approval, is one POST to `https://integrate.api.nvidia.com/v1/chat/completions` for `meta/llama-3.1-8b-instruct`. Verify the model, routing and hard cost ceiling before provisioning. Send only `Reply with exactly TAVERN_OK.` with at most 64 input and 16 generated tokens, USD 0.01 total and a 15-second timeout. No discovery or retry. Require exact visible output, stop reason and DONE. Stop on any mismatch or after the single attempt. Delete the temporary credential, revoke it and retain only the redacted summary for at most seven days. Await separate explicit approval before any contact.
