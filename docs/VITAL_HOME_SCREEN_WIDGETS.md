# VITAL Android home-screen widgets

The existing configurable openGym/VITAL widget and its workout set logger are
preserved. In addition, the Android launcher will offer five named choices
under VITAL, with separate preview artwork:

| Widget | Target grid | Live data/actions |
|---|---|---|
| VITAL Streak | 2×1 | Current week streak |
| VITAL Month Calendar | 2×2 | Current month, dates with completed workouts highlighted, today outlined |
| VITAL Streak Calendar | 3×2 | Completed-date checkmarks, muted other dates, current streak |
| VITAL Weekly Progress | 4×2 | Workout count, elapsed duration, volume and signed changes; Start Workout opens the ordinary workout picker or resumes an existing session |
| VITAL Monthly Progress | 4×2 | Current month calendar plus workout count, duration and volume, with signed changes |

The launcher controls actual dimensions; minimum resize dimensions avoid
cramming progress cards into one row. The preview artwork is clearly fictitious
sample data, not the installed widget. Live cards read the app's actual saved
sessions, configured week start, accent and units. Prior-period comparisons
use the same elapsed days where possible (previous month clipped at its end).
Missing imported duration/volume is marked and not treated as a comparable
zero. Calendar dates are unique days, whereas counts are individual sessions.
Future records are not treated as completed days. Dedicated progress widgets
stay progress widgets even while the original configurable logger shows the
current set.

The existing private local widget bridge publishes bounded derived date
frames for the current and next seven days, not raw workout entries or
profile measurements. Updates occur when the app writes its snapshot and on
launcher periodic refresh (OS-controlled, approximately 30 minutes). Older
snapshots outside the prepared date window display “Open VITAL to refresh”
instead of presenting stale numbers as current. No subscription, external
services, or new permissions. Tap a progress card to open Stats.

## Evidence before Android packaging (22 December)
- 65 tests passed across data snapshots, widget layouts, launcher links and
  existing logger; 5 app integration tests passed, including actual
  start-workout picker sheet on the new widget link.
- Static XML/provider/ID contract passed for all five launcher entries, using
  `python scripts/qa/vital-widget-contract.py`. Preview PNGs are reproducible
  with `scripts/qa/vital-widget-preview-assets.py` (optional Pillow).
- The new Java provider and existing renderer/model classes compile against
  Android API 35 framework classes (Robolectric android-all, Java 21), with
  generated resource constants and unrelated Activity/action entry-point stubs.
  No actual Android APK or real launcher installation is asserted by this check.
- TypeScript and VITE_MOBILE=1 production web bundle passed.
- Final Gradle/AAPT build, full regression, same-key signing and actual launcher
  QA (all five previews and live cards, resize, empty/history, active workout,
  tap actions, midnight and in-place upgrade) remain required on the Mac.
