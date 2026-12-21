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
