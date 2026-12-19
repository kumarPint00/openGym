# VITAL — Phase 1 foundation

Status: development checkpoint, not a release. Based on the `personal-edition` fork of openGym (AGPL-3.0-or-later). Keep upstream attribution, license and history intact.

## What changed

- Original VITAL home overview with the existing weekly training tally, date, greeting, plan navigation, settings and sync warning. No second workout counter or simulated health readings. Keep the original workout, offline, import/export, trainer and sync flows unchanged.
- Vercel project provisioned with Vite (`frontend`, `npm ci`, `npm run build`, `dist`); no production deployment or Git integration yet. Protected preview before release.
- Dedicated Supabase project provisioned in Mumbai; first additive migration for daily sleep, mood, energy and notes, with authenticated owner-only RLS and bounded values. SQL smoke test uses synthetic users, rolls back and checks no data remains. No real health data is stored.
- Existing Android Capacitor code, application identity and release/signing workflows retained. Separate VITAL identity and signed device testing are future gates, not accomplished by a web build.
- Existing CI test workflow now includes pushes to `personal-edition`. The fork may require Actions to be enabled.

## Architecture and migration sequence

Today, React/Vite/Zustand and the existing offline local state remain the source of truth for workouts. Existing Node API and sync protocol remain available for the upstream self-hosted feature set. Vercel is for the web frontend; Supabase Postgres/Auth will power new account-scoped modules, not replace the whole Node API by changing its URL to a database endpoint.

1. Add explicit opt-in Supabase Auth adapter, session lifecycle and Android deep-link handling. Only publishable client configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) belongs in frontend configuration; never expose service-role keys. Protect preview access and validate account isolation.
2. Add local-first wellness check-ins, authenticated cloud sync and retry/outbox. Keep anonymous/offline training usable. Design privacy settings, export and deletion before collecting personal information.
3. Model existing training data, map account IDs, preserve revision checks, field timestamps/tombstones, conflict resolution, backup/export and deterministic migration. Use compatibility tests against original import/export and sync before changing the source of truth. Rollback by retaining the original local data and disabling the adapter.
4. Verify web + Android build, physical-device offline/online transition, auth recovery, secure storage, notification permissions, and independent package/signing identity before distribution. Avoid health or recovery scores that imply medical conclusions without evidence.

## Test evidence at checkpoint

- `frontend`: production Vite build passed; TypeScript typecheck passed. Build emits chunk-size and dynamic-import warnings.
- New `VitalOverview.test.jsx`: 4/4 passed (progress, absent target, over-target progress, existing navigation/tour controls).
- Supabase migration applied; owner read/write and forbidden cross-user read/write/insert and invalid input checks passed; anonymous permissions denied; rollback confirmed zero rows. Security advisor returned no findings at this checkpoint.
- Initial upstream MCP suite: 217/218 passed, one state-file timeout. Focused frontend regression: 12 files, 292/292 tests passed, including Home, progression, sync merging and VITAL overview. Full frontend/API suites started but have not produced a confirmed green result. No push-triggered workflow run was returned immediately after the commit. The first broad run overlapped edits and used Node 24 rather than CI Node 26; a clean CI run remains necessary.
- No signed APK, hosted deployment, visual device test, or end-to-end Supabase application auth yet. Do not release or collect real wellness data until regression and security gates pass.

Cost constraint: use free service tiers only; do not upgrade or enable paid usage without approval. No secrets, tokens or personal health data in this public fork.
