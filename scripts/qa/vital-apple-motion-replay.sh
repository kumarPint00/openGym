#!/usr/bin/env bash
# The Mac Command Line Tools can build WatchCore without Xcode/XCTest. Execute the exact
# focused XCTest fixture bodies against that compiled production module using fatal assertions.
# This validates pure Swift logic only, not the watchOS UI, sensor, permissions or hardware.
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
pkg="$repo/frontend/ios/App/WatchCore"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
pushd "$pkg" >/dev/null
swift build --jobs 2
bin="$(swift build --show-bin-path)"
if [[ ! -f "$bin/libWatchCore.a" ]]; then
  bin="$(dirname "$(find .build -name 'libWatchCore.a' -print -quit)")"
fi
[[ -f "$bin/libWatchCore.a" && -d "$bin/WatchCore.swiftmodule" ]] || { echo 'WatchCore debug module unavailable'; exit 1; }
source='Tests/WatchCoreTests/MotionRepCoreTests.swift'
sed -e 's/^import XCTest/import Foundation/' -e 's/: XCTestCase //' "$source" > "$tmp/main.swift"
cat >> "$tmp/main.swift" <<'SWIFT'
func XCTAssertEqual<T: Equatable>(_ actual:T,_ expected:T,file:StaticString=#filePath,line:UInt=#line) {
    precondition(actual == expected,"Expected \(expected), got \(actual)",file:file,line:line)
}
func XCTAssertNil<T>(_ actual:T?,file:StaticString=#filePath,line:UInt=#line) {
    precondition(actual == nil,"Expected nil, got \(String(describing:actual))",file:file,line:line)
}
func XCTUnwrap<T>(_ actual:T?,file:StaticString=#filePath,line:UInt=#line) throws -> T {
    guard let actual else { fatalError("Expected non-nil",file:file,line:line) };return actual
}
let fixtures=MotionRepCoreTests()
SWIFT
# Run every fixture, fail nonzero on any assertion. No XCTest-dependent product code.
while read -r name; do
  printf 'try fixtures.%s(); print("PASS %s")\n' "$name" "$name" >> "$tmp/main.swift"
done < <(sed -nE 's/^[[:space:]]*func (test[A-Za-z0-9_]+)\(\) throws ?\{.*/\1/p' "$source")
swiftc -I "$bin" "$tmp/main.swift" "$bin/libWatchCore.a" -o "$tmp/replay"
"$tmp/replay"
popd >/dev/null
