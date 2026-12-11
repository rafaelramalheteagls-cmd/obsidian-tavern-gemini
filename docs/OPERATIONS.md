# Obsidian Tavern on Windows x64

## Setup

Use PowerShell in the private checkout. A working Node and npm installation is needed for bootstrap. Bootstrap downloads the two pinned tools to an ignored workspace directory. The frozen installation uses the public npm registry, with dependency scripts disabled. No global runtime or system security settings need to change.

```powershell
.\tavern.cmd bootstrap
.\tavern.cmd install --frozen-lockfile
.\tavern.cmd check
.\tavern.cmd run build
.\tavern.cmd test
```

To repeat the install from a populated project store without a registry, use `.\tavern.cmd install --offline --frozen-lockfile`. Rebuild after changing the web source. The server serves the built local files. Before running browser tests select an installed Chromium-based browser, for example the Chrome executable used in verification.

```powershell
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\tavern.cmd run browser
.\tavern.cmd start
```

If using Playwright-managed Chromium, install that browser during setup and leave `TAVERN_CHROMIUM` unset. The tests use fresh profiles. They never attach to a personal browser. Use the [dependency inventory](DEPENDENCIES.md) and `.\tavern.cmd run licenses` to inspect the installed Windows packages.

## Launch the installed application

After setup, double-click **Start Tavern.cmd**. It switches to this checkout, explicitly uses `.data`, rebuilds the local UI and calls `tavern.cmd start open`. No shell variables are needed. It does not use the Phase 1.2 preview. Auto-open hands the link to Windows through standard input and never prints it, even on launch failure. Use a trusted default browser. Close other Tavern services first because loopback cookies can be shared across ports. When done, stop generation, revoke any authorization you do not want retained, press Ctrl+C in the launch window and wait for exit. Closing the tab alone leaves the service running.

From PowerShell in `E:\Obsidian-Tavern` run `.\tavern.cmd start open`. The server prints a numeric loopback address with an ephemeral port. Windows opens the private pairing link in the default browser. Look for “Local browser paired.” If the handler fails, stop with Ctrl+C and run `.\tavern.cmd start` to open the printed private link manually. A bare local address works only in a paired browser. Never share the fragment. Stop the service before starting another instance on its data root.

The prepared BeaverNet chat is separate from the default data and the earlier NVIDIA validations. See the [Phase 1.2 report](PHASE_1_2_REPORT.md) for its PowerShell commands and exact reviewed messages. Launch and inspection do not contact a provider.

## First session

Pair within ten minutes. Only the manual `start` command prints a private URL. Do not share it or capture it in diagnostics. The one-use code is carried in a fragment and removed during pairing. A browser refresh uses the local session cookie. Restart the service to pair again after expiry or losing the session. Only one local service may own a data root. The port is chosen dynamically on numeric loopback.

The first session creates a conversation with a synthetic scene introduction. Type a message or choose an opening. Enter sends, Shift+Enter adds a line. Try the word `lantern` to activate the bounded lore example. Prompt shows the last accepted request when still available for this selection, otherwise a next-turn preview. Counts are estimates. The demo uses scripted English replies and supports English and Brazilian Portuguese interface text independently.

Use Stop to cancel a reply. A sent user turn remains saved. In demo, New alternative selects the newly accepted sibling. In reusable live mode, inspect and accept or discard the private candidate first. The arrows switch without generation. Continue extends the selected answer. Draft as Rowan puts text in the composer. Only sending it creates a user turn. Edit an earlier message to create a separate branch. Rollback preserves a recovery branch. The demo does not require an account or a model key.

## API Connections

Open **API Connections** from the sidebar. Enter a display name, the canonical OpenAI-compatible base URL and its authentication type. Enter a key when required and choose **Save connection**. Confirm the exact destination when saving a new key. Enter a model ID manually or choose one from an explicitly fetched list, then save. Choose **Connect** on the saved profile and review the destination, model and possible charges. Renew session rotates a still-valid cookie and CSRF token for another 12 hours. After expiry restart and pair again.

