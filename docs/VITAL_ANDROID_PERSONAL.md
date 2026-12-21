# VITAL Personal Android releases
The local Play-flavor release uses `com.kumarpint00.vital.personal` and the VITAL
launcher label. It coexists with the legacy runner-signed `com.kumarpint00.vital.test`;
it does not claim to replace the old package. This is a manually installed APK,
not a Google Play release or an automatic updater.

## Build and sign
Run the existing Android web bundle steps with the public VITAL client configuration,
restricting Capacitor sync to Android. Then run, from `frontend/android`:

    ./gradlew --no-daemon -PvitalStable -PvitalVersionCode=20061 :app:testPlayReleaseUnitTest :app:assemblePlayRelease

Use a version code greater than the last distributed build. Set `ANDROID_BUILD_TOOLS`
to an SDK Build Tools directory and `VITAL_SIGNING_DIR` to the owner's private Mac
signing directory. Run from the repository root:

    scripts/android/sign-vital-personal.sh frontend/android/app/build/outputs/apk/play/release/app-play-release-unsigned.apk 20061 /path/to/VITAL-Personal-20061.apk

The signing script checks the package, version, alignment and pinned certificate.
If the old key is unavailable, do not make a replacement under the same package ID:
it would strand existing installations. The keystore and password must never be
committed, uploaded with the APK, put in a shared folder, or logged. Keep an encrypted
owner-controlled backup of the signing directory. A watch build, if distributed, needs
the same stable package and signer; this is a phone release only.

## Move data without uninstalling
1. Finish any active workout in VITAL Test. Do not uninstall the old app.
2. In VITAL Test, go to Settings → Data and export training + wellness. Save the
   JSON somewhere outside the app's own storage. If using custom photos/videos,
   keep the separate media ZIP too.
3. In the new app, while still using a local profile, open Settings → Data →
   Restore training + wellness, choose the JSON and confirm. Use Import backup for
   the separate media ZIP, if needed. Read and resolve any partial-restore warning.
4. Compare the last workouts, routines, weights, wellness and any custom media
   before considering removing the old app. Keep both backup files.

An emulator test does not access the owner's phone, data or accounts.
