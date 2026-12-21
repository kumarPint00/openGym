# VITAL private sharing and server community

## Use it today
- Open **You → Sharing**. Choose a saved routine, review what the link/file will contain, and hand it off only when ready. The sender must still choose a recipient themselves. Sharing a past session is under **History → workout options → Share with a friend**; this turns one session into an editable routine template, not a feed post.
- Use **Save plan file** when the recipient uses a different VITAL server or cannot reach the sender's origin. Receive via **You → Sharing → Import a friend’s plan file** or open a compatible shared routine link. The receiver sees a preview and chooses whether to add an independent copy.
- Routine links and files can be forwarded by anyone who holds them; neither is a room with access control. They are not posted to the community API. Sender name and loads are off by default, including use of a downloaded file instead of an oversized link. Routine titles, notes, custom exercise descriptions and guide URLs can still travel and should be reviewed. Workout history, wellness records and media files are not in the routine export.
- **Server community** is separate. The existing library requires a signed-in profile, the Community module and an enabled self-hosted library. People on that server can browse published items, not just the intended friend. The app retains per-item consent, server moderation and permissions. VITAL hosted web does not supply a community server. This is not a new friends list, messaging system or public social feed.

## Evidence
- Frontend typecheck and focused UI/link/privacy regressions. Existing self-hosted library passed its 16 cases against a local server with synthetic identities and disposable data.
- Run `scripts/qa/vital-private-sharing.cjs` with Playwright on `NODE_PATH` against a local hosted-mode VITAL server. Chromium passed at 390px and 1440px using two temporary contexts, a synthetic routine and a simulated OS share sheet: file import, link handoff, receiver preview/import and no community API request. Physical Android, native share apps and real-world private server access were not tested.
- No new backend, configured server, paid service, public deployment, or account/data change is required for direct sharing.
