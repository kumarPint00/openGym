# VITAL 20074: voice and lock-screen acceptance

## Feature changes

- **Hands-free review**: after opt-in local speech capture, VITAL reads the exact reviewed set number, side, warm-up status, weight and expanded units, reps, duration/distance/speed, drop/burst details and effort in the selected English or Hindi capture language. Rest-pause activation reps are shown separately from total reps. If local text-to-speech fails, automatic second capture is prohibited: the draft stays on-screen and requires an explicit confirmation. Unsupported/ambiguous speech cannot log a set. Android's native permission status is shown without asking or capturing until an explicit user tap. Vendor locale tags are normalized without substituting US English for Indian English or another dialect. No speech-upload, network recognizer, background microphone or unrequested language download.
- **Workout notification diagnostics**: Settings → Live widget → Not showing up? now includes actual Android precise alarm and app background restriction flags where OS APIs provide them. Unknown stays absent, not false. Read-only; a settings link never changes the owner's OS policy. The description reflects the actual ordinary ongoing native notification, including on Android 16.
- **Rest actions**: Android and iOS relative Skip/Extend events carry the upcoming exercise and exact entry/set; the WebView rejects delayed taps targeting a different rest even if that timer is paused. Older queued events without these fields remain compatible. iOS rejects expired or invalid rest actions, and the classic Dynamic Island fallback masks sensitive exercise, weight, set, timer and control content alongside its existing glance privacy protection. Android absolute rest-state snapshots and stale-generation checks from 20073 are retained.

## Physical verification gates (not claimed passed)

Use a synthetic unsaved workout on the installed signed APK; keep existing workout history intact. No personal health data or voice recordings need be shared.

1. **Microphone**: open a command in a synthetic bench press set, confirm readiness before granting permission, deny one prompt then reopen from Android app settings and explicitly grant it. For each installed local language (en-US, en-IN, hi-IN), speak e.g. “20 kilograms 10 reps RIR 2”, “twenty kilos ten reps”, or “बीस किलो दस रेप्स आर आई आर दो”; review the exact numbers, test a correction, confirm and check only the intended set was logged. Repeat when background noise is present and airplane mode is on to verify actual on-device speech. If local TTS is unavailable, verify it does not reopen the mic by itself. Missing device language packs and Android SpeechRecognizer implementation are external prerequisites; VITAL never downloads a pack automatically.
2. **Background notification**: start a separate three-set test session. Background the app then lock the device; test both hidden-sensitive and visible notification privacy modes. Check the collapsed/expanded layout at the actual phone's display/font size; log set #1, pause, extend +15s, resume, and skip. Check countdown and next set update on the same card, no duplicate logs or second progress bar, then open from notification and verify exactly one set was logged. Try the older notification action after the set changes: no change should occur. Leave rest running until its natural end and confirm one alert. Return to settings diagnostics to understand any OEM restrictions rather than bypassing them. Android's actual lock-screen policy and battery behavior require the physical phone.
3. **iOS**: full Xcode and a physical compatible iOS 17+ iPhone are required to build/sign/install and verify Live Activity delivery, lock-screen privacy, idle/background actions and exact-set guard. This Mac has Command Line Tools only; Swift source syntax parsing and the shared replay tests are not an iOS build or runtime test.

No additional paid services or subscriptions, and no release signing or personal-device changes made by this workstream.

## Workstream verification (2026-12-22)

- Final frontend focused run: six test files, 166 tests passed, zero failed. Includes the workout's actual React sheet, bilingual spoken review, manual fallback after failed TTS, voice grammar/bridge, live status UI, queued rest events and absolute native rest recovery.
- Android app native compilation plus focused JVM tests: 40 passed (17 countdown, 21 workout card, two speech-language normalization), zero failures/skips. Gradle offline build succeeded.
- 29 locale packs / 6,073 common keys pass parity; new Hindi troubleshooting copy has explicit English fallback elsewhere.
- Swift frontend syntax parse passed both edited Swift files; no full Xcode SDK or physical iOS execution.
