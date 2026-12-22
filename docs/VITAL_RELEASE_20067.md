# VITAL Personal 20067 — consolidated ₹0 release
22 December 2026. Tested application source: `117b685cd9152a6375fe89654640c36f7f4c6006`.
Android package: `com.kumarpint00.vital.personal`, version code 20067; existing signer preserved.
APK SHA-256: `d2fec855ec8288aa6dd90b74d331db8341f43ad25fd085f328b9264811f6bc54`.

## Final validation
| Gate | Result |
| --- | --- |
| Frontend full suite | 11,998 / 11,998 (1,045 files) |
| API full suite | 1,181 / 1,181 |
| Android phone unit tests | 148 / 148 |
| Wear OS unit tests | 228 / 228 |
| Total automated unit/regression tests | 13,555 / 13,555 |
| TypeScript, native localization, Android bundle/media check | Pass |
| Local browser | 375px & 1280px workout-to-progress flow; fresh-profile backup restore passed |
| Protected Vercel staging | 390px & 1280px workout-to-progress flow passed |
| Native emulator | Signed in-place 20066 → 20067 upgrade retained 2 synthetic workouts (588 kg) |
| Owner's previous 20066 real-device testing | Owner reported phone upgrade, Galaxy Fit3 integration, and data import completed. No owner's health records were accessed. |

The first full suite exposed 12 failures. Affected fixtures were repaired (header contract, router mock), the seasonal calendar row was made discoverable while disabled, and three Lithuanian plural entries were added. 377 affected tests and a complete 11,998-test rerun passed. Device upgrade checks used only the QA emulator; its System UI briefly stalled after cold start but recovered. The APK uses the same package and signing certificate as 20066, and no uninstall is required.

## Scope and limitations
The release contains local profile-based plans, scheduling and one-time workouts, exercise visuals, navigation and responsive progress charts, personal challenges, recovery estimates, data import/export/backup, and optional private sync, routine sharing, accountability and coaching for compatible self-hosted instances. The existing hosted Vercel app is a static/guest-mode edition, with its configured optional wellness cloud integration; no new paid or hosted backend was provisioned. Self-hosted features require a configured compatible server. The Galaxy Fit3 does not run Wear OS; compatible physical Wear OS pairing remains unverified. The companion is not a Fit3 APK. Apple Watch pairing, Garmin/Strava interoperability, public social network and paid marketplace are not claimed. The existing data, domains and prior Android APKs are retained. No Google Play publication, automatic native update, paid subscription or external communication is included.

## Live deployment and rollback
Vercel project `vital` production domain: https://vital-plum.vercel.app/.
Production deployment `dpl_4CwPLDFn1XzGxzN2jxj3PFsLmfwM` is READY and the
production alias was verified to point at it. Git provenance is the exact tested
source commit above. Post-deployment Chromium checks passed at 390px and 1280px
(Home → Explore → plan → workout set → finish → You → Library). HTTP image and
video samples both served 200 with correct WebP and MP4 MIME types. The previous
production deployment `dpl_CGio3aZvx9EwdcsyRwswhMfsqzmS` is retained for rollback.
This documentation-only follow-up commit does not alter the tested app source.
