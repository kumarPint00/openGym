# VITAL private fitness reader (preview)

This is an opt-in, one-way mirror of the device-local VITAL profile. It does not replace local persistence, import into the workout log, or change the private wellness journal. The phone keeps logging while offline. Network-enabled builds use the existing Supabase URL and publishable key; Offline builds cannot turn this on.

## Data and consent
- Private training sync > Private AI fitness reader. Sign in with an existing VITAL Supabase account. Enable mirror explicitly; separately tick health if desired. Native authentication uses the existing secure storage helper, web sessions are memory-only. Local preference is bound to the authenticated account and device.
- The app keeps a 90-day rolling window (up to 250 workouts; truncation is stated), refreshes on saves, health sync, online/foreground events and every minute while open. It does not promise OS background execution. This is a device mirror; no cross-device merging.
- Uses catalogue IDs and names, completed sets, durations, logged volume in profile units and optionally Health Connect/Apple Health aggregate steps, sleep, RHR, HRV, workout HR and weight. No guarantee that Galaxy Fit3/Samsung Health actually writes every metric. No raw health samples, notes, photos, credentials or active workout. Missing metrics stay absent/null. Health data may originate from multiple sources; not labeled Fit3 unless independently verified.
- Pause/delete by disconnecting. This deletes the cloud snapshot and associated bearer keys while leaving local training untouched. If offline, deletion must be retried. Key revocation is independent. The cloud snapshot remains until deletion or replacement, even after sign-out/disconnect of the network or app uninstall. Remove it before uninstall.
- The generated 30-day token is shown once. Store it only in a trusted MCP client's secret store. Do not paste it into ordinary chat, source control or a URL.

## Deployment
Use the existing VITAL free-tier Supabase project. Apply the migration once. Deploy `vital-fitness-read` with JWT verification disabled at the gateway because the function itself validates high-entropy hashed, per-device bearers and expiry. The service credential is runtime-only, never sent to the app/reader. No unauthenticated data access and no reader mutation tools. The endpoint accepts JSON-RPC Streamable HTTP POST; it exposes `read_fitness` with inclusive 31-day ranges. A successful tool call includes the snapshot freshness date. The read key cannot authenticate to Supabase Data API.

This preview supports bearer-configurable MCP clients. ChatGPT's custom plugin UI uses OAuth or no authentication, so **do not select no authentication**. OAuth/PKCE metadata and account-linking are not implemented here. The existing self-hosted openGym OAuth MCP is independent of this Supabase mirror. Account linking in ChatGPT is a remaining step, rather than weakening auth or sharing a service key. A connected Supabase management plugin is not a least-privilege substitute.

## Verification
```sh
node --test tests/vital-assistant.test.mjs
```
Also run the existing frontend tests, build/typecheck and device smoke test. Test Health Connect with permission granted and revoked, network loss and recovery, sign-out, local reset, token rotation and expiry, revocation, and two separate accounts. Do not upload real workout data in automated fixtures.

### Preview verification (2026-12-31)
- 6 standalone snapshot and MCP tests, 3 frontend sync/consent tests, 117 existing VITAL/health regression tests passed.
- TypeScript typecheck and mobile Vite bundle passed (not a signed APK build).
- Real local backup replay: all 19 exercise references resolved and aggregate totals matched, with no personal-data upload.
- Live Supabase RLS/anonymous grant check, rollback-only cross-account fixture, no security advisor findings.
- Live MCP health smoke with temporary synthetic data: initialize/list/read, unknown write method rejection, invalid and revoked key rejection. Fixture was deleted; zero snapshot/key rows remained.
