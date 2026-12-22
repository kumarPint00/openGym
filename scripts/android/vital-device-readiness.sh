#!/usr/bin/env bash
# Read-only, explicitly selected device capability check. No health data,
# workout history, device identifiers, images, microphone or account access.
set -euo pipefail
if [[ $# != 1 ]]; then
  printf 'Usage: %s <authorized-Android-device-serial>\n' "$0" >&2; exit 2
fi
serial=$1
adb="${ADB:-${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb}"
if [[ ! -x "$adb" ]]; then adb=$(command -v adb || true); fi
[[ -x "$adb" ]] || { echo 'Android platform-tools adb is required.' >&2; exit 1; }
[[ $("$adb" -s "$serial" get-state) == device ]] || { echo 'Selected Android device is not authorized.' >&2; exit 1; }
shell() { "$adb" -s "$serial" shell "$@" | tr -d '\r'; }
package() { if [[ "$(shell pm path "$1" 2>/dev/null || true)" == package:* ]]; then printf 'present'; else printf 'not detected'; fi; }
features=$(shell pm list features)
has_feature() { if printf '%s\n' "$features" | grep -Fxq "feature:$1"; then printf 'present'; else printf 'not detected'; fi; }
version=$(shell dumpsys package com.kumarpint00.vital.personal | sed -nE 's/^[[:space:]]*versionCode=([0-9]+).*/\1/p' | head -1 || true)
printf 'Android API: %s\n' "$(shell getprop ro.build.version.sdk)"
printf 'VITAL Personal build: %s\n' "${version:-not installed}"
printf 'Camera: %s\n' "$(has_feature android.hardware.camera.any)"
printf 'Microphone: %s\n' "$(has_feature android.hardware.microphone)"
printf 'Watch form factor: %s\n' "$(has_feature android.hardware.type.watch)"
printf 'Google AICore package: %s\n' "$(package com.google.android.aicore)"
printf 'Samsung Health package: %s\n' "$(package com.sec.android.app.shealth)"
printf 'Galaxy Wearable package: %s\n' "$(package com.samsung.android.app.watchmanager)"
printf 'Health Connect app (may be built into system): %s\n' "$(package com.google.android.apps.healthdata)"
printf '%s\n' 'Hardware and package presence only. This does not establish permissions, pairing, model readiness, or successful inference/sensor/health-data tests.'
