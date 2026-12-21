#!/usr/bin/env bash
# Sign a pre-built VITAL personal release. Private key provisioning is intentionally separate.
set -euo pipefail
umask 077
if [ "$#" -ne 3 ]; then
  echo "Usage: sign-vital-personal.sh unsigned.apk versionCode output.apk" >&2
  exit 2
fi
apk=$1
version=$2
out=$3
: "${VITAL_SIGNING_DIR:?Set VITAL_SIGNING_DIR to the owner-only signing directory}"
: "${ANDROID_BUILD_TOOLS:?Point ANDROID_BUILD_TOOLS at Android SDK build-tools}"
[[ "$version" =~ ^[0-9]{5,9}$ ]] && ((version >= 20060))
[[ -f "$apk" && ! -e "$out" ]]
for file in signing.p12 password certificate.sha256; do
  [[ -s "$VITAL_SIGNING_DIR/$file" ]] || { echo "Missing signing material: $file. Do not generate a replacement key." >&2; exit 2; }
done
expected="$(cat "$VITAL_SIGNING_DIR/certificate.sha256")"
[[ "$expected" =~ ^[0-9a-f]{64}$ ]]
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
"$ANDROID_BUILD_TOOLS/aapt" dump badging "$apk" > "$tmp/badging"
grep -q "^package: name='com.kumarpint00.vital.personal' versionCode='$version'" "$tmp/badging"
"$ANDROID_BUILD_TOOLS/zipalign" -P 16 -f 4 "$apk" "$tmp/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$VITAL_SIGNING_DIR/signing.p12" \
  --ks-key-alias vital-personal --ks-pass "file:$VITAL_SIGNING_DIR/password" \
  --out "$tmp/signed.apk" "$tmp/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --print-certs "$tmp/signed.apk" > "$tmp/verification"
count="$(grep -c '^Signer #[0-9][0-9]* certificate SHA-256 digest:' "$tmp/verification")"
[[ "$count" = 1 ]]
actual="$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' "$tmp/verification")"
if [[ "$actual" != "$expected" ]]; then echo 'Signing certificate changed; refusing to release.' >&2; exit 2; fi
"$ANDROID_BUILD_TOOLS/zipalign" -c -P 16 4 "$tmp/signed.apk"
( set -o noclobber; cat "$tmp/signed.apk" > "$out" )
printf 'Verified %s, version %s, certificate %s\n' "$out" "$version" "$actual"
