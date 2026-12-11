#!/usr/bin/env bash
# Emülatörde APK duman testi: kur, aç, 40 sn bekle, çökme ya da JS hatası ara.
set -u
APK=$(ls apk/*.apk | head -1)
echo "APK: $APK ($(stat -c%s "$APK") bayt)"
adb install -r "$APK" || exit 1
adb logcat -c
adb shell monkey -p com.kimgeliyo.app -c android.intent.category.LAUNCHER 1
sleep 40
adb exec-out screencap -p > acilis.png || true
adb logcat -d > logcat.txt || true
PID=$(adb shell pidof com.kimgeliyo.app | tr -d '\r' || true)
echo "PID: ${PID:-yok}"
# Yalnızca bizim uygulamanın çökmesi sayılır (emülatördeki Gmail vb. sistem uygulamaları da çökebiliyor).
if grep -E "AndroidRuntime: Process: com\.kimgeliyo\.app|com.facebook.react.common.JavascriptException|E ReactNativeJS" logcat.txt; then
  echo "::error::Uygulama çöktü ya da JS hatası verdi (logcat.txt)"
  exit 1
fi
if [ -z "$PID" ]; then
  echo "::error::Uygulama 40 sn sonra çalışmıyor"
  exit 1
fi
echo "Uygulama 40 sn sonra hâlâ açık, çökme yok."
