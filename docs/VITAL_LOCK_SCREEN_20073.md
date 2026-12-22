# VITAL 20073: lock-screen workout continuity

## Android implementation

- All workout-card actions remain explicit, bound to the active workout ID and current set. The Android workout card and rest service share a single notification ID. Finish opens the workout's existing confirmation flow rather than silently ending it.
- Every countdown receives a random control generation. Pause/resume, plus/minus and skip intents are immutable and contain that generation in their identity. A tap from an old notification cannot change a replacement countdown. A stale action for a different workout is also rejected.
- A rest service writes its deadline, paused remainder, total, owner, generation and labels/accent to private preferences only on meaningful changes. An OS-restarted service restores a nonexpired or paused countdown; no per-second disk writes. Cancellation/end clears its snapshot. A previously dispatched alarm for a paused deadline is suppressed, and a finishing old alert does not remove a newer rest.
- Lock-screen actions persist the new card and the absolute rest snapshot event atomically before notifying the WebView. The workout screen drains these events even after page recreation; stale event IDs, workout IDs, sets and earlier-rest snapshots cannot change the next set. Recovery uses the actual remaining deadline and doesn't add a relative extension twice. Older initial WebView restores cannot replace an unacknowledged native rest change.
- The Android 16 workout rest card remains a single native standard progress template with explicit separated title/clock, paused title and three ordinary Android actions; no promoted-progress rails. On older Android, the existing four custom actions are equally sized instead of a fixed-width skip/spacer layout, preserving -15 s. Rest extensions cap the remainder at 15 minutes as in the app. Standalone timers retain their existing behavior.
- Private workout details and rest-over notifications use a generic public notification version when the Android lock-screen privacy setting hides sensitive content. The normal user-selected visibility settings remain under OS control. Tapping the card opens the active workout. Logging is an explicit tap; unwanted logs may be corrected in the full workout screen.

## iOS

The existing ActivityKit/LiveActivityIntent implementation remains in place. Rest Skip/Add actions now require matching entry/set identity rather than only workout ID. The Add action uses the same 15-minute bound and accurate progress total as Android. Widget views are marked privacy-sensitive. This Mac has Command Line Tools, not full Xcode or a connected iPhone: Swift syntax parsing is the available check, not a device build or execution claim.

## Verification

- Focused frontend: five files, 389 tests passing, including native pause/recovery, elapsed/skip and stale set/deadline replay, workout UI regressions.
- Native JVM regression includes exact state serialization, stale generation, timeout bounds/progress, and cancelled/paused alarm tests. See the consolidated release for final integrated counts.
- Swift syntax parser completed on edited files. Rendering and App Intent execution require full Xcode and an iOS device.

## Physical-device acceptance

1. Install the consolidated signed APK as an in-place upgrade. Start a synthetic three-set workout and confirm the notification shows the current load/set; background the app. Lock/unlock with the system's normal notification privacy settings; verify sensitive data is hidden when Android hides previews and no private values appear in the public card.
2. Log a set from the notification. Check that the same card changes into an accurate countdown. Pause it for at least a minute, then extend and resume; verify the displayed deadline and remaining time. Leave the page backgrounded throughout.
3. Return through the card, confirm the workout has exactly one new set and the same timer state. Repeat with skip. A fast double tap of a stale set action must not mark the next set.
4. For process recreation (not deliberate force-stop, which Android treats as a user stop), background the app during a long rest, recreate/relaunch its process, and verify the paused/deadline state resumes. Test a naturally elapsed rest: only one end alert and no resurrected clock.
5. Confirm on the target Samsung/ColorOS handset at the user's display scaling and system font size; verify action labels and one readable clock/one bar in both collapsed and expanded shades. OEM background restrictions, exact-alarm permission, Android's force-stop/reboot behavior, and lock-screen policy can constrain delivery. No physical OEM or Apple device is claimed tested here.
