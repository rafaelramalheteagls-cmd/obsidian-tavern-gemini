# Phase 3 owner validation checklist

Phase 3 development used the offline gateway and fictional content. Owner live validation is pending. Each live operation requires the owner's verified provider configuration and explicit action.

## Open the disposable practice

The prepared root is `.data/phase-3-owner-practice`. This is separate from ordinary Tavern data and earlier practice and validation roots.

```powershell
.\tavern.cmd start phase3-practice
```

On a different checkout with no prepared root, first run `.\tavern.cmd start prepare-phase3-practice "<local-original-reference.json>"`. The command checks the reviewed SHA-256 and creates a new root. It refuses to replace an existing practice directory. In **Chronicles → Copper Reach · Phase 3 practice → Third bell**, confirm the fictional Mira and Rowan setup and Native preset revision 1, scope `100000`. The source already enables T01, T02, T03, T13 and Lean `obs-R02`. The built-in demo's smaller context may block the full preset. Offline acceptance used a synthetic test gateway with 32,000 context and 4,096 output.

## Verify the proposed live configuration

- [ ] The owner verifies BeaverNet's current personal-use terms, exact available DeepSeek V4.1 Flash route, bearer requirement, free entitlement without paid fallback and permitted context and output for this account. Proposed base URL is `https://net.beaverai.org/v1`. Stop if a required condition cannot be verified.
- [ ] Where supported, use Native, 32,000 context, 4,096 output, History Priority, temperature 0.8, top P 0.95 and streaming. Set only verified parameters. Lean is a narrative module. Leave provider-specific reasoning parameters unset unless separately verified and authorized.
- [ ] Create the connection and model revision locally. Use the masked **API Key** field in **API Connections** when required. Confirm the exact destination and verify the encrypted record status. Check the projected plan and confirm it contains only disposable synthetic content.
- [ ] For this validation, opt in to finite limits in **Advanced Connection Controls**. Set the approved operations, duration and allowances. Leave **Restore connection after restart** and **Generation → Show provider-exposed reasoning during streaming** off. Choose **Connect** and confirm the approved route. Review each terminal result and any counters before continuing. Stop on unexpected costs, disclosure or failure.

## Exercise the workflow

- [ ] **Normal**. Ask Mira what the blue lantern marks and when the last ferry leaves. Check responsiveness, streaming, finish status, narrative adherence, raw structure and reasoning isolation separately.
- [ ] **OMP**. Expand World State, Nexus and trackers. Review a letter or notice if it naturally appears. Check that unsupported or incomplete blocks retain readable raw text. Switch Unified/Immersive and compare the raw response and pinned compilation.
- [ ] **Continue**. With an eligible prefix, observe the visible original once and the newly streamed suffix. A complete footer should direct you to a new turn. Check that Stop preserves the accepted original.
- [ ] **Regenerate / New alternative**. Check that Regenerate immediately selects a new revision with history intact. New alternative exposes a live candidate before acceptance. Navigate previous/next swipes and confirm the live counter does not change.
- [ ] **Impersonate**. Draft as Rowan from an empty composer. Confirm the result stays editable in the composer, with no accepted narrative turn and no OMP requirement. Clear the draft.
- [ ] **Cancellation / partial recovery**. Stop one in-flight attempt. When an eligible interrupted partial is offered, verify it has not been published, review its text, manually resume once and inspect the resulting candidate before choosing whether to accept it.
- [ ] **Authorization**. Inspect the limits you enabled, including remaining requests, estimated tokens, expiry and allowed operations. Record any disabled-control explanation and the local terminal classification. Choose **Disconnect**, then **Offline demo**.
- [ ] **Restart / export**. Confirm the accepted response and pinned revisions survive restart, the selected appearance persists and live access is inactive. Check that the metadata-only Inspector export excludes narrative text, secrets and reasoning. Record findings without sharing pairing information or personal data.

Earlier open checks remain in the [Phase 1.3 follow-up backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md) and [Phase 2 manual checklist](PHASE_2_MANUAL_CHECKLIST.md).
