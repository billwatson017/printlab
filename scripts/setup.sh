#!/bin/sh
# One-time setup: npm install, then check for Anycubic Slicer Next (used for slicing and
# for sending prints to the Kobra X). Safe to re-run.
set -e
cd "$(dirname "$0")/.."

echo "-> npm install"
npm install --no-fund --no-audit

APP="${ANYCUBIC_SLICER_APP:-/Applications/AnycubicSlicerNext.app}"
if [ -x "$APP/Contents/MacOS/AnycubicSlicerNext" ]; then
  npx tsx scripts/slice.ts --list | head -1 | sed 's/^/-> Found /'
else
  echo "!! Anycubic Slicer Next is not installed. Download the Mac version (arm for Apple Silicon) from"
  echo "   https://wiki.anycubic.com/en/software-and-app/new-page-anycubic-slicer-beta(orca-version)/anycubic-slicer-next-(orca-version)-update-record"
  echo "   drag it to /Applications, sign in and add your Kobra X once, then re-run: npm run setup"
  exit 1
fi

echo
echo "Ready. Start the viewer with: npm run dev  (http://localhost:5190)"
