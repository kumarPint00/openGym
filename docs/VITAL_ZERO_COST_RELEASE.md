# VITAL full ₹0 release checkpoint

The owner chose one consolidated release after the full ₹0 scope is verified.
Do not send an intermediate APK or deploy the live website. Do not introduce
paid hosting, paid AI, subscriptions, or payments. A future live rollout still
requires explicit approval. Keep model/tool usage conservative; no recurring
checks or blind retries against a weekly budget we cannot read.

## Integrated in this private branch
- Android build 20063's editable offline planner is the base.
- Workout desk and calendar, existing start flow and logs, week-to-date metrics
  and conservative per-workout feedback, with entry points from Home.
- You with 7/28-day comparisons, history/measures/recovery links and a local
  read-only schedule-review prompt with explicit evidence.
- Explore with muscle browse, programme filters and detailed preview before
  saving, plus a personal saved library for programmes, routines and exercises.
- Five-tab VITAL navigation, preserving tour anchors and the explicit workout
  picker preference. Confirmed future-date swaps keep both programmes and can
  be undone without changing the weekly template.
- One combined training, wellness and media archive. Legacy JSON and ZIP paths
  remain available. The archive contains private data; retain it privately.

## Release gates still open
- Native stable in-place upgrade and archive picker. The integrated browser
  restore below is not a native archive test.
- Finish navigation/tour integration without breaking quick start; advanced
  one-off/future-start scheduling, occupied-date handling, richer dashboard,
  more original catalogue coverage and recurring training-goal review.
- Broaden adaptations using actual logged effort and missed-day evidence;
  validate user-approved changes and rollback, never silently rewrite a plan.
- Local/self-hosted sync, private social, and trainer workflows: user consent,
  conflict/reconnect checks, roles, privacy and moderation tests. No paid
  marketplace or deployment. Prefer existing zero-cost capabilities first.
- Physical phone/watch, health permissions/exact-once writes, genuine anonymised
  Lyfta CSV, Garmin and Strava interoperability. Mark device or account
  limitations explicitly. Do not treat Apple/Google store release as free or
  guaranteed, and do not substitute mock tests for physical acceptance.

## Verified before the morning checkpoint
- Hosted web build and typecheck passed. 42 focused tests passed for navigation,
  scroll behavior, workout start/resume and calendar, and 10 tests passed across
  dated preview and read-only plan suggestions.
- Integrated Chromium test passed at 375 px and 1280 px: Home → Explore → build
  from preferences → save → confirm start → finish exactly one checked set →
  compare recorded workout in You → reopen the saved plan from Library. At
  375 px the newly logged workout and programme then survived combined JSON
  export/restore in a fresh guest and a reload.
- Archive implementation's isolated Chromium test verified combined training,
  wellness, photo and video after restart/reimport without duplicating the workout,
  legacy ZIP compatibility, corrupt media warnings and a synthetic Lyfta CSV.
  Genuine Lyfta exports, new combined native picker and real paired devices are
  not covered by that result.
- No app or website was published; no paid dependencies were added.
- Internal signed Android QA build 20064 updated build 20063 in-place on a
  disposable API 35 emulator and started in airplane mode. Home and You opened;
  both synthetic workouts and their 588 kg aggregate still appeared. The app
  was not installed on the owner's phone, shared, or deployed. Real-device
  health/watch and native archive acceptance remain open.

## Private server, coaching and sharing continuation
- Added the private sync entry and verified the real training API using two
  separately authenticated synthetic sessions: stale writes conflict, a rebase
  keeps both sessions' workouts, and another profile sees none. Existing client
  reconnect/session tests passed (57). The phone's actual pairing and media
  sync are not claimed.
- Added opt-in, owner-only, private-server Wellness transfer. No automatic
  upload; each day is previewed and explicitly sent, restored, or deleted. Real
  Chromium with two authenticated browsers verified a persisted restored day.
  The API covers stale-write refusal, owner isolation, deletion and separation
  from shared training data. See VITAL_PRIVATE_SYNC.md.
- Added discoverable direct routine sharing with optional hidden loads/name,
  and explicit private trainer invitations and a Plans-only suggest preset.
  Existing server community and coaching gates remain; no public friends feed,
  chat or marketplace is implemented. Synthetic real-server and browser tests
  verified those narrower features. No production configuration was changed.
