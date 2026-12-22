# VITAL Personal Android 20069

Source commit `9bcfd6e2`; package `com.kumarpint00.vital.personal`, versionName 1.4.7. Signed with the same verified owner certificate as 20068. APK SHA-256 `271f09a225bf797e23c7b206aba479eabad1041b90b7d93de92df6e0994748d3`.

## Changes
- Explore → Scan a machine reads English nameplates for 23 supported machine types entirely on device. Confirm the machine and exercise explicitly before viewing or adding it to a routine. Unknown labels and failed scans offer manual selection. No image upload, retention, model subscription or shape recognition.
- Android workout notification: stable set-specific actions, private notification and generic public version, rest controls, instructions for the OS notification/lock-screen settings. Does not bypass keyguard or the user's privacy choice.
- AAPT expands compressed `.gz` APK assets: Android now reads the uncompressed English OCR model, web uses gzip. Verified decompressed source and packaged bytes both hash to `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747`.

## Actual regression and acceptance results
- Full web run: 1,044/1,046 files, 12,004/12,006 tests passed. The two failures were caught in dev service-worker precache and scoped worker CSP assertions. After correction, focused rerun: 3/3 files, 13/13 tests including both failed cases. Final typecheck and Android bundle checks passed. No claim of a further full run after the correction.
- Offline OCR browser scenario passed at 390 and 1440 pixels (synthetic JPEG, first offline scan, explicit selection, saved routine, unsupported-label fallback). Initial accessible-label issue fixed. No third-party OCR requests.
- Native PlayRelease: 152/152 unit tests passed; build and signature verification successful. In-place installation from 20068 on isolated Android 16 emulator retained an active synthetic workout. Log set advanced from set 2 to rest for set 3, Pause froze the countdown, +15s moved 1:20→1:35, Skip resumed the workout. Notification record PRIVATE with generic PUBLIC version.
- Native scanner: original APK failed because the bundled gz suffix was removed by AAPT. Diagnostic retry identified asset load; package inspection confirmed model was present as `eng.traineddata`. Final APK recognized a synthetic LEG PRESS JPEG in Android photo picker and offered sled 45° leg press and wide press. No physical phone, camera feed or secure lock-screen interaction tested; device/OEM behavior requires owner validation. Emulator WebView logged tile memory limits and occasionally displayed rendering artifacts during navigation; not reproduced on the browser acceptance case.
- API/Wear code not changed. No paid services, old APK preserved, no production web promotion in this Android-specific release.
