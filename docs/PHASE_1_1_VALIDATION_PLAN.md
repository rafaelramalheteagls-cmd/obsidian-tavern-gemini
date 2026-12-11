# Phase 1.1 supervised validation plan

**Awaiting owner approval. Current allowance is zero requests, zero tokens and USD 0.00.** No endpoint, availability, price, account, model or compatibility has been verified. These are proposed inputs for review. Nothing in this document grants access.

## Candidate profiles

Choose exactly one row per approval. The base removes the final `/chat/completions` from the listed POST URL. Manual model selection only. No GET, HEAD, discovery, connectivity probes or fallback endpoints.

| Profile | Exact POST candidate | Exact candidate model ID | Proposed maximum charge |
| --- | --- | --- | --- |
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1/chat/completions` | `meta/llama-3.1-8b-instruct` | USD 0.01 |
| OpenRouter | `https://openrouter.ai/api/v1/chat/completions` | `openai/gpt-4o-mini` | USD 0.01 |
| Generic compatible | `https://gateway.example.invalid/v1/chat/completions` | `validation-chat-v1` | USD 0.01 |
| Local compatible | `http://127.0.0.1:8080/v1/chat/completions` | `local-validation-v1` | USD 0.00 |

The generic row is a reserved placeholder. Block it until the owner supplies a real target and model and approves an updated plan. The local row is also blocked. It requires confirmation of an owner-controlled, isolated server with no onward routing, plus separate reviewed local transport support. Never relax the synthetic loopback adapter or send a remote credential to HTTP. Routing through an intermediary requires agreement on downstream processing and retention before sending anything.

## Fixed input and limits

The sole user message is `Reply with exactly TAVERN_OK.` (29 UTF-8 bytes, no quotes, BOM or newline). SHA-256 over the content bytes is `b19904f19e983e140d0acfe3116711f596eac029cdbd7a64a94b78ff8bb03e74`. This synthetic input is proposed for explicit approval. Do not use the chat planner, story data, personal installations, system prompts or attachments.

One attempt total for the chosen row, including failure. Allow up to 64 input tokens including formatting, 16 generated tokens including any billed reasoning and 80 total. The fallback estimates 17 input tokens. Require a verified conservative bound for the selected tokenizer and template before dispatch. Use a 4,096-token profile context ceiling, 16 response tokens, 15,000 ms timeout, streaming on, `done` termination, discovery off, no optional parameters or inline tags, reasoning disabled. No automatic retries, second sample or provider substitution.

The proposed NIM request body follows. For another approved row replace only the model ID with its reviewed value.

```json
{"model":"meta/llama-3.1-8b-instruct","stream":true,"max_tokens":16,"messages":[{"role":"user","content":"Reply with exactly TAVERN_OK."}]}
```

## Supervised procedure

1. Record explicit approval for one exact row, model, prompt digest, attempt, token and cost ceilings, evidence retention and credential use. Verify availability, fees including minimum charges, provider retention, routing and a hard spending bound from owner-supplied evidence. If additional lookup or account access is needed, stop for separate permission. An estimate alone cannot enforce a bill.
2. Use a fresh owner-only data root. Save and select the reviewed profile, then compare it to the approved values. For HTTPS, use `.\scripts\credential.ps1 -Action set -ProfileId <saved-uuid>` in the same root and Windows account. Confirm the displayed base and enter a scoped temporary credential only at the protected prompt. Never paste a key into a chat, profile, command argument or evidence.
3. After approval, review a single-use host runner against this plan using mocked transport first. It must pin the approved body and SHA-256, enforce the budget and deadline, create exactly one short-lived `chat` permit bound to profile UUID, base and model, and call `production(root, permit).generate` directly with that message and an abort signal. No HTTP route or runner issues a live grant in this release. Keep the UI locked. Consume the allowance before dispatch and discard the runner and grant after the attempt.
4. Expect HTTP 200, UTF-8 SSE, one choice at index 0, visible `delta.content` assembling exactly `TAVERN_OK`, `finish_reason` equal to `stop` and a complete `data: [DONE]` event. Usage may arrive in a separate event with empty choices. Missing usage stays unknown. Compare in memory and discard all raw bytes. Never publish to a story.
5. Stop immediately on any mismatch, expiry, unverified bound, changed destination, private or mixed DNS, TLS failure, redirect, cancellation, timeout, unexpected status, rate or quota error, malformed or oversized data, credential echo, reasoning, empty output, length limit, partial frame, unexpected EOF or cost uncertainty. Abort the stream, record a sanitized outcome, and require new approval for any further operation. Also stop after one success.
6. Delete the test record via `.\scripts\credential.ps1 -Action delete -ProfileId <saved-uuid>` and revoke the temporary key through the owner's account process. Keep only the allowlisted summary locally for up to seven days, then delete it. No raw headers, credentials, account identifiers, provider messages, request IDs, prompt text, response text, reasoning or packet captures.

## Redacted evidence template

This is an unexecuted template. Use a UTC timestamp, the chosen row label and model, fixed prompt hash, integer counts or null, and a short allowlisted result code. Record missing billing evidence as unknown. Do not infer zero cost from missing usage.

```json
{"utc":null,"profile":null,"model":null,"promptSha256":"b19904f19e983e140d0acfe3116711f596eac029cdbd7a64a94b78ff8bb03e74","attempts":0,"http":null,"elapsedMs":null,"estimatedInput":17,"estimatedOutput":null,"reportedInput":null,"reportedOutput":null,"reportedReasoning":null,"costUsd":null,"finish":null,"done":false,"exactMatch":false,"result":"not-run"}
```
