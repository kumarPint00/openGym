# VITAL Personal 20072 — full checklist acceptance ledger

One integrated private release candidate. Zero additional mandatory subscriptions, no paid AI, no uploaded personal test data, no production-domain migration. Existing logger, model/service installations, data, and signing identity are preserved. This ledger is deliberately not a claim of 43 fully validated features. `Implemented` means an existing or new product path with test evidence; `Conditional` means full acceptance depends on hardware, credentials, content or further verification. `Excluded` follows the owner's no-monetization decision.

| # | Requirement | Status and evidence / remaining boundary |
|---:|---|---|
| 1 | Multimodal set logging | Implemented: reps/weight/time/cardio/distance and existing hybrid tracking, retained in native logger. |
| 2 | All set types | Implemented: ordinary, warm-up, failure, drop, superset, giant sets and timed/intensifier modes; preserve existing controls. |
| 3 | RPE/RIR per set | Implemented with effort display, logging and progression gates. |
| 4 | Previous performance autofill | Implemented, previous set/routine references and previous weight/reps retained. |
| 5 | Auto-progression | Implemented: nine weighted policies now honor explicitly configured effort/reserve thresholds; protected training-max/AMRAP semantics. |
| 6 | Mesocycle autoregulation | Implemented: multi-muscle 3–8-week blocks, landmarks, pump/soreness/joint discomfort reviews, overlap-aware dated volume adjustment, preview/undo. Foreground, opt-in. |
| 7 | Smart rest timers | Implemented, native notification controls retained; earbuds/OEM behavior needs physical QA. |
| 8 | Warm-up and plate calculators | Implemented, existing calculators retained. |
| 9 | Per-exercise weight units | Implemented, retained kg/lb and per-exercise handling. |
| 10 | Hands-free logging | Conditional: expanded grammar for timed/cardio/unilateral/rest-pause/set/effort, explicit confirmation and guarded undo; real speech/language support depends on Android speech stack. |
| 11 | Lock-screen and Live Activities | Conditional: Android controls previously tested on emulator; iOS Live Activities and OEM verification require physical devices. |
| 12 | Offline-first | Implemented for training, existing local persistence, explicit private training sync; full wellness journal now opt-in two-way with durable common revision, conflict review, deletion protection, reconnect and storage-failure tests. No sync without pairing and consent. |
| 13 | 5,000+ video exercise library | Conditional: 5,632 canonical searchable records, 5,445 classified movement patterns, 4,996 mechanics resolved (1,996 N/A), 187 movement unknown and 636 unresolved mechanics; review queue documents original source ambiguity. Existing media retained; do not infer every record has a distinct verified video. 100 guidance movements and earlier 167 media mappings checked, not individually verified 5,632 videos. |
| 14 | Custom exercise builder | Implemented: existing custom exercises/metrics, new private editable per-ID annotation and sync. |
| 15 | Equipment profiles and auto-swap | Implemented: profile-based all-routine adaptation preview with slot alternatives, unresolved list, explicit apply/undo, history protected. |
| 16 | Unlimited routines/folders | Implemented: existing saved routines and organizing/importing retained. |
| 17 | Structured programmes | Implemented: 24 original starter templates across hypertrophy, strength/5×5, powerlifting, weightlifting technique and conditioning. Advanced technique practice not a replacement for coaching. |
| 18 | Unified training calendar | Implemented: dated plans, completion, rest, move/skip, delayed start preserved. |
| 19 | Form-check video vault | Implemented: existing private set media and local backup retained; no external automatic upload. |
| 20 | AI bar-path and velocity | Conditional: live camera/manual calibration and review, tracking and confidence, timestamp-driven projected speed, synthetic Chromium 2-rep trace and recorded fallback. Physical calibration/accuracy not established, not a validated clinical measure. Machine scan is native label OCR; shape classifier remains unshipped without verified licensed dataset and unknown rejection. |
| 21 | PR and estimated 1RM | Implemented, existing PR/estimated strength history retained. |
| 22 | Multi-horizon progress charts | Implemented: workout duration/volume/strength comparisons, exercise history, 7/28/365/all-time wellness overlay. |
| 23 | Muscle split radar and landmarks | Implemented: weekly weighted muscle volume vs personal configured landmarks with prior-period review. |
| 24 | Muscle recovery heatmap | Implemented: existing 2D recovery estimates; model estimate, not measured recovery. |
| 25 | Deload and plateau detector | Implemented: progression/plateau and recovery review, opt-in fatigue-aware mesocycle rules. |
| 26 | Automated recaps | Implemented: existing weekly/monthly/yearly progress recaps retained. |
| 27 | Strength standards and rankings | Implemented: age/bodyweight/category/lift cohorts from actual CC0 OpenPowerlifting results (627,409 eligible recorded rows, 246 well-supported cohorts); comparison only to recorded competitors, not whole population, unknown when cohort insufficient. |
| 28 | Body metrics and progress photos | Implemented, local private measures and media retained. |
| 29 | Nutrition and sleep overlay | Conditional: local wellness and native Health Connect/Apple Health nutrition totals, manual precedence, completeness and correlation; no data access absent device capability/consent; Apple runtime unverified. |
| 30 | Web companion | Implemented: existing full browser client (local/synced); production remains unchanged until authorized. |
| 31 | Natural-language AI plan generator | Conditional: full editable advanced 1–7-day profile, gear, health/lifestyle/preferences, local deterministic alternative, explicit compatible local model request, retrieved candidate IDs and strict schedule/equipment/safety validation with one repair and review before saving. Actual 3B/7B full-profile local jobs timed out despite a successful small Ollama probe; not claiming successful real model generation. |
| 32 | Read-only AI assistant connector | Implemented: MCP explicit read-only scope, no write tools registered; compatible local or authenticated private instance. |
| 33 | Standalone calculators | Implemented: existing 1RM, strength comparison and web tools retained. |
| 34 | Watch applications | Conditional: compatible Wear OS native app and existing Apple Watch source; actual matching Android/Wear unit tests, no physical Apple Watch verification. Galaxy Fit3 is not Wear OS and cannot install the Wear APK; use Samsung Health → Health Connect where available. |
| 35 | Watch auto-rep | Conditional: opt-in Wear accelerometer calibration, candidate estimates and manual correction with synthetic replay native tests; Fit3 and physical accuracy not demonstrated. |
| 36 | Health platform sync | Conditional: existing Apple Health/Health Connect, Fitbit own-account OAuth scoped imports/workout uploads, Strava scoped pull and prior outbound, Garmin official Personal API read-only; optional foreground auto-refresh, 7-day bounded pull and 6-hour durable throttling. Real user credentials not used, partner Garmin write access not granted. |
| 37 | Universal import/export | Conditional: legacy and mapped CSV, explicit reviewed same-date distinct workout import, dedupe, combined local JSON/ZIP backup with media; real export specimen from each vendor still unverified. |
| 38 | Social feed and routine sharing | Implemented on explicitly enabled self-hosted instance: opt-in scoped public/private profiles, follow consent, activity, routine sharing, privacy/blocking; not globally deployed. |
| 39 | Live workout rooms | Implemented on private instance: explicitly opt in to minimal completed/total rows, automatic foreground updates, expiring lease and pause withdrawal; tested real synthetic workout. |
| 40 | Messaging/challenges/leaderboard | Implemented on private instance: mutual message consent, bounded group challenges, badges and rankings, blocking, opt-in, three-browser accounts tested; not worldwide public moderation infrastructure. |
| 41 | Coach and trainer portal/marketplace | Implemented on opt-in private server: programme selection, multiweek block assignment/approval, RPE/progression, adherence flags and reports; free routine programme sharing, not paid marketplace. |
| 42 | Multilingual, ad-free | Implemented: existing packs retained, fallback and Hindi support for new settings; remaining new strings may use English fallback. No ads. |
| 43 | Flexible monetization | Excluded as instructed; no paid tier, subscription, UPI checkout or marketplace billing. |

## Evidence checkpoint (15:28 IST, 22 Dec; candidate, not delivered)

- First integrated API: 1,196 tests / 1,195 pass; the one issue was missing vendor OpenAPI entries. Updated vendor and social module route inventory; 53/54 final focused API tests pass, inventory failure corrected and independently rerun 4/4. 220/220 MCP tests passed.
- First native integrated Android 152/152, Wear OS 231/231. Final native build and regression underway. TypeScript and native localization validation passed. Final focused UI 67/67, earlier three contention-related tests independently passed, Garmin settings and expanded programme count now tested; full frontend sweep still running.
- Consult VITAL_MESOCYCLE_20072.md, VITAL_CATALOGUE_V3.md, VITAL_MOTION_REPS.md, VITAL_SOCIAL.md, INTEGRATIONS.md, VITAL_MACHINE_SHAPE_FEASIBILITY.md, prior 20071 release and QA scripts for concrete evidence. Live model comparison is deliberately not synthetic hand-written model output. Authentication and vendor policies are opt-in; no actual external posts.
- Final signing and upgrade validation will be appended after actual verification.
