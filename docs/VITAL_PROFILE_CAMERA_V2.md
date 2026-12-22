# Editable profile planner and camera capture (next Android candidate)

Base: VITAL 20070 feature/vital-gap-closure. All processing stays local and there
are no new paid dependencies or cloud model calls.

- Select any 1–7 available weekdays; edit answers before generating again.
  Six-day intermediate/advanced plans can use push/pull/legs twice; seven
  available days include light technique work, and new/returning or
  low-recovery profiles use no more than four resistance days in a longer
  schedule. These are availability selections, not a demand to train hard daily.
  Set budget, equipment and movement exclusions remain in effect.
- Explicit Advanced experience with separate effort targets; optional general
  fitness/fat-loss goals. The user chooses starting weight rather than the app
  estimating it from their body size. Low sleep, physically demanding work,
  or low self-reported recovery reduces planned sets and effort.
- Optional age, height, weight, diet, work schedule/activity, sleep and recovery
  fields. Body metrics display baseline context only; food/shift preferences
  provide qualitative guidance, not a dietary prescription or medical inference.
- Users may explicitly remember their answers on their device (separate scoped
  local storage, not synced or in training backups), revisit/regenerate, or
  forget saved answers. Logout/deletion clears the relevant remembered profile.
  Existing programme editors remain available. Saving a new plan does not
  change active schedule or workout history until the user explicitly starts it.
- Scan a machine now offers a rear-facing in-app camera with explicit shutter
  and Use photo, plus gallery and camera-app fallback. The existing offline OCR
  recognizes printed English labels rather than machine shapes and requires
  confirmation. It does not save machine photos to workout history or upload them.
  Camera permission/device support remains necessary.

Validation (cloud, 22 December): hosted production build passed; 52 targeted
tests passed across seven files including planner, prefill, camera, locale
coverage, account deletion and sign-out. The expanded planner matrix passed
1,260 combinations (all 1–7 day counts, five goals, three levels, three gear
profiles and four durations). Native localization checks passed. Actual
Chromium at 390px and 1280px verified seven-day advanced generation, lower
effort from recovery answers, remember/forget across visits, save without
activation and the rear camera → shutter → Use photo → OCR candidate
confirmation path using a synthetic LEG PRESS video stream. A large-letter
fixture initially failed OCR; the bounded second pass at smaller resolution
with single-block segmentation fixed it without any cloud requests.
The full frontend run was started but not yet accepted (media-sync and
starter tests failed under concurrent load, and the enlarged planner matrix
exceeded the default five-second limit despite passing in isolation. The
matrix now uses a 30-second timeout; rerun full regression and diagnose).
Actual Android camera and the same-key signed APK build remain unverified.
Existing production web deployment and 20070 APK are unaffected.