**Fetch models** requires the saved discovery setting and a separate approval. **Test connection** checks the HTTP response from that same models endpoint with a different approval and discards its body. Each action performs one GET. A successful test establishes the endpoint responded and does not establish inference access or model capabilities. A provider without a models endpoint can still use a manually supplied model ID. Saving or selecting a profile makes no provider request.

Use **Save credential**, **Replace credential** or **Delete credential** beside the masked key input. Confirm the saved destination. Required authentication needs a protected credential. Optional uses it when present. Keyless omits authorization and still allows an old record to be deleted. Windows DPAPI retains the encrypted record across restarts, separately from live consent. The status reflects record presence. Delete the old record before saving a different base URL. Use 8–1,024 printable ASCII characters without spaces.

The optional advanced recovery tool is `.\scripts\credential.ps1 -Action set -ProfileId <uuid>` or `-Action delete`. Use the same Windows account and private data root as the saved connection, and verify the destination in the script's local confirmation. The application can read the existing encrypted format after a restart.

**Connected** means the device has your permission to send when you act. You can open API Connections from the chat header status. Connection and restoration make no provider request. **Send** starts a chat request. **Stop** cancels an in-flight attempt. A submitted user turn can remain if the assistant reply fails. There are no automatic retries.

Keep secrets out of names, model IDs and paths. These are visible metadata. SQLite backups exclude `connections.json` and encrypted `*.dpapi` files. On a new machine recreate profiles and provision afresh under the intended account. Deleting a file does not revoke a provider key.

## Database, backup and recovery

The default local file is `.data\stories.sqlite` in this checkout. Keep private files, backups and temporary roots out of version control. Set `TAVERN_DATA_ROOT` in the launching shell to choose a different local, owner-restricted directory. Do not use a network share. Stop the running server with Ctrl+C before maintenance. Confirm the source data root is correct and contains the expected database.

```powershell
$env:TAVERN_DATA_ROOT = Join-Path $PWD '.data'
$backup = Join-Path $PWD '.data\before-upgrade.sqlite'
.\tavern.cmd start backup $backup
$env:TAVERN_DATA_ROOT = Join-Path $PWD '.data\restored-check'
.\tavern.cmd start restore $backup
.\tavern.cmd start
```

Choose a new filename and unused restore root each time. Backups contain private data and are unencrypted. Move protected copies to independent storage under the owner's control. The backup command creates a consistent SQLite snapshot and verifies it. Restore verifies the source, refuses to overwrite an existing destination and verifies the new file. Pair with the restored service, inspect the expected chat, selected reply and branch, then decide which root to keep. Stop it before switching. Retain the original until recovery is confirmed.

An empty root initializes schema version 4. Migrations add missing library tables and wrap existing conversations as sessions in Unfiled chronicles in a transaction. Startup checks foreign keys, SQLite integrity, revision ancestry and snapshot consistency. Future or unrecognized schemas are refused. Before any later migration, make and rehearse a verified backup using the matching application version. If startup reports a lock, check for another running server. If integrity fails, preserve the database and any sidecars, stop writes and restore into an unused directory. Do not delete locks, bypass checks or lower system protections. A crashed generation is marked interrupted on reopen. No provider request is replayed.

## Test environment notes

Vitest uses per-file temporary roots and a Node network guard. Playwright uses isolated contexts with same-origin routing. Both need working loopback sockets. If a restricted runner returns `EACCES` for `127.0.0.1`, use an authorized local PowerShell session with normal loopback access and retain all test guards. No real endpoints or credentials are part of these commands.


## Owner-controlled sessions

**Connect** permits the supported user-initiated chat operations with the saved model's per-request limits. **Advanced Connection Controls** can optionally cap request count, cumulative estimated tokens, lifetime or allowed operations. The token allowance counts estimated input plus the full output reservation before each request. Failed or cancelled operations are not refunded. Local limits cannot guarantee a spending cap. Choose free access only if you have confirmed its terms with the provider. The application does not verify prices or eligibility.

