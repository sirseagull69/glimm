#!/bin/bash
# Mac-Pakete aus den fertigen Apps in dist/ bauen (läuft auf dem macOS-Runner):
#   dist/Glimm-Mac.dmg                 Universal-App zum Installieren (Apple Silicon + Intel)
#   dist/Glimm-Mac-AppleSilicon.zip    für Auto-Updates auf Apple-Silicon-Macs
#   dist/Glimm-Mac-Intel.zip           für Auto-Updates auf Intel-Macs
#
# Signiert wird „ad hoc“ (ohne Apple-Entwicklerkonto). Das reicht, damit macOS die App
# überhaupt startet; beim ersten Öffnen fragt Gatekeeper trotzdem einmal nach (siehe README).
set -euo pipefail
cd "$(dirname "$0")/.."

node build/mac-universal.js

for app in dist/mac/Glimm.app dist/mac-arm64/Glimm.app dist/mac-universal/Glimm.app; do
  codesign --force --deep --sign - --timestamp=none "$app"
  codesign --verify --deep --strict "$app"
  echo "signiert: $app"
done

rm -f dist/Glimm-Mac.dmg dist/Glimm-Mac-AppleSilicon.zip dist/Glimm-Mac-Intel.zip
ditto -c -k --sequesterRsrc --keepParent dist/mac-arm64/Glimm.app dist/Glimm-Mac-AppleSilicon.zip
ditto -c -k --sequesterRsrc --keepParent dist/mac/Glimm.app dist/Glimm-Mac-Intel.zip

# DMG: Glimm.app und eine Verknüpfung zu „Programme“ zum Rüberziehen
stage=$(mktemp -d)
ditto dist/mac-universal/Glimm.app "$stage/Glimm.app"
ln -s /Applications "$stage/Programme"
hdiutil create -volname Glimm -srcfolder "$stage" -fs HFS+ -format UDZO -ov dist/Glimm-Mac.dmg
rm -rf "$stage"
ls -la dist/*.dmg dist/*.zip
