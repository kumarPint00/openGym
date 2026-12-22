#!/usr/bin/env bash
# Explicit, one-device USB bridge to a Mac's localhost-only Ollama.
# It does not start a listener on the Mac network or install an Android app.
set -euo pipefail
if [[ $# != 2 || ( "$1" != "connect" && "$1" != "disconnect" ) ]]; then
  echo "Usage: $0 connect|disconnect <authorized-Android-device-serial>" >&2; exit 2
fi
action=$1; serial=$2
adb="${ADB:-${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb}"
if [[ ! -x "$adb" ]]; then adb=$(command -v adb || true); fi
[[ -x "$adb" ]] || { echo "Android platform-tools adb is required." >&2; exit 1; }
[[ $("$adb" -s "$serial" get-state) == device ]] || { echo "Selected device is not authorized." >&2; exit 1; }
existing=$("$adb" -s "$serial" reverse --list | awk '$2=="tcp:11434" || $1=="tcp:11434" {print $NF}')
if [[ -n "$existing" && "$existing" != "tcp:11434" ]]; then
  echo "Port 11434 already has a different reverse mapping. Leaving it unchanged." >&2; exit 1
fi
if [[ "$action" == connect ]]; then
  curl --noproxy '*' --fail --silent --show-error --max-time 5 http://127.0.0.1:11434/api/tags >/dev/null
  if [[ -z "$existing" ]]; then "$adb" -s "$serial" reverse --no-rebind tcp:11434 tcp:11434; fi
  "$adb" -s "$serial" reverse --list
  echo "VITAL Coach → On my network → Connect Mac via USB → Test it → choose a local Qwen model."
else
  if [[ "$existing" == "tcp:11434" ]]; then "$adb" -s "$serial" reverse --remove tcp:11434; fi
  echo "Selected USB mapping removed. Ollama and its models remain untouched."
fi
