#!/usr/bin/env bash
set -Eeuo pipefail

APK_PATH="android/app/build/outputs/apk/debug/TK-EQ-Master.apk"

echo "=== VERIFY APK FILE ==="
if [[ ! -s "$APK_PATH" ]]; then
  echo "::error::APK is missing or empty: $APK_PATH"
  find android/app/build/outputs/apk -maxdepth 3 -type f -printf '%p (%s bytes)\n' || true
  exit 1
fi
ls -lh "$APK_PATH"

echo "=== WAIT FOR ANDROID DEVICE ==="
adb wait-for-device
adb shell getprop sys.boot_completed
echo "Android API: $(adb shell getprop ro.build.version.sdk | tr -d '\r')"
echo "Device ABI: $(adb shell getprop ro.product.cpu.abi | tr -d '\r')"

echo "=== INSTALL EXACT APK ==="
if INSTALL_OUTPUT="$(adb install -r "$APK_PATH" 2>&1)"; then
  printf '%s\n' "$INSTALL_OUTPUT"
else
  INSTALL_STATUS=$?
  printf '%s\n' "$INSTALL_OUTPUT"
  echo "::error::adb install failed with exit code $INSTALL_STATUS"
  echo "=== PACKAGE INSTALL DIAGNOSTICS ==="
  adb logcat -d -v time | grep -Ei 'PackageManager|PackageInstaller|installd|INSTALL_FAILED|PackageManagerShellCommand|Verification' | tail -250 || true
  exit "$INSTALL_STATUS"
fi

echo "=== VERIFY PACKAGE IS INSTALLED ==="
PACKAGE_PATH="$(adb shell pm path com.mixer360pro.tkeqmaster | tr -d '\r')"
if [[ -z "$PACKAGE_PATH" ]]; then
  echo "::error::Package com.mixer360pro.tkeqmaster is not registered after installation."
  adb shell dumpsys package com.mixer360pro.tkeqmaster || true
  exit 1
fi
printf '%s\n' "$PACKAGE_PATH"
adb shell dumpsys package com.mixer360pro.tkeqmaster | grep -E 'versionCode=|versionName=|minSdk=|targetSdk=' | head -20 || true
echo "APK installation test passed on Android Emulator API 36."
