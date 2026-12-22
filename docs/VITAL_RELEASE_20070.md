# VITAL Personal 20070 — consolidated gap-closure test release

22 December 2026. App source `bab113fd`; Android package `com.kumarpint00.vital.personal`, versionName 1.4.7, versionCode 20070. Pinned owner signing certificate unchanged. APK SHA-256: `a48b38e23769db95dd1ca0e993239f792205805a53d8ee637841c8d169148e5d`. Retains 20069 and the existing Vercel production deployment. No mandatory subscription, new paid dependency, public social deployment, data deletion or automated external communications.

## Delivered and remaining scope
The owner supplied 43 requirements spanning several fitness competitors (16 covered, 22 partial, 4 missing, 1 intentionally excluded in 20069). The following addresses the remaining 26 software requirements where feasible; **not a claim of complete competitor parity**.

| Previously partial/missing | 20070 outcome / remaining limitation |
| --- | --- |
| Hybrid load logging | Dimensionally separate kg·m and kg·s exposures, no mixing with kg-rep volume. |
| Effort-based progression | Explicit opt-in RIR/RPE gate for ordinary weighted progression. Advanced policies retain their own behavior. |
| Mesocycle auto-regulation | Private post-workout ratings and review with confirmed, undoable seven-day volume reductions; no unsafe automatic plan edits or automated increases. |
| Voice logging | Android on-device speech where supported, explicit two-stage confirmation; typed fallback for unsupported OS. Physical microphone accuracy unverified; ordinary rep sets only. |
| Lock screen | 20069 Android notification actions retained; 20070 confirmed command logging triggers the same private rest notification. OEM keyguard and iOS physical testing pending. |
| Offline-first | Existing local data persists; compatible self-hosted training sync and explicit wellness transfer remain. No automatic cross-service sync or paid cloud. |
| Exercise filters | Primary/secondary muscle metadata for all 5,632, reviewed movement tags 158 and mechanics tags 89; other movements explicitly unclassified, not guessed. |
| Custom exercises | Reps, timed and distance defaults, preserves historical records. |
| Equipment | Availability-aware reviewed substitutions with safe reset of loads; user confirmation rather than silent swaps. |
| Programmes | Three original specialist programmes, powerlifting, experienced Olympic technique and functional conditioning, preview-gated. Not an exhaustive competitive programme library. |
| Camera bar path | Private selected-video analysis; manual marking + deterministic tracking, reviewed calibration and frame timestamps for projected velocity and tempo. Not medical diagnosis, live pose estimation, verified rep count or robust 3D motion capture. |
| Muscle landmarks | Accessible radar and detailed weekly volume table. |
| Deload / plateau | Gated suggestions and fatigue review, explicit preview/undo, not autonomously changing training. |
| Strength rankings | Reference level calculator; population percentiles not invented or claimed. |
| Nutrition/sleep | Local overlay with explicit missing-data handling; underlying real-device/vendor syncing remains to be confirmed. |
| Natural language plans | Local deterministic English text prefill and full editable preview; existing optional AI coach requires user-configured provider. Not unrestricted generative AI. |
| Read-only AI connector | Explicit `OPENGYM_MCP_READ_ONLY=1` intersects scope and never registers writes. Local/self-hosted config required; no connector automatically registered. |
| Standalone calculators | Guest calculator routes for 1RM and strength references; current production Vercel not promoted. |
| Apple Watch / Wear OS | Existing code unchanged. Physical pairing not verified. Fit3 is not Wear OS. |
| Watch auto-rep counting | Not implemented: Fit3 integration does not expose raw motion stream; compatible physical watch + evaluation required. |
| Health platform sync | Health Connect owner-confirmed on earlier build; actual Apple Health/Garmin/Fitbit/Strava interoperability still unverified. |
| Universal importer | Explicit custom CSV mapping of supported columns, units, date order/preview and duplicate protection. No arbitrary proprietary data format guarantee. |
| Social sharing | Private consented partner-feed snapshots, opt-in self-hosted only, no public follow network. |
| Live workout rooms | Bilateral invitation-only rooms, explicit minimal aggregate, expiry and revoke; compatible self-hosted server only. |
| Challenges / leaderboards | Private seven-day challenge ranking and preset cheers; no free-text DM/group leaderboard. |
| Trainer portal | Existing consented coaching dashboard with planned/completed/adherence flags retained; no paid marketplace or unrestricted access. |

Monetization intentionally excluded. Private connected extensions require `VITAL_ACCOUNTABILITY=1` AND `VITAL_CONNECTED=1` and a compatible self-hosted server. They default off; static Vercel guest app does not provide server functionality. No real users or other people's messages were accessed or sent during QA.

## Evidence
- UI/logic integration: full frontend sweep 1,057 files / 12,080 tests, 12,073 passed and seven failures across three files. Fixed the missing searchable Settings row, registered the intended Hindi/English locale fallback, and moved three reviewed Brazilian Portuguese translations into explicit overrides (kept original inheritance fingerprint). Final corrected source targeted rerun 65/65 across all three failed files; all originally failed cases now pass. Final typecheck, native localization, and Android bundle check passed. No claim that a second whole 12,080-test run was performed after these limited corrections.
- Full API 1,184/1,184 and full MCP 220/220; native PlayRelease 152/152. Wear OS code unchanged from prior build (228 unit tests earlier, no new physical test).
- Integrated browser checks at mobile and desktop widths: mapped CSV explicit preview/import/reload, analytics and separate exposures, accessible muscle radar/table, nutrition/sleep overlay, standalone calculators, catalogue filters and preview-gated programmes, equipment substitutions, reviewed weekly set-volume change and undo. Actual workout command fallback logged exactly one current row and persisted after reload at 390px. Actual offline synthetic video 390px and 1440px: 31 accepted points, calibrated 45 cm vertical range and 0.30 m/s mean movement phase speed (known fixture). Integrated two-account private API/browser workflow at 390px and 1440px: room, aggregate, preset encouragements, withdrawal, finished-workout feed and ranking/block. Synthetic data only.
- Signed package 20069→20070 installed over existing test app on isolated Android 16 emulator, no uninstall. Boot-time Android System UI stalled temporarily under concurrent test load and recovered. Existing synthetic workout retained 2 sets, 50 kg; command sheet reviewed 17.5 kg × 12 reps, RPE 8 before confirming the third set; actual signed app triggered normal private rest countdown for the next exercise, with Pause/+15s/Skip. Emulator had no available on-device speech recognition; typed fallback verified. No physical Android microphone, OEM lock-screen or actual camera clip accuracy verified. Earlier offline OCR model bytes still packaged, decompressed SHA256 matches 20069 `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747`.
- Source and local QA scripts: `docs/VITAL_BAR_PATH.md`, `docs/VITAL_ANALYTICS_V2.md`, `docs/VITAL_VOICE_SET.md`, `docs/VITAL_EFFORT_VOLUME_REVIEW.md`, `docs/VITAL_CATALOGUE_V2.md`, `docs/VITAL_ACCOUNTABILITY.md`, `scripts/qa/vital-{mapped-csv,analytics,catalogue-v2,bar-path,voice-set,training-review,private-sessions}.cjs`.

Owner validation: install over VITAL 20069, do not uninstall. Confirm the app opens, try the command logger on a physical Android device with supported on-device English speech, compare results against the workout history, try video review against a known calibration object. The existing production site is not changed; no store release. Prior APK retained for recovery planning; Android downgrades do not generally install over a newer version. No user-data deletion is recommended.
