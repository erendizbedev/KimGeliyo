#!/usr/bin/env bash
# Sunucu üyelik testi: açılış, kayıt, oturum kalıcılığı, çıkış, yanlış şifre, giriş.
set -u
APK="$1"; OUT="$(pwd)/e2e-sonuc"; FLOWS="$(cd "$(dirname "$0")" && pwd)"; PKG=com.kimgeliyo.app
mkdir -p "$OUT/ekranlar"; SONUC="$OUT/sonuc.txt"; : > "$SONUC"
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
sleep 20
adb shell settings put global hide_error_dialogs 1 || true
KULLANICI="test_$(date +%m%d%H%M)"
echo "Test kullanıcı adı: $KULLANICI" >> "$SONUC"
echo "Sunucu (runner'dan) /auth/me cevabı: $(curl -s -m 15 -o /dev/null -w '%{http_code}' https://api.kimgeliyo.com/auth/me)" >> "$SONUC"
adb install -r "$APK" && echo "Kurulum: tamam ($(adb shell dumpsys package $PKG | grep -m1 versionName | tr -d ' \r'))" >> "$SONUC" || { echo "KURULUM BAŞARISIZ" >> "$SONUC"; exit 1; }
adb logcat -c
cd "$OUT/ekranlar"
for f in a-kayit b-giris c-etkinlik; do
  if maestro test -e KULLANICI="$KULLANICI" "$FLOWS/$f.yaml" > "$OUT/$f.log" 2>&1; then echo "$f: GEÇTİ" >> "$SONUC"
  else echo "$f: KALDI (ayrıntı: $f.log)" >> "$SONUC"; adb exec-out screencap -p > "$OUT/ekranlar/HATA-$f.png"; fi
done
find "$FLOWS" -maxdepth 1 -name '*.png' -exec mv {} "$OUT/ekranlar/" \;
find ~/.maestro/tests -path '*takeScreenshot*' -name '*.png' -exec cp {} "$OUT/ekranlar/" \; 2>/dev/null || true
adb logcat -d > "$OUT/logcat.txt"
H=$(grep -E "FATAL EXCEPTION|ANR in $PKG|E ReactNativeJS|Fatal signal" "$OUT/logcat.txt" || true)
if [ -n "$H" ]; then echo "Logcat: çökme/ANR/JS hatası BULUNDU" >> "$SONUC"; echo "$H" > "$OUT/logcat-hatalar.txt"; else echo "Logcat: çökme, ANR veya JS hatası yok" >> "$SONUC"; fi
cat "$SONUC"
