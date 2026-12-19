#!/usr/bin/env bash
# Gözlem turu: test hesabıyla giriş yapar, ekranları sırayla açar; her ekranın açılma süresini,
# atlanan kare (takılma) ve hata satırlarını kaydeder. Veri değiştirmez (etkinlik göndermez).
set -u
APK="$1"; OUT="$(pwd)/e2e-sonuc"; FLOWS="$(cd "$(dirname "$0")" && pwd)"; PKG=com.kimgeliyo.app
mkdir -p "$OUT/ekranlar"; S="$OUT/sonuc.txt"; : > "$S"
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
sleep 20
adb shell settings put global hide_error_dialogs 1 || true
adb install -r "$APK" >> "$S" 2>&1
export KULLANICI="gozlem_$(date +%m%d%H%M)"; export SIFRE="$(head -c 12 /dev/urandom | base64 | tr -dc a-zA-Z0-9 | head -c 14)x1"
echo "gozlemci hesap: $KULLANICI" >> "$S"
adb logcat -c
for f in "$FLOWS"/*.yaml; do
  n=$(basename "$f" .yaml); t0=$(date +%s%N)
  if maestro test -e KULLANICI="$KULLANICI" -e SIFRE="$SIFRE" "$f" > "$OUT/$n.log" 2>&1; then r=GECTI; else r=KALDI; fi
  t1=$(date +%s%N); echo "$n $r $(( (t1-t0)/1000000 ))ms" >> "$S"
  find ~/.maestro/tests -name '*.png' -newer "$f" -exec mv {} "$OUT/ekranlar/" \; 2>/dev/null
  adb shell pidof $PKG >/dev/null || echo "$n UYGULAMA KAPANDI" >> "$S"
done
sed -i "s/$SIFRE/***/g" "$OUT"/*.log 2>/dev/null
adb logcat -d > "$OUT/logcat.txt"
grep -E "Skipped [0-9]+ frames" "$OUT/logcat.txt" | sed -E 's/.*Skipped ([0-9]+) frames.*/\1/' | sort -n | tail -5 | tr '\n' ' ' | sed 's/^/atlanan kare en yuksek: /' >> "$S"; echo >> "$S"
grep -cE "Skipped [0-9]+ frames" "$OUT/logcat.txt" | sed 's/^/takilma satiri: /' >> "$S"
grep -E "FATAL|ANR in|ReactNativeJS.*(Error|Warning)" "$OUT/logcat.txt" | head -30 > "$OUT/hatalar.txt"
wc -l < "$OUT/hatalar.txt" | sed 's/^/hata satiri: /' >> "$S"
cat "$S"
