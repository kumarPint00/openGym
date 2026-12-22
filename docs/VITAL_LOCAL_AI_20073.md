# VITAL 20073 — local AI planner and Android USB inference

## What works
- Build my plan → review answers and generate with AI delegates actual exercise and per-day effort selection to the configured model. VITAL generates the schedule and deterministic dosage bounds from the selected days, goal, experience, gear, exclusion groups, recovery and time. The model sees synthetic/full intake preferences and allowed choices; it cannot invent IDs, duplicate a movement in one routine, add starting weights, change the selected days, or exceed the estimated session budget. Split-specific accessories and recovery days are enforced. The regular proposal/import approval still applies; no workouts or existing routines are changed by generation.
- The hybrid path solves the two previous failures (duplicate IDs and timing violation) by eliminating unconstrained degrees of freedom rather than discarding invalid movements silently. Reviewed ordinary exercises and explicitly permitted equipment are the candidate pool; the full searchable exercise library remains available for manual selection/editing. A transport or invalid plan failure still returns a real failure; the existing ₹0 deterministic planner is separate, not a pretend language-model fallback.
- A single repair is allowed for a malformed answer. No arbitrary exercise names, model-generated loads, model-driven writes or diagnosis. Preferences in free text guide the choices; structured movement exclusions are the enforceable hard restrictions. The estimated time includes warmup, transitions and rests, not a guaranteed training duration. The new constrained route applies to fresh VITAL profile-based plan creation; the existing general AI Coach and refine contract are preserved.

## Actual Qwen 3B acceptance
All inputs were synthetic adult profiles. Local Ollama at 127.0.0.1:11434, installed qwen2.5-coder:3b, temperature 0, 8192 context, 1024 token cap, 120s per attempt. Four profiles accepted on the first actual model response. Wall times include local inference while other development checks ran; seven-day inference also overlapped an existing QA server prefix warmup using the same model. No cloud calls, additional paid services, model downloads, removals or changes to Ollama network binding.

| Profile | Time | Actual result | Max estimated session |
|---|---:|---|---:|
| Beginner, bodyweight, reduced recovery, Monday | 9.969 s | 1/1 selected day, preferred kneeling push-up, easy | 20 min |
| Advanced, dumbbells, three selected weekdays | 28.219 s | 3/3 selected days, preferred alternating floor press, standard | 43 min |
| Advanced, full gym, six selected weekdays | 28.105 s | 6/6 selected days, preferred machine chest press/leg press, correct muscle-specific accessories, light technique day | 37 min |
| Advanced, reduced recovery, dumbbells, seven selected weekdays, pressing excluded | 42.927 s | 7/7 selected days, easy sessions, pressing excluded, light technique days | 17 min |

`node scripts/qa/vital-local-ai-provider.mjs` reproduces these tests. Optional single profile flags: `--one-day`, `--three-day`, `--six-day`, `--seven-day`. `VITAL_OLLAMA_MODEL` selects an already installed local model. Nine API tests passed, including 108 valid goal/time/gear/recovery/frequency combinations checked with both extreme valid choice values, hard exclusions, malformed output and repair, no off-equipment IDs, and no cloud alias calls. Focused Coach UI suite: 119/119 initial; added USB and redirect tests 44/44; phone entry-path suite 24 passed, one opt-in real-model test skipped by default.

## Physical Android without exposing the Mac's Ollama server
The regular offline personalized planner never needs a model, connection, account, or subscription. Genuine generative AI requires a reachable compatible inference service. A localhost-bound service on the Mac is not accessible simply because the phone is on the same Wi-Fi.

For the owner's trusted Android phone, a temporary USB debug bridge is sufficient. On the Mac use installed Android SDK platform-tools, authorize USB debugging on the phone, check `adb devices -l`, then explicitly select that device:
```
scripts/android/vital-ai-usb-bridge.sh connect DEVICE_SERIAL
```
Equivalent: `adb -s DEVICE_SERIAL reverse --no-rebind tcp:11434 tcp:11434`. VITAL → Build my plan → AI Coach → On my network → Connect Mac via USB. Test it → select an already-installed model (e.g. qwen2.5-coder:3b) → Save and use the Coach. Local endpoint is `http://127.0.0.1:11434/v1`. A saved cloud key is not sent, replaced or deleted; native redirects are refused for the Ollama request, and cloud aliases are refused on this endpoint.

The phone must remain connected to the trusted bridge while model inference runs. No LAN/public exposure, new server process, service fee or change to Ollama's launchd/storage is required. Explicit disconnect: `scripts/android/vital-ai-usb-bridge.sh disconnect DEVICE_SERIAL`. After validation, turn off USB debugging if not needed. A trusted self-hosted VITAL API that calls Ollama from the same Mac is another option if the owner explicitly configures an authenticated private connection. No personal data, device configuration or external endpoint has been used to establish this release's evidence. Physical Android USB validation needs the owner's authorized device; browser and phone application tests cannot establish its cable/permissions.