**Restore connection after restart** keeps local permission encrypted with DPAPI for the current Windows account. A fresh paired session rechecks the exact profile and credential. **Disconnect** revokes permission and clears its remembered state. Profile selection, saved settings changes and credential replacement or deletion can require reconnecting. Choose **Offline demo → Select profile** to use scripted replies. Keep live-access files out of backups.

For diagnostics, choose **Use per-message review for diagnostics** under **Advanced Connection Controls** on the selected disconnected profile. Review the exact messages, model and destination before authorizing a single send. The review expires after two minutes. Under **Generation**, enable **Show provider-exposed reasoning during streaming** only if you want to inspect the transient text during a request. The preference stores a boolean and the text is cleared when the request ends.

Only check parameters the provider supports. Unchecked options are omitted. Custom options are restricted to Min P and repetition penalty. Keep the default stream terminator unless you have verified compatibility. Select the literal inline filter your provider uses. Exposed textual fields can be shown temporarily by consent. Unsupported formats may look like ordinary text. Review partial responses before accepting. A partial can be resumed only by a deliberate request with matching profile and permission. Resolve candidates before leaving the session. Unsent drafts are temporary.

## Disposable practice

Run `.\tavern.cmd start practice` for the [manual checklist](PHASE_1_3_MANUAL_CHECKLIST.md). The application uses `.data\phase-1.3-practice` only. The local fixture was prepared in this checkout. In a fresh checkout initialize it once with `.\tavern.cmd start prepare-practice` after building. Preparation refuses existing directories. Use the in-app credential controls for this environment. The optional recovery script selects the same practice root with `-Practice`.

To reset only practice, revoke access, remove its local credential in API Connections, stop Tavern, and verify the exact practice folder contains `practice-v1`. Rename **only** `.data\phase-1.3-practice` to a unique private archive name under `.data` in Explorer. Prepare a new practice folder as above. Keep old private copies protected. Never reset the parent, the normal database, `beaver-preview` or `nim-validation`. No reservation files are required for ordinary use.


## Character library backup

Character records, saved revisions and collection memberships are included in the SQLite backup. Character images live separately in `character-assets\` under the same data root. Stop Tavern before backing up these files. Keep the database backup and its matching image folder together in private storage. Restore into an unused root, copy the matching image folder into that root and verify the saved character art and history before retiring the source. A v1 database opens with an empty Character Library after migration. Existing chronicles retain their original character behavior.

Upload local PNG, JPEG or WebP still images up to 20 MiB and 8192 × 8192. The host normalizes them to WebP and stores no source filename. Removal from the editor changes the next revision. Files still used by any saved revision are retained. The editor can delete an unused upload while it still has that upload in view.


## Persona defaults and backup

Choose a global persona in **Personas**. The current revision is bound when you create a chronicle. Editing or clearing the default affects future chronicles. Archiving a persona clears its global assignment and preserves already bound chronicles. Restore brings the persona back to the library without selecting it again. Persona records and default selection are part of SQLite backups. Keep the shared local image folder with the database backup to restore avatars.


## Campaigns and sessions

Use **Chronicles** to create a campaign, select its optional character and persona defaults, and start sessions with an opening greeting or an empty conversation. Existing conversations appear in **Unfiled chronicles** after migration. You can move a session by editing its campaign. This keeps the existing story, branches and message revisions. Archived campaigns remain readable. Restore a campaign to continue generating or editing inside it.

Use **Edit session** to pin another character or persona revision. The session retains its original opening and prior configuration history. Session details identify the configuration that produced the selected reply. **Use preferred profile** performs the standard connection selection and clears any in-session live grant. Simply opening a session leaves the active connection unchanged.

Backups include campaigns, sessions and configurations. Include the shared image folder for campaign covers. Version 4 uses a new remembered-authorization file. Earlier grants and validation reservations remain on disk but cannot activate live mode in this version. Approve new live access through the normal workflow when authorized.
