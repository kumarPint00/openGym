# VITAL Personal 20075 — Complete workout and discovery UX pass

One consolidated offline-first private Android release. Base: `d8d7096ddba4aff53b70aeeaa9f68a205ff447a6` (20074). Tested source: `74e155c3fcb5a0063382088642000673254bc135`. Original VITAL interface and licensed/local catalogue assets only; no Lyfta branding, screenshots or proprietary content copied. No mandatory paid service, external post, automatic AI inference, or production rollout. Existing features and local histories preserved.

## Delivered UX

1. Visual multi-select exercise picker: muscle and equipment filters, recently performed, favourites, search, staged selection committed atomically. See [picker](VITAL_WORKOUT_PICKER_20075.md).
2. Live logger: compact duration, volume, completed sets; prior set contextual comparison, safe keypad, next/done/log, rest timer, specialized set modes. See [logger](VITAL_LOGGER_UX_20075.md).
3. Finish review: real metrics, editable session details, cancel/discard protection, explicit privacy and optional exports off by default. See [finish](VITAL_FINISH_REVIEW_20075.md).
4. Celebration and local sharing: streak, measured load, PRs, muscle map, original swipe cards and custom PNG/photo overlay; no automatic posting. See [celebration](VITAL_CELEBRATION_20075.md).
5. Home and workout desk: weekly comparisons, real local activity, date-filtered history, resume/start another, calendar, recovery and coach entry. See [home](VITAL_HOME_UX_20075.md).
6. Explore: 24 original programme covers tied to actual editable plans, goal/equipment filters and recommendations, gear and anatomical exercise discovery, preview before save. No fabricated reviews, popularity or downloads.
7. You: Overview/Exercises/Measures/History, local editable profile, genuine charts/calendar/streaks/records, progress goals, 14 selectable monthly challenges, recovery estimates, body map, measurements and training history. Private profile/sharing only with explicit action.
8. Workout analysis: saved-session data, completed sets, same-exercise-mix prior comparison, baseline/missing-data notice and next logging tip. Clearly labeled rule-based offline analysis; separate optional local AI Coach remains manual. See [review](VITAL_WORKOUT_REVIEW_20075.md).

## Verification

- Exact final source full frontend: 1,081 files, 12,298 tests passed, one optional skipped, no failures. Pre-feedback full regression passed 12,293; final targeted 91 + 81 checks passed, including CSS source/minifier compatibility. TS, native localization and 29 locale/key parity passed.
- API: 1,209/1,209; MCP: 220/220 (unchanged by final frontend-only review). Native Android app: 160/160; Wear: 237/237; offline Gradle assembly succeeded; mobile bundle verified.
- Actual Chromium at 320, 390, 1440 px: seven integrated feature flows passed (21 width/scenario combinations), plus workout review at three widths. 36 additional page/viewport geometry checks zero document/visible-element overflow. Explicit workout saves and staged selections were checked; no synthetic external requests or history mutations from analysis. Reproduction scripts in scripts/qa.
- Exact signed Android API 36 isolated emulator upgrade: `adb install -r` succeeded under existing package and certificate, versionCode 20075, versionName 1.4.7. Existing two synthetic workouts, 156 min, 260 kg retained. Actual screen displayed offline analysis: 1 exercise, 1 completed set, 4 min, 0 kg, no comparable session and logging tip; no AndroidRuntime errors. Emulator stopped, no physical device connected.
- Package: com.kumarpint00.vital.personal. APK 236576944 bytes; SHA-256 `7a442afad58b7c2c93b2bdb37bad576c5abd054022c0ae77b0a19d25574e43e2`. Same certificate SHA-256 `0b23c36a74c0c1fe743a5fe36eaad74271212a19d06ce499bf86589dd168dab6`.

## Remaining acceptance limitations

No physical Samsung Fit3/Android phone/Wear OS/Apple Watch, real Health Connect/vendor account/actual Lyfta export or live phone-local model tested here. Optional vendor integration requires respective device/permissions and sometimes provider access; no paid substitute adopted. Existing private sync/coaching/accountability server-dependent routes are not a public community marketplace or leaderboard. Backend code is not deployed to production as part of this private release. This is not a claim that every prior conditional feature passed on real hardware.
