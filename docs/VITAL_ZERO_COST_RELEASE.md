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

## Continued single-release development (22 December)
- Real Android Files picker used on isolated API 35 emulator with signed QA
  20064. Preflight accepted one training workout, one wellness day and two
  media. After restore, force-stop and reopen, Home showed the synthetic
  workout and 160 kg. Native re-export passed ZIP CRC and preserved the exact
  PNG and MP4 bytes, workout sets, water and food. No external share target or
  physical phone was used.
- On the private self-hosted server, backup on save is a separately confirmed
  per-device option. No automatic upload of old records or cloud restore.
  A two-browser test kept different 975 ml local and 850 ml server copies
  intact and verified off/on behavior. Control remains separate from training,
  accountability partners and coach permissions.
- Future programme start previews a date without replacing the schedule. It
  supports cancellation and checks dated conflicts on save and activation.
  The app activates on the first foreground visit on or after the chosen date;
  no background wake is promised. Existing End restores the previous week.
  A 390 px browser test verified conflict, cancel, reschedule and activation.
- Personal seven-day challenges use distinct logged workout dates. Copying
  the voluntary invitation gives only the target text and sends nothing.
  You now has chart and readable-data views over 7, 28 and 84 days, the
  existing streak calendar and challenge shelf, and a non-medical muscle
  recovery summary on You and Workout. Additional reviewed floor, dumbbell
  and machine programme templates use the bundled exercise catalogue.
- A one-time workout wizard runs offline and uses the normal live logger.
  It asks for experience, gear, focus, time and movements to omit. A workout
  is not a scheduled programme or saved routine. The separate calendar
  suggestion never rewrites the recurring week and requires confirmation;
  Undo refuses to overwrite a later edit.
- Optional self-hosted accountability is invitation only. Both accounts
  consent, only an intentional seven-day training aggregate can be shared,
  and either can withdraw or disconnect. Blocks prevent another request.
  No public feed, discovery, private chat or marketplace ships with this.
  See VITAL_ACCOUNTABILITY.md.

Still required before a single release can be called complete: a real phone
install/update and Health Connect check, physical watch pairing/reconnect and
iPhone/watch validation where supported, a genuine anonymised Lyfta CSV,
and actual Garmin/Strava handoff on available owner-controlled test accounts.
No verified store distribution, public network or hosted sync service is
assumed within the ₹0 budget. Existing signed APK delivery is manual.

### Final internal candidate evidence and limits
- QA 20065 retains `com.kumarpint00.vital.personal` and its pinned signer.
  The upgrade from 20064 used a real `adb install -r` on a disposable API 35
  emulator. After airplane-mode relaunch, the existing synthetic 160 kg total
  was still shown, and the new workout builder generated a preview offline.
  Android unit results: 148 passed. No owner's device or live site was changed.
- Current loopback browser passed the one-time workout from preview through
  logging and finish; its one training day was counted and no routine saved.
  The private backup consent/conflict path and copy-only challenge passed.
  Partner invitation, accept, limited publish, revoke and block passed at
  390/1440 px. Hosted-mode plan-to-history passed at 375/1280 px; the latest
  hosted fresh-profile restore rerun was not consistently repeatable under
  concurrent QA. Native ZIP and earlier browser restore evidence remain specific
  to the successful runs above.
- API sweep initially passed 1,175 of 1,178 tests. The three failures caught
  missing Docker copy entries and API spec routes. The fix passed all 11
  targeted packaging, route, sync and accountability checks. Frontend Settings,
  watch simulation, navigation and feature reruns passed 120 tests; the watch
  timeout was raised for real-time cost of the five-hour simulation, without
  removing checks. A separate native Swift WatchCore test could not run because
  this Mac has Command Line Tools rather than full Xcode/XCTest.
- Private/local only. Neither a public deployment nor a release APK has been
  sent. The candidate does not prove real-device Health Connect, Garmin,
  Strava, Apple Watch or export-format parity, and it does not implement an
  unrestricted public social network or store auto-updates.
