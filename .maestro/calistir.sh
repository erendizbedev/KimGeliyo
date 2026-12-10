#!/usr/bin/env bash
# Emülatörde uçtan uca test: APK'yı kurar, Maestro akışlarını sırayla çalıştırır,
# her adımın ekran görüntüsünü, logcat'i ve sonuç özetini e2e-sonuc/ altına yazar.
set -u
APK="$1"
# İsteğe bağlı: eski sürüm APK'sı (güncelleme kurulumu testi için)
OLD_APK="${2:-}"
OUT="$(pwd)/e2e-sonuc"
FLOWS="$(cd "$(dirname "$0")" && pwd)"
PKG=com.kimgeliyo.app
mkdir -p "$OUT/ekranlar"
SONUC="$OUT/sonuc.txt"
: > "$SONUC"

adb wait-for-device
# Emülatör yavaşken "System UI isn't responding" penceresi çıkabiliyor (uygulama değil, sistem).
# Açılış tamamlanana kadar bekle, sistem hata pencerelerini gizle; çıkarsa "Wait"e bas.
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
sleep 20
adb shell settings put global hide_error_dialogs 1 || true
anr_kapat() {
  for _ in 1 2 3; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || return 0
    XY=$(adb shell cat /sdcard/ui.xml | python3 -c '
import re,sys
x=sys.stdin.read()
if "responding" not in x: sys.exit(1)
m=re.search(r"text=\"(Wait|Bekle)\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", x)
if not m: print("geri"); sys.exit(0)
a,b,c,d=map(int,m.groups()[1:]); print((a+c)//2,(b+d)//2)') || return 0
    echo "Sistem yanıt vermiyor penceresi kapatıldı" >> "$SONUC"
    if [ "$XY" = "geri" ]; then adb shell input keyevent 4; else adb shell input tap $XY; fi
    sleep 2
  done
}
anr_kapat
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
# Saat ileri alma (etkinlik başlangıcı testi) için root adb (google_apis imajında var).
adb root >/dev/null 2>&1 || true
sleep 3
adb wait-for-device

calis() {
  local f="$1"
  anr_kapat
  if maestro test "$FLOWS/$f.yaml" > "$OUT/$f.log" 2>&1; then
    echo "$f: GEÇTİ" >> "$SONUC"
  else
    echo "$f: KALDI (ayrıntı: $f.log)" >> "$SONUC"
    adb exec-out screencap -p > "$OUT/ekranlar/HATA-$f.png"
  fi
}

# GÜNCELLEME KURULUMU: eski sürümü kur, veri oluştur, yeni sürümü üstüne kur (veri silinmeden).
if [ -n "$OLD_APK" ] && [ -f "$OLD_APK" ]; then
  if adb install "$OLD_APK" >/dev/null 2>&1; then
    echo "Eski sürüm kuruldu: $(adb shell dumpsys package $PKG | grep -m1 versionName | tr -d ' \r')" >> "$SONUC"
    (cd "$OUT/ekranlar" && calis 00a-eski-surum)
    if adb install -r "$APK" > "$OUT/guncelleme-kurulum.log" 2>&1; then
      echo "Güncelleme kurulumu (install -r, veri korunarak): tamam -> $(adb shell dumpsys package $PKG | grep -m1 versionName | tr -d ' \r')" >> "$SONUC"
      (cd "$OUT/ekranlar" && calis 00b-guncelleme)
    else
      echo "Güncelleme kurulumu BAŞARISIZ: $(tail -1 "$OUT/guncelleme-kurulum.log")" >> "$SONUC"
    fi
  else
    echo "Eski sürüm kurulamadı (güncelleme testi atlandı)" >> "$SONUC"
  fi
else
  echo "Eski sürüm APK verilmedi (güncelleme testi atlandı)" >> "$SONUC"
fi

adb install -r "$APK" || { echo "KURULUM BAŞARISIZ" >> "$SONUC"; exit 1; }
echo "Kurulum: tamam" >> "$SONUC"

# Galeriye bir deneme fotoğrafı koy (profil fotoğrafı adımı için).
python3 - "$OUT/deneme-foto.png" <<'PY'
import sys, zlib, struct
w = h = 600
raw = b''.join(b'\x00' + bytes((255, 190 + (y * 60 // h), 0) * w) for y in range(h))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
open(sys.argv[1], 'wb').write(png)
PY
adb push "$OUT/deneme-foto.png" /sdcard/Pictures/deneme-foto.png
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/deneme-foto.png >/dev/null
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true

adb logcat -c
# İlk açılış: kapı zili çalıyor mu? (Android ses servisinde uygulamanın oynatıcısı "started" olmalı)
adb shell pm clear "$PKG" >/dev/null
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
ZIL=hayir
for i in $(seq 1 20); do
  sleep 0.5
  D=$(adb shell dumpsys audio)
  if echo "$D" | grep -q "state:started"; then ZIL=evet; echo "$D" | grep -B2 -A2 "state:started" > "$OUT/zil-dumpsys.txt"; break; fi
done
adb exec-out screencap -p > "$OUT/ekranlar/00-ilk-acilis-ham.png"
anr_kapat
echo "Kapı zili açılışta çaldı (dumpsys audio state:started): $ZIL" >> "$SONUC"

cd "$OUT/ekranlar"
for f in 01-acilis 02-giris 03-menu 04-profil 05-foto 08-etkinlik 09-arkadaslar 10-sosyal-puan 11-takip-gizlilik-bio 12-premium 16-premium-kilit-yasal; do
  calis "$f"
done

# Etkinlik başlangıcı: cihaz saatini 2 gün ileri al (oluşturulan etkinlik yarın).
adb shell settings put global auto_time 0 >/dev/null 2>&1 || true
YENI=$(date -u -d '+2 days' +%m%d%H%M%Y.%S)
if adb shell date "$YENI" >/dev/null 2>&1 || adb shell su 0 date "$YENI" >/dev/null 2>&1; then
  echo "Cihaz saati 2 gün ileri alındı: $(adb shell date | tr -d '\r')" >> "$SONUC"
else
  echo "Cihaz saati değiştirilemedi (14-kapanis kalabilir)" >> "$SONUC"
fi
for f in 14-kapanis 06-kalicilik 07-kayit 15-hatali-sifre; do
  calis "$f"
done

# Maestro ekran görüntülerini akış klasörüne yazar: topla.
find "$FLOWS" -maxdepth 1 -name '*.png' -exec mv {} "$OUT/ekranlar/" \;
mkdir -p "$OUT/maestro-debug" && cp -r ~/.maestro/tests/* "$OUT/maestro-debug/" 2>/dev/null || true
find "$OUT/maestro-debug" -path '*takeScreenshot*' -name '*.png' -exec cp {} "$OUT/ekranlar/" \;

adb logcat -d > "$OUT/logcat.txt"
PID_LINES=$(grep -E "FATAL EXCEPTION|ANR in $PKG|Process: $PKG|E ReactNativeJS|Fatal signal" "$OUT/logcat.txt" || true)
if [ -n "$PID_LINES" ]; then
  echo "Logcat: çökme/ANR/JS hatası BULUNDU" >> "$SONUC"
  echo "$PID_LINES" > "$OUT/logcat-hatalar.txt"
else
  echo "Logcat: çökme, ANR veya JS hatası yok" >> "$SONUC"
fi
cat "$SONUC"
