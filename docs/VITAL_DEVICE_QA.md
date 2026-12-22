# VITAL device compatibility checks

The hosted VITAL app does not provide the native mobile health and watch bridges. An Android phone with the VITAL build and an Apple phone with the corresponding iOS build are separate test targets.

## Android phone and Wear OS

- A VITAL phone/watch pair must be built with `-PvitalBuild`, with matching variants and signing certificates. A VITAL debug pair should both be `com.kumarpint00.vital.test`; upstream openGym stays `ch.duartesantos.opengym.test`. Do not install the watch APK on a phone.
- Inspect both compiled packages and signing certificates before pairing. A clean debug build cannot necessarily update a previously installed build; use dedicated test devices/profiles and preserve the owner's existing app and data. Do not recommend an uninstall as part of verification.
- With the phone and watch paired, start a synthetic workout, observe it on the watch, log one set with the watch offline, reconnect, and verify that it arrives exactly once on the phone. Confirm that ending the workout and the rest countdown survive reopening both apps.
- On a test phone with Health Connect available, verify that declining permissions does not block workout logging. After granting workout-write access, finish one synthetic workout, check that one record is created, and repeat after reopening the app to check for duplicates. Revoke access and verify that logging still works without further health writes.

## iPhone and Apple Watch

The upstream iOS bundle identity and entitlements are unchanged; a separately provisioned VITAL iOS app with HealthKit and its matching watch companion has not been produced here. Run the host-side WatchCore suite for pure logic; this is not an entitlement or pairing test. Device acceptance needs a correctly signed iOS/watch pair, a paired iPhone and Apple Watch, and explicit permissions on a test account/device. Repeat the permission-denial, finish-once, offline-log/reconnect, and rest-countdown scenarios above before claiming native parity.

Do not import personal health data, change real-device settings, or enable background sync merely to run a release check.

## Private VITAL Personal acceptance (existing owner installation)
The separate watch-only QA package must be built with
`-PvitalStable -PvitalVersionCode=20065` to match phone package
`com.kumarpint00.vital.personal` and its owner-held signing certificate.
Native package versions are deliberately different: phone **20065**, watch
**10065**. The watch package declares the watch feature and must never be
installed on the phone. Do not pair a legacy VITAL Test APK with this pair.

Before installing anything on a real device, confirm the device model and
authorisation, confirm which VITAL package is already installed, and export a
combined training, wellness and media backup if there is any data worth
keeping. Compare package and signer; stop at a mismatch. Never uninstall,
force a downgrade, or reset either device for this test.

With the watch already paired through the phone's manufacturer companion app:
1. Install only the matching private test pair after owner approval: use an
   in-place phone upgrade and the watch-only file on the identified Wear
   device. Confirm the owner's existing history and saved routines are intact.
2. Open both apps. In VITAL's Wear OS settings confirm the watch is in reach,
   then start a short synthetic workout. The active session and rest
   countdown should appear on the watch. Mark one set; record an offline
   set, reconnect and confirm each set appears once. Finish and reopen both
   apps; confirm the workout appears once and no stale active session returns.
3. With separate approval for Health Connect, deny access first; normal
   workout logging must work. Then grant only needed write access for a
   synthetic session. Verify exactly one workout record and no duplicate
   after reopening. Revoke temporary permissions when finished.
4. Disable temporary USB/wireless debugging when done. No real personal
   health entries should be read or changed to prove the test.

The emulator verified the phone upgrade, offline builder and archive
round-trip. Simulations and build checks are not evidence of a physical
Wearable Data Layer connection or Health Connect write.

The matching signed QA watch-only package was assembled and verified locally (228 Wear unit tests, no failures). Package ID and certificate matched the QA phone package. Actual pairing and Health Connect are not yet verified.

### 20066 phone UI regression (22 December)
A real phone report showed a title squeezed into vertical letters, oversized
controls, and intrusive seasonal snow. Header-action width is now intrinsic
and wraps before collapsing the title. Progress-period and trend controls use
equal-width compact targets; saved library controls wrap. Christmas is off
unless previously explicitly enabled or enabled in Settings.
- Hosted Chromium: 40 route/viewport checks (320, 360, 390, 412, 768, 1440 CSS
  pixels plus largest text at 320 and 390); no title/action overlap, horizontal
  overflow or collapsed headers. Library and progress controls were clicked
  and updated correctly. Reproduce with frontend/scripts/vital-responsive-qa.cjs
  against a local hosted production bundle and an existing Playwright installation.
- 97 targeted frontend tests passed, including explicit Christmas opt-in/out.
- Android bundle/media check and offline Gradle build/unit regression passed.
- Signed 20066 updated 20064 in place on isolated Android 35 QA emulator.
  Visual inspection confirmed the corrected Library and You screens and the
  existing synthetic plan and 2 workouts (588 kg total). The emulator briefly
  displayed a system UI ANR during cold startup; the app opened afterward.
- The owner has Galaxy Fit3 (FreeRTOS, no third-party APK support). The wearer
  can validate the phone's supported Samsung Health/Health Connect path instead.
  Direct Wear OS hardware pairing still requires a compatible device. No real
  phone or health data was accessed; no production update was published.
