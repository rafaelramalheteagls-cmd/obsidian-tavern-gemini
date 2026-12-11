# Phase 3 live validation resume review

**Disposition:** BeaverNet blocks the Codex-controlled matrix. The reviewed route explicitly says “Not for automation” and separately welcomes interactive RP. Its note also prohibits bulk processing and specifies a cache-rate expectation above 95%. This applies to `blue/DeepSeek-V4.1-Flash` on Hidden Magpie. The finding comes from that exact model's public catalog block reviewed on 2026-12-11. [BeaverNet model catalog](https://net.beaverai.org/models)

| Live resume case | Planned | Attempted | Result |
| --- | ---: | ---: | --- |
| A · Tavern Native, separate messages | 5 | 0 | Route automation restricted |
| B · Tavern Native, grouped messages | 5 | 0 | Route automation restricted |
| C · Pinned SillyTavern | 5 | 0 | Same restricted destination |

No live responses, per-attempt transport records, usage, live screenshots, or measured success rates were produced. The earlier published synthetic captures below demonstrate where those fields appear when evidence exists. The active implementation baseline is `8834180d525b56acbeec8f2491de6725c91f6d9a`, with prior evidence at `1d23ad34f7f3f597718b0eb0179c5b109dc74708`. The archive-only `LOCAL_COMMIT.txt` records the exact commit that contains this resume review.

- [Request order and per-scenario accounting](ORDER_RECHECK.json) uses the retained Copper Reach bodies. It records the fixture and model-independent body digests, exact R02 and O01 positions, the upstream start-of-chat marker and unchanged Nexus block hash. It contains no original preset text or private responses.
- [Completed attempt](../autonomous-live-reliability/09-completed-attempt.png), [response export](../autonomous-live-reliability/10-exported-response.png) and [mobile chat](../autonomous-live-reliability/08-mobile.png) are actual application screenshots from the previous synthetic loopback run. They are labeled reference evidence for Inspector and rendering. The first two are 1920 × 1080 and the last is 390 × 844. [Original capture index](../autonomous-live-reliability/INDEX.md)
- [Offline regression record](TEST_RESULTS.md) records the current complete regression run. No additional controlled mock experiment was run for this resume.
- [Reliability report](../../PHASE_3_AUTONOMOUS_LIVE_RELIABILITY_REPORT.md#live-validation-resume--2026-12-11) · [Request parity correction](../../SILLYTAVERN_PROMPT_PARITY_REPORT.md#live-resume-order-recheck) · [Prepared alternate provider path](../../LIVE_TEST_METHODOLOGY.md#alternate-provider-path-prepared)

The ZIP includes `SHA256SUMS.txt` at its root. It covers the archived files including `LOCAL_COMMIT.txt`.
