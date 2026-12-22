# VITAL Personal 20068 — Android notification hotfix

22 December 2026. Native source commit: `7a656acb`. Package `com.kumarpint00.vital.personal`, version code 20068, existing signing certificate unchanged. SHA-256: `c9dfd72176e035ec4b8f1f89e571a25138a1beea151084806001b3ce8ac9bc93`.

The Android 16 foreground rest notification now uses a single explicit title (Rest · 0:40), a continuous system progress indicator, next-set details, and the original Pause/Resume, +15s, and Skip actions. It uses a regular ongoing notification during rest rather than requesting the OEM-specific promoted ProgressStyle; the workout card between sets and older Android custom timer path remain unchanged. The timer refreshes each visible second, including with the app in front, and resumes refresh on screen wake.

## Evidence

- Android 151/151 unit tests; seven targeted workout/rest frontend files, 110/110 tests. Play release assemble and signature verification passed.
- All 13,388 packaged web assets matched the previously tested 20067 build by CRC and size. No web redeployment, database change, or additional service.
- Android 16 API 36 isolated emulator: installed 20067, started a synthetic incline bench workout, reproduced segmented ProgressStyle, upgraded to 20068 via install -r and reopened the intact workout and active rest.
- New ordinary notification rendered correctly in light mode and dark mode at 1.2x font scale: explicit timer title, intact next-set text, one continuous progress track, all three actions. Dumpsys confirmed no promoted progress style and no separate chronometer.
- Notification control validation: paused at 0:47 and remained at 0:47; +15s changed it to 1:02; Resume counted to 1:00; Skip returned to the active workout notification; Log set produced the rest for set 3 of 3.
- The precise Samsung/OEM appearance remains for physical device confirmation. No user's phone or health records were accessed. Install over the existing personal build after finishing the workout; do not uninstall.

Earlier 20067 binary and Vercel production are retained. No paid service introduced.
