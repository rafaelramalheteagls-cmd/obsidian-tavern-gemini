# Provider Gateway

**Recommended contract v1.** Support Chat Completions first. Keep the application-facing interface independent of HTTP paths, SDK types, model names and provider-specific response layouts. The [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create) and [model list](https://platform.openai.com/docs/api-reference/models/list) references inform the first adapter. Third-party endpoints advertising compatibility still need their own conformance runs.

## Server-side interface

| Operation | Input | Result and invariant |
| --- | --- | --- |
| `discoverModels` | Authorized profile revision, deadline and abort signal | Bounded list of model IDs, optional labels and reported limits, provenance and retrieval time. Discovery makes no generation request. |
| `resolveCapabilities` | Adapter, endpoint fingerprint, model ID and explicit profile overrides | Versioned capability record with known, unsupported or unknown values and evidence per field. Freeze for each run. |
| `estimate` | Final canonical messages, parameter set, capability record | Input cost, counter ID, framing allowance, confidence and violations. No secret or network access required. |
| `generate` | Immutable completion request and abort signal | One ordered, cancellable stream of normalized events. A nonstreaming adapter emits equivalent events in a single response cycle. |
| `cancel` | Authenticated owner and attempt ID | Idempotent status, abort propagation and a durable decision about eligibility. A browser cannot cancel another session's operation. |

**Completion request.** Include contract version, operation and attempt IDs, profile revision reference, model ID, ordered message list, mode, output ceiling, stream preference, deadline, optional sampling and stop values, choice count, reasoning policy, capability fingerprint and namespaced adapter options. Each message carries a role, optional speaker label and ordered content parts. Phase 1 accepts text and system/user/assistant roles only. Keep provenance out of the external body. Transport secrets are resolved inside the trusted host after target validation. The browser submits intent and references, never this privileged request.

**Profile.** Store a stable ID, version, adapter ID, approved normalized base URL including any path prefix, model, timeout policy, nonsecret defaults, optional preset reference, capability overrides and server-only vault handle. Expose a redacted view with configured state. Changing destination, adapter or trust class invalidates discovery and credential binding until explicitly rebound. Selecting another profile cannot change an in-flight request.

## Adapter rules

- For a custom OpenAI-compatible base ending in `/v1`, append `/models` for GET and `/chat/completions` for POST exactly once. Preserve an approved reverse-proxy path prefix. Reject ambiguous full-operation URLs, user information, fragments and secret-bearing query strings. Apply [egress policy](SECURITY.md) to discovery and generation alike.
- Parse bounded model lists, deduplicate exact IDs and allow an explicit manual ID when discovery is absent or forbidden. Cache by profile revision and endpoint with expiry and visible stale status. Discovery cannot prove context, price, reasoning, role or streaming support. Never probe by sending a paid chat automatically.
- Resolve allowed roles, context and output limits, tokenizer, SSE availability, choice count, stop limits, prefill, reasoning fields, usage support, structured output, media and tool support. Unknown optional features are off. Require a configured conservative bound for unknown context. Reject requested unsupported semantics before dispatch. Any fallback needs an explicit recorded policy.
- Translate output ceiling to the adapter's supported field, such as `max_tokens` or `max_completion_tokens`. Validate temperature, top-p, penalties, seed and stops against the selected adapter. Apply adapter defaults, then profile defaults, then explicit run values within hard limits. Preserve zero and intentional absence. An adapter may allow typed vendor options under its own namespace. Reject reserved keys, arbitrary URLs, headers, auth, model/message overrides, unbounded stop lists and prototype keys.
- A future native adapter owns its own auth, request mapping, stream decoder, usage semantics and error translation. It must pass the same fake-transport suite. Adding it changes the host registry and capability fixtures, with no provider branches in Chat, Prompt or the web client.

## Event protocol and reasoning

Each event includes contract version, attempt ID and strictly increasing sequence. Choice-specific events include an index. Open with `started`, followed by zero or more `textDelta`, internal `reasoningDelta`, `usage` and `choiceEnd` events. End exactly once with `completed`, `failed` or `cancelled`. A choice-end signal alone cannot promote a candidate. Record finish reasons separately from transport outcome. Normalize stop, length, filtering, tool request and unknown while preserving a safe source code. Never treat a missing reason as a normal stop.

Decode UTF-8 incrementally. Support split code points, CRLF, partial lines, multiple frames in one read, comment heartbeats and delimited multi-line event data. Bound event, stream, idle time and queued bytes. Parse errors inside an HTTP success as errors. Honor the adapter's declared terminal convention, including `[DONE]` when applicable. Usage can arrive after text. Premature EOF, missing required terminal evidence, empty visible output and reasoning-only replies are distinct failures. Length-limited text may be offered privately for continuation, with no automatic promotion. A synthetic nonstream response follows the same terminal rules.

Keep content, optional reasoning, opaque signatures and usage separate per choice. Default to discarding reasoning, with no browser forwarding, replay, persistence, logging, memory indexing or tracker parsing. Only parse documented fields or an explicitly enabled bounded delimiter policy. Never guess from ordinary prose. If an adapter requires opaque state that the retention policy prohibits, report unsupported continuation. Avoid exposing even provider error echoes. Usage fields for input, output, cached, reasoning and total are independently nullable. Do not double-count subsets or fill absent provider counts with local estimates. Keep first visible text latency separate from response completion.

### Reasoning policy contract

Only provider-exposed fields can be handled. Hidden reasoning is unavailable. No policy automatically inserts reasoning into canonical text, lore, trackers or memory. Keep the policy per attempt and state per choice. Reject unavailable policies explicitly.

| Policy | Authorization and lifetime |
| --- | --- |
| Disabled | Default and only enabled Phase 1 policy. Discard separate reasoning at the adapter boundary. A content-free event can signal its presence. |
| Transient | Optional authorized runtime display in a separate view, cleared at session end without storage. |
| Debug | Explicit inspection grant for a bounded diagnostic session with redaction, revocation and no ordinary logging. |
| Persisted | Separate protected records subject to consent, scoped read rights, deletion and retention deadlines. |
| Provider Required | Permit only approved opaque continuation state bound to provider, model, purpose and lineage. Refuse reuse across contexts. |

## Faults and concurrency

| Condition | Classification and response |
| --- | --- |
| Bad input, unsupported feature, context overflow | Local validation or provider rejection. Return safe field codes and a corrective action. Zero transport attempts for local rejection. |
| 401/403, unavailable model, insufficient quota | Authentication, permission, model or quota fault. Require profile, access or balance correction. Avoid retry loops. |
| 429 with capacity limit | Record shared cooldown by approved endpoint and credential scope. Parse Retry-After seconds or HTTP date using an injected clock. Respect the later existing deadline. Use bounded local backoff only when missing or invalid. |
| DNS, TLS, offline, timeout, 5xx | Distinguish pre-send from potentially billed ambiguous completion. Preserve attempt evidence. No transparent resubmission. |
| Invalid JSON/SSE, HTTP 200 without usable content, truncated transport | Protocol, empty or interrupted result. Quarantine partial text and discard proposed effects. |
| Explicit cancel, disconnect or stale head | Stop queued work or abort the upstream request and release resources. Reject late events by status and epoch. A remote service may still bill for work. |

Maintain one scheduling authority with bounded queues and fair dispatch. Begin with one active request per provider scope. Reserve budget immediately before I/O, count each actual attempt once, and never retry automatically in the initial policy. Explicit retry gets a new attempt ID and a fresh validity check. Regeneration is a distinct narrative operation. The browser receives a stable error code, retry eligibility, optional cooldown and local correlation ID. Provider response bodies, request headers, endpoint secrets and stacks never cross this boundary.

**Unresolved.** Select initial real provider profiles, supported terminal variations, default timeout and estimation margins after controlled fixtures. Phase 1 requires only a fake adapter and a loopback mock of the custom endpoint.
