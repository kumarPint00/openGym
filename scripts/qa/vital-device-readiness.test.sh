#!/usr/bin/env bash
# Isolated stub verifies tool only queries allowlisted readiness metadata.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/adb" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ $1 == -s && $2 == selected-device ]] || exit 88
shift 2
case "$*" in
  'get-state') echo device;;
  'shell pm list features') printf 'feature:android.hardware.camera.any\r\nfeature:android.hardware.microphone\r\n';;
  'shell dumpsys package com.kumarpint00.vital.personal') echo '    versionCode=20074 minSdk=26 targetSdk=36';;
  'shell getprop ro.build.version.sdk') echo 36;;
  'shell pm path com.sec.android.app.shealth'|'shell pm path com.google.android.aicore') echo package:/example.apk;;
  'shell pm path com.samsung.android.app.watchmanager'|'shell pm path com.google.android.apps.healthdata') :;;
  *) exit 89;;
esac
STUB
chmod +x "$tmp/adb"
result=$(ADB="$tmp/adb" "$root/scripts/android/vital-device-readiness.sh" selected-device)
for expected in 'Android API: 36' 'VITAL Personal build: 20074' 'Camera: present' 'Microphone: present' 'Watch form factor: not detected' 'Google AICore package: present' 'Samsung Health package: present' 'Galaxy Wearable package: not detected' 'Health Connect app (may be built into system): not detected' 'does not establish permissions'; do grep -Fq "$expected" <<< "$result" || { echo "Missing $expected" >&2; exit 1; }; done
if grep -Fq selected-device <<< "$result"; then echo 'Device identifier leaked' >&2; exit 1; fi
if ADB="$tmp/adb" "$root/scripts/android/vital-device-readiness.sh" wrong-device >/dev/null 2>&1; then echo 'Unauthorized device accepted' >&2; exit 1; fi
echo 'Device readiness contract PASS (synthetic ADB; no real device accessed)'
