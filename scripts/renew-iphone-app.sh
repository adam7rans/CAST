#!/bin/bash
# Keeps CAST for iPhone working on a free Apple account, whose signing lasts
# 7 days. Run by the com.cast.iphone-renewal LaunchAgent (see
# install-iphone-renewal.mjs): when the signing has less than a day left, or
# has run out, it rebuilds the app from the copy in Application Support and
# installs it on the iPhone over the cable or Wi-Fi. Reinstalling keeps the
# app's recordings. `--force` renews now whatever the date.
set -u
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
BUNDLE=com.adam7rans.CASTRecorder
SRC="$HOME/Library/Application Support/CAST/ios"
PROFILES="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }
alert() {
  say "$1"
  osascript -e "display notification \"$1\" with title \"CAST for iPhone\"" >/dev/null 2>&1
}

# Seconds left on the newest signing profile for the app (negative once run out).
left() {
  local best=-999999999 f end secs
  for f in "$PROFILES"/*.mobileprovision; do
    [ -f "$f" ] || continue
    security cms -D -i "$f" 2>/dev/null | plutil -extract Name raw - 2>/dev/null | grep -q "$BUNDLE$" || continue
    end=$(security cms -D -i "$f" 2>/dev/null | plutil -extract ExpirationDate raw - 2>/dev/null) || continue
    secs=$(( $(date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$end" +%s) - $(date +%s) ))
    [ "$secs" -gt "$best" ] && best=$secs
  done
  echo "$best"
}

before=$(left)
if [ "${1:-}" != "--force" ] && [ "$before" -gt 86400 ]; then exit 0; fi
say "Signing has $((before / 3600)) hours left; renewing."

json=$(mktemp)
xcrun devicectl list devices --json-output "$json" >/dev/null 2>&1
device=$(python3 -c "
import json, sys
d = json.load(open(sys.argv[1]))['result']['devices']
ok = [x for x in d if x.get('hardwareProperties', {}).get('platform') == 'iOS'
      and x.get('hardwareProperties', {}).get('reality') == 'physical'
      and x.get('connectionProperties', {}).get('pairingState') == 'paired'
      and x.get('connectionProperties', {}).get('tunnelState') != 'unavailable']
print(ok[0]['hardwareProperties']['udid'] if ok else '')
" "$json" 2>/dev/null)
rm -f "$json"
if [ -z "$device" ]; then
  alert "Your iPhone isn't reachable, so CAST couldn't renew the app. Unlock it near this Mac or plug it in."
  exit 1
fi

build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
if ! xcodebuild -project "$SRC/CASTRecorder.xcodeproj" -scheme CASTRecorder -configuration Debug \
  -destination "id=$device" -derivedDataPath "$build" -allowProvisioningUpdates -quiet build; then
  alert "CAST couldn't rebuild the iPhone app. Open Xcode once and check you're signed in to your Apple account."
  exit 1
fi
after=$(left)
# Xcode often keeps a profile until it runs out. Reinstalling then would change
# nothing, so wait for the next run. Never replace the app while it is running
# (it may be recording); once the signing has run out it can't be.
if [ "${1:-}" != "--force" ] && [ "$before" -gt 0 ]; then
  if [ "$after" -le "$before" ]; then
    say "Xcode kept the current signing; will reinstall once it runs out."
    exit 0
  fi
  procs=$(mktemp)
  xcrun devicectl device info processes --device "$device" --json-output "$procs" >/dev/null 2>&1
  if grep -q 'CASTRecorder.app/CASTRecorder' "$procs"; then
    rm -f "$procs"
    say "CAST is open on the iPhone; will try again later."
    exit 0
  fi
  rm -f "$procs"
fi
if ! xcrun devicectl device install app --device "$device" "$build/Build/Products/Debug-iphoneos/CASTRecorder.app" >/dev/null; then
  alert "CAST couldn't install the renewed app. Unlock your iPhone near this Mac or plug it in."
  exit 1
fi
say "Renewed and installed on the iPhone; signing now has $((after / 3600)) hours left."
