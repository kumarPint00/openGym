# VITAL 20074 – private AI on the phone

The approved 20073 Mac Qwen endpoint remains unchanged. Android now offers two extra explicit provider choices under **Settings → AI Coach → AI on this phone (no Mac)**. Both retain VITAL's existing consent, compact constrained workout prompt, deterministic movement/equipment/schedule/workload validation, daily limit, one repair at the plan-validation layer, and reviewed adoption. The rule-based offline profile planner remains available without a model. Nothing runs in the background automatically for the new providers. No paid service or cloud inference is introduced.

## Gemini Nano (Android system model)

* Private `-PvitalStable` Play-flavor APK only: Google's official ML Kit genai-prompt 1.0.0 Java Futures SDK. Other builds lack the optional plugin; API <26 never registers the SDK class, so the previous Android API24 minimum remains. The device needs a supported OEM/model with Android AICore, an initialized and installed shared model, and a locked bootloader. The phone's runtime check, not the app's handset guesses, is authoritative.
* Tap **Check Gemini Nano**. Only **available** permits **Use Gemini Nano on this phone**. A downloadable model requires an explicit checkbox and button; Android manages the model download. This can be large, so VITAL never automatically starts it. "Unavailable" keeps the offline planner and other AI providers accessible. There is no account/API key or cloud fallback for Nano.
* Native plugin checks available status again on every inference, permits one concurrent request, measures input tokens with the SDK and checks the current model's context limit, reserves token headroom, caps output to 1600, has a 120s native generation timeout and cancels abandoned jobs. No training data is passed for availability/download and no prompt/response logging. Plain JSON is validated by the existing VITAL validator; bad or invented exercise IDs are not adopted. Android's on-device usage quotas and context limits still apply.
* This is direct local text inference using the legitimate native platform SDK, not a simulated "AI" response. Real inference requires a supported Android device with its Nano model ready. No model was downloaded for this release and no real user's data was accessed.

Official documentation:
- [ML Kit Android direct model access](https://developers.google.com/ml-kit/genai/prompt/android/get-started)
- [Device support and on-device processing](https://developers.google.com/ml-kit/genai/)

## Optional llama.cpp on-device, without Mac

For phones not supporting Android AICore, an advanced alternative uses a separate, user-installed local runtime. Obtain Termux through its official source and install its main-repository package (`pkg install llama-cpp`); obtain a compatible and licensed GGUF model yourself, starting small. The app does not install extra applications or download models.

Run in Termux (use your own filename and random private password):

```sh
llama-server -m ~/model.gguf -c 8192 -t 4 --host 127.0.0.1 --port 8080 --api-key YOUR_LOCAL_KEY
```

Keep the local process active. The command uses loopback only: never bind to a public IP, and do not reuse a cloud API key. Choose the **Alternative • llama.cpp on this phone** setting, enter your local random key (16+ characters), **Test local phone server** (lists models), choose the local model, then **Use local phone model**. If the runner is stopped, the device is too slow, or the model cannot produce a safe validated plan, the user can select the existing offline planner. Model licensing/RAM and CPU speed depend on the phone and model. The user must trust the separate local process.

This transport uses the fixed origin `http://127.0.0.1:8080`, only its two expected OpenAI-compatible endpoints, disables redirects, rejects cloud-key-shaped values and stores the local key under a separate secure-store key. It never reads or sends the saved cloud-provider credential. The on-phone server is not a remote or public service.

Official references:
- [llama.cpp Android instructions](https://github.com/ggml-org/llama.cpp/blob/master/docs/android.md)
- [llama.cpp server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server)
- [Termux package](https://github.com/termux/termux-packages/tree/master/packages/llama-cpp)

## Verify

The native official SDK resolved and `./gradlew --no-daemon --max-workers=2 -PvitalStable -PvitalVersionCode=20074 :app:compilePlayReleaseJavaWithJavac :app:processPlayReleaseMainManifest` passed; merged manifest minSdk remains 24 and target 36. No standalone inference model was included in the APK. In targeted frontend regression, real store→localPlan→actual existing strict parser and plan validator→review→adopt with mocked Nano SDK output, unsupported native SDK, repeated bad result, distinct local server credential, tampered endpoint, timeout/cancel, and UI opt-in download behavior were exercised. Actual Nano inference and the local llama-server process on a real device remain physical acceptance tasks; the tests do not claim mock responses are real device output.

- Focused frontend: 7 suites, 129 passed, 1 existing opt-in real Mac test skipped. After the phone memory-cap change, reran 3 suites, 38 passed, 1 existing opt-in skipped. TypeScript and 29 locale-pack parity checks passed.
- Offline native duplicate-class check and release unit tests passed: 158 tests, 0 failures, 0 errors, 0 skips.
