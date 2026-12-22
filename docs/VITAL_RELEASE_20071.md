# VITAL Personal 20071 — 22 December 2026

One consolidated Android update, with no additional paid services.

- Editable 1–7 training days; advanced experience; optional adult age, height, weight, diet, work activity/shift, sleep and current recovery inputs. Plans can be revised before saving and existing programmes remain editable. Higher availability does not mean seven hard sessions. Work activity, sleep and recovery affect the plan; measurements do not prescribe unsafe starting weights; no diagnosis or calorie prescription.
- Direct rear camera, gallery and system camera fallback on Explore > Scan a machine. Offline English printed-label OCR, confirmation before recommendations; no machine-shape recognition, photo upload or workout-history attachment.
- Five dedicated native widgets: Streak, Month Calendar, Streak Calendar, Weekly Progress (Start Workout) and Monthly Progress. Existing configurable logger retained. Live workout history, same-elapsed-period comparisons and current date indicators. Android launchers determine actual dimensions.

## Regression and acceptance evidence

- Clean Mac frontal regression: 12,104 tests, 12,102 passed, two failures (search-count long-running test exceeded 5 seconds under concurrent build; new empty placeholder glyph violated the en-dash convention). Corrected the new formatting and independently reran both failed files and widget snapshots: 10/10 passed. No second full sweep; the final executable differs only in placeholder typography and weekly metric spacing.
- Final TypeScript, native localization checks, mobile and hosted builds, Android Gradle/AAPT and 152 Android unit tests passed. Five XML/provider contracts passed. The planner matrix covered 1,260 combinations in earlier focused tests.
- Real Chromium at 390 and 1280 pixels: advanced seven-day plan, reduced recovery plan, save/reopen, opt-in and forget, synthetic direct camera OCR and gallery chooser OCR both recognized LEG PRESS. No live user data.
- Android API 36 isolated emulator: same-package 20070 -> 20071 install preserved the synthetic in-progress workout (3/6 sets, 260 kg). Completed it, then weekly widget updated from 0 to 1 workout, 2h32m, 260 kg, signed differences. Weekly button resumed active session and opened the workout picker when no session was active. All five named cards installed from actual launcher picker and rendered; month and streak calendars marked December 22, streak 1. Picker displayed weekly and monthly as 3x2 on this launcher (target 4x2 metadata); no clipping at tested sizes. Final corrected APK installed over candidate and all five bindings and workout persisted. Existing logger provider remains registered. Resize observed in launcher but cross-size and OEM behavior need device validation.
- Native permission prompt and emulator camera capture/review worked. An unlabeled test image was rejected rather than guessed. Android gallery selected synthetic LEG PRESS PNG; bundled offline OCR found Leg press and asked for confirmation.
- Physical phone camera, OEM-specific widget resizing and midnight refresh remain to be validated. No iOS or Wear OS changes. No public web deployment or data deletion.

APK: com.kumarpint00.vital.personal, versionCode 20071, original signing certificate SHA-256 0b23c36a74c0c1fe743a5fe36eaad74271212a19d06ce499bf86589dd168dab6.
APK SHA-256 24da761fb5c17f4c51b231cbc3ecd0d9c3dd1a27f5a514685945e9879d6f169e (235,888,326 bytes).
