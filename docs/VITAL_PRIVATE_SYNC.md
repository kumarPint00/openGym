# VITAL private sync

VITAL remains local by default. A separate self-hosted openGym instance provides
training sync without a paid service. The public static VITAL web deployment does
not connect to this instance. Use the browser served by the private instance and
pair the phone to that same address from **Settings → Account**. Export a local
backup before adopting an account. Use a private network and HTTPS for actual
devices; do not expose a loopback QA password server to the network.

**Settings → Account → Private training sync** explains the available mode and
uses the existing account, pairing, sync status, media and reconnect mechanisms.
No connection is created by opening the page. Device or media verification
should not be inferred from a browser test.

## Per-date wellness transfer
Set `VITAL_WELLNESS_SYNC=on` on a self-hosted instance to make the opt-in
transfer available to signed-in or paired owners. This does not enable or send
anything on a device automatically. In Wellness, first save the date locally,
then check the server copy. Sending, applying or deleting a server copy each has
a separate confirmation. Server writes compare the last preview's revision.
The app never automatically overwrites a device entry on reconnect.

The server keeps Wellness outside the training state, in owner-only per-date
documents. Trainer grants, public sharing links and training API tokens do not
include it. The same authenticated profile can retrieve it on a second device.
Account removal also removes the journal. Server operators can access server
files and backups; this is not end-to-end encryption. Entry limits are 100 foods
per day and 3,660 dated server records. A deleted date's revision remains so a
stale device cannot re-create it by accident. Keep the local combined backup;
it is a separate unencrypted file that must be stored privately.

## Local QA
The Node integration test registers synthetic profiles through the normal
password endpoint on its own loopback server, validates revision conflicts,
owner isolation, one-day wellness transfer, delete and account removal. The
Chromium script starts its own loopback server and proxy with temporary data.
Build a normal web bundle, with hosted/demo/mobile flags **unset**, and point
`VITAL_SYNC_DIST` at it before running
`node scripts/qa/vital-private-sync-browser.cjs`. It requires an already
installed Chromium/Playwright. For production, `LISTEN_HOST` is optional and
omitting it preserves the default bind behavior. Do not enable password login
for real users merely to copy the QA setup.

## Optional backup on save
Backup on save is off by default and requires a separate per-device,
per-account, per-server confirmation. Enabling it does not upload any old
entries. Pressing Save for a single date saves locally first; then the app
checks the private server. An empty never-saved date or an unchanged copy of
the prior local entry can be updated with a revision check. A differing copy,
a tombstone, or a concurrent edit is not overwritten. The local save remains
available, and the user can review both copies and use the manual transfer
controls. App startup, imports and local deletions do not transmit data.
There is no deferred background queue, and no automatic cross-device restore.
