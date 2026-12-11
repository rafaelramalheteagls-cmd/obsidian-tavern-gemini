# Phase 3 · API Connections usability hotfix

The paired Windows application now manages credentials directly from **API Connections**. The owner can enter a masked key, show or hide the unsaved input, save or replace it, and confirm deletion. Successful changes refresh the encrypted status and clear the field. Ordinary use requires no credential script. A saved key stays available after the service restarts under the same Windows user and data root.

## Connection workflow

1. Enter a display name, the OpenAI-compatible base URL and the authentication method. Enter a key if required and **Save connection**. Confirm the exact URL in the key confirmation.
2. **Select profile** to make the saved connection active. Enter a manual model ID, or enable discovery, save and **Fetch models** with explicit approval. Choose a returned model and save it. A connection can be saved without a model during setup. Chat requires a model ID.
3. Optionally approve **Test connection**. It sends one GET to the saved models endpoint and returns its successful HTTP status. **Fetch models** uses its own approval and reads the model list. Neither operation requests inference. Saving, selecting, replacing a key and restarting do not dispatch a provider request.
4. The existing reviewed or scoped live authorization still applies to chat. Replacing or deleting a key for the selected profile revokes its current grant and pending approval. Changing the base URL first requires deleting the old encrypted binding.

## Security verification

- The write-only credential operation requires the existing numeric loopback Host and exact Origin, valid paired session, CSRF token and bounded JSON. The server verifies the saved profile ID, exact base URL and current presence status. Required and optional bearer profiles can save keys for HTTPS destinations. Keyless profiles omit authorization and can remove a previously stored record.
- The host encrypts with Windows DPAPI CurrentUser using the existing profile-and-base entropy and UTF-16LE payload. New, replacement and legacy script records use the same format. The fixed host helper takes secret material through standard input and stores ciphertext atomically. Protected input buffers are cleared where the runtime permits. The existing script remains an optional advanced recovery tool.
- No stored key is returned to the browser. A browser submits only its current unsaved input. The settings file, application responses, storage and captured logs exclude key values. Key management errors are bounded codes. No command text, filenames or executable arguments are accepted from the credential form.
- Discovery and testing are independently scoped to the selected connection and bound ciphertext snapshot. A confirmation is consumed once and expires. Existing HTTPS destination checks, validated DNS/IP, TLS identity and redirect refusal protect dispatch. Required rejects a missing record. Optional omits authorization when no key is stored. Keyless omits authorization even when an old record remains.

## Offline evidence and limitations

| Verification | Final result |
| --- | --- |
| TypeScript and package boundaries | Both passed |
| Production build | 144 modules in 274 ms, 490.19 kB main JavaScript, no chunk warning |
| Vitest | 218 passed across 31 files in 12.10 seconds |
| Playwright | 20 passed in 1.3 minutes with one worker and zero retries |
| Visual review | Eight actual screenshots across desktop and mobile |
| Provider traffic | Zero external provider calls and zero live inference |

All 216 prior Vitest and 19 prior Playwright cases remain. The final run had zero failures or skips.

The unit/integration suite verifies actual Windows encryption, legacy compatibility, invalid sessions and CSRF, stale destination refusal, active-grant invalidation and simulated HTTPS requests for the required, optional and keyless cases. The browser opens the compiled application with isolated data roots, creates and replaces a synthetic key, pairs again after restart, then deletes it. Browser discovery and testing use an isolated mock with a fixed synthetic transport credential. The mock observed two GET requests and zero inference requests. Header omission is verified separately through the production HTTPS adapter with simulated DNS and transport. [Actual screenshots](evidence/api-usability/INDEX.md) · [Exact test results](evidence/api-usability/TEST_RESULTS.md)

The models endpoint test establishes HTTP reachability on that route. It cannot verify inference eligibility, costs, free access, context limits or model behavior. Providers without the endpoint can still be configured manually. Credential status reflects file presence and does not verify the provider accepts a key. Secure persistence requires Windows DPAPI and the same Windows account. The transient field relies on a trusted paired browser and host. Real-provider validation remains an owner task.
