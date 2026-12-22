# VITAL current-set command (Android / browser)

Open an active workout with an unfinished supported set, then tap **Log set by command**. The app displays the exercise, set and weight unit. Example: `Log 17.5 kg 12 reps RPE 8` or `twenty pounds ten reps RIR two` on an lb-configured lift. For rep sets both weight and reps, and the matching unit, are required. Other modes require their explicit quantities and units. RPE (6–10) or RIR (0–10) is optional, using half steps. Ambiguous phrases, more than one set, disagreement among transcription alternatives, invalid numbers and wrong units are rejected. Only after review and explicit confirmation does a set get logged.

On a compatible Android 12+ phone with an available on-device English speech recognizer:
- **Listen for set command** captures one short utterance, then opens a review with manual confirmation or a separately initiated spoken confirm/cancel.
- **Hands-free: speak set, then confirm aloud** explicitly opts into two discrete captures. The first ends, the recognized values are shown for review, two seconds elapse, and a second bounded capture listens for exactly “confirm” or “cancel”. No further tap is required to log a reviewed set. If the second response is missing, unclear, or cancelled, nothing is logged; the review may be confirmed manually.
- Every capture is bounded at 12 seconds and stopped/destroyed on completion, error, cancel, app pause or destruction. No partial transcription, audio buffer processing, background capture, cloud/default speech fallback, or transcript persistence. Only the selected numeric fields enter the normal workout state; existing optional account sync, if enabled, follows the user's existing settings.

The device may have no usable on-device recognition service or English model. VITAL reports unavailable/denied/error and offers **typed command** review instead. Web/iOS/older Android get typed commands only. The input does not guess a weight unit, silently approve speech results or auto-log an unknown workout. Supported current-set commands include warm-ups, unilateral rows (explicit left/right), timed holds, weighted distance sets, cardio with duration and distance/speed, and planned drop/rest-pause sets. Paused/backfilled/edited workouts, active circuits and rest/hold/count-in are excluded. For a complex set that exceeds the bounded command length or capture time, use the regular logger. The target must still be the exact current open row at completion; a sync/watch/manual workout change invalidates it. Repeated/late actions cannot toggle an already logged row. Logging preserves later sets' planned weights and uses the existing workout completion/rest logic. An 8-second Undo restores the previous active workout snapshot only if the workout and rest identity remain unchanged; later changes block Undo.

## QA scope
- Focused grammar and target-binding tests; actual Workout view React tests for review, explicit confirmation, stale/duplicate command, hands-free two-stage confirmation, cancellation, ambiguous recognition and fallback; native bridge JS contract tests for unsupported platform, Android capability/denied permission, cancellation during permission, and local-only plugin selection.
- Browser acceptance at 390px with a synthetic routine: fallback → review without a write → confirm exactly one set and rest starts → reload retains saved set. No production data or network speech service used.
- Android compile verification on the Mac; no signing or deployment in this isolated change. **Physical Android microphone / recognition accuracy, installed language model, and device-specific behavior still require real-device validation.** No claim that Fit3 supports voice control, nor that non-Android speech recognition works.

## Additional 20072 examples
- Timed set: `17.5 kg 40 seconds RPE 8`
- Weighted distance: `17.5 kg 30 metres`
- Cardio: `20 minutes 2 km` or `20 minutes 6 km per hour` (matching configured units)
- Unilateral: `left 17.5 kg 12 reps RIR 2`, explicit side mandatory.
- Drop set with exactly one planned drop: `20 kg 10 reps drop 15 kg 6 reps`
- Rest-pause with exactly one planned burst: `20 kg 10 reps burst 3 reps rest 15 seconds` (total 13 reps).
