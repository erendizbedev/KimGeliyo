import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { OkIsareti } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { formatEventDate, monthGrid, MONTHS_TR, WEEKDAYS_TR } from '@/lib/date-utils';
import {
  adimla,
  cetveldenDakika,
  cetvelKonumu,
  HIZLI_SAATLER,
  saatYazisi,
  SON_DAKIKA,
  ZAMAN_ADIMI,
} from '@/lib/zaman-secici';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

/** Cetvel çizgi aralığı (dp). Satır içi stilde kullanılır: kaydırma hesabı ölçekten bağımsız kalsın. */
const CIZGI = 20;
/** Cetvel yüksekliği (dp); kutu ve çizgiler aynı değeri kullanır. */
const CETVEL_BOYU = 48;
const CIZGI_SAYISI = SON_DAKIKA / ZAMAN_ADIMI + 1;

/**
 * Haftanın bir günü. Yediye tam bölünmüş yüzde (14,2857…) yuvarlamada satırı taşırıp Pazar'ı alt satıra atıyordu;
 * günler başlıklarının altından kayıyordu. Biraz dar tutulur, yedisi her ekranda tek satıra sığar.
 */
const GUN_ENI = '14.28%';

type Secim = { y: number; m: number; day: number; dk: number };

function initial(value: string | null, now: number): Secim {
  const d = value ? new Date(value) : new Date(now + 86400e3);
  if (!value) d.setHours(20, 0, 0, 0);
  const min = d.getMinutes() - (d.getMinutes() % 5);
  return { y: d.getFullYear(), m: d.getMonth(), day: d.getDate(), dk: d.getHours() * 60 + min };
}

/** Tek hafta takvim + saat cetveli (tasarım C, tasarim/tarih-saat-v1). */
export function DateTimePicker({
  visible,
  value,
  onDone,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  onDone: (iso: string) => void;
  onClose: () => void;
}) {
  const now = useNow(15_000);
  const [s, setS] = useState(() => initial(value, now));
  // Tasarım 23 (Fambo onayı 18 Ara 2026): ay her zaman tam görünür; saat hazır düğmelerle, "Diğer" ile ince ayar.
  const [ozelSaat, setOzelSaat] = useState(false);
  const [view, setView] = useState({ y: s.y, m: s.m });
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const n = initial(value, now);
      setS(n);
      setView({ y: n.y, m: n.m });
      setOzelSaat(!HIZLI_SAATLER.includes(n.dk));
    }
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const picked = new Date(s.y, s.m, s.day, Math.floor(s.dk / 60), s.dk % 60);
  const past = picked.getTime() < now;
  const setDk = (dk: number) => setS((p) => ({ ...p, dk }));
  /** Düğmeyle seçim: hafif titreşim (cetvel sürüklenirken yalnızca saat başında, aşağıda). */
  const secDk = (dk: number) => {
    dokunus('hafif');
    setDk(dk);
  };
  const pick = (d: Date) => {
    dokunus('hafif');
    setS((p) => ({ ...p, y: d.getFullYear(), m: d.getMonth(), day: d.getDate() }));
  };

  const canBack = new Date(view.y, view.m, 1) > new Date(today.getFullYear(), today.getMonth(), 1);
  const shift = (k: number) => {
    dokunus('hafif');
    const d = new Date(view.y, view.m + k, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <Sheet
      visible={visible}
      title="Ne zaman?"
      onClose={onClose}
      footer={
        <View style={{ gap: Bosluk.b8 }}>
          <Text style={[styles.summary, past && { color: Brand.danger }]} maxFontSizeMultiplier={1.15}>
            {past ? 'Geçmiş bir saat seçtin.' : formatEventDate(picked.toISOString())}
          </Text>
          <SheetButton
            label="Tamam"
            disabled={past}
            onPress={() => {
              onDone(picked.toISOString());
              onClose();
            }}
          />
        </View>
      }>
      <ScrollView contentContainerStyle={styles.icerik} keyboardShouldPersistTaps="handled">
        <View style={styles.monthBar}>
          <Text style={styles.month} maxFontSizeMultiplier={1.15} accessibilityRole="header">
            {MONTHS_TR[view.m]} {view.y}
          </Text>
          <View style={styles.navs}>
            <Pressable onPress={() => shift(-1)} disabled={!canBack} style={styles.nav} hitSlop={2} accessibilityRole="button" accessibilityLabel="Önceki ay">
              <View style={[styles.navDot, !canBack && { opacity: 0.3 }]}>
                <OkIsareti yon="sol" renk={Brand.lavanta} />
              </View>
            </Pressable>
            <Pressable onPress={() => shift(1)} style={styles.nav} hitSlop={2} accessibilityRole="button" accessibilityLabel="Sonraki ay">
              <View style={styles.navDot}>
                <OkIsareti renk={Brand.lavanta} />
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.grid}>
          {WEEKDAYS_TR.map((w) => (
            <Text key={w} style={styles.wd} maxFontSizeMultiplier={1.1}>
              {w}
            </Text>
          ))}
          {monthGrid(view.y, view.m).map((d, i) =>
            d === null ? (
              <View key={`e${i}`} style={styles.cell} />
            ) : (
              <Day key={d} date={new Date(view.y, view.m, d)} s={s} today={today} onPress={pick} />
            ),
          )}
        </View>

        <View style={styles.line} />

        <Text style={styles.saatEtiket} maxFontSizeMultiplier={1.15}>
          Saat
        </Text>
        <View style={styles.quick}>
          {HIZLI_SAATLER.map((q) => {
            const on = q === s.dk;
            return (
              <Pressable
                key={q}
                onPress={() => secDk(q)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                hitSlop={2}
                style={styles.quickCell}>
                <View style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
                    {saatYazisi(q)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setOzelSaat((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: ozelSaat }}
            hitSlop={2}
                style={styles.quickCell}>
            <View style={[styles.chip, ozelSaat && !HIZLI_SAATLER.includes(s.dk) && styles.chipOn]}>
              <Text style={[styles.chipText, ozelSaat && !HIZLI_SAATLER.includes(s.dk) && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
                {ozelSaat && !HIZLI_SAATLER.includes(s.dk) ? saatYazisi(s.dk) : 'Diğer'}
              </Text>
            </View>
          </Pressable>
        </View>
        {ozelSaat ? (
          <>
            <View style={styles.timeRow}>
              <Stepper label="−" yon={-1} onPress={() => secDk(adimla(s.dk, -1))} />
              <Text
                style={[styles.big, past && { color: Brand.danger }]}
                maxFontSizeMultiplier={1.15}
                accessibilityLabel={`Saat ${saatYazisi(s.dk)}`}>
                {saatYazisi(s.dk)}
              </Text>
              <Stepper label="+" yon={1} onPress={() => secDk(adimla(s.dk, 1))} />
            </View>
            <Cetvel visible={visible} dk={s.dk} onChange={setDk} />
          </>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

function Day({ date, s, today, onPress }: { date: Date; s: Secim; today: Date; onPress: (d: Date) => void }) {
  const isPast = date < today;
  const isToday = date.getTime() === today.getTime();
  const on = date.getDate() === s.day && date.getMonth() === s.m && date.getFullYear() === s.y;
  return (
    <Pressable
      disabled={isPast}
      onPress={() => onPress(date)}
      accessibilityRole="button"
      accessibilityLabel={`${date.getDate()} ${MONTHS_TR[date.getMonth()]}${isToday ? ', bugün' : ''}`}
      accessibilityState={{ selected: on, disabled: isPast }}
      style={styles.cell}>
      <View style={[styles.dayDot, isToday && !on && styles.dayToday, on && styles.dayOn]}>
        <Text style={[styles.day, isPast && { opacity: 0.3 }, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
          {date.getDate()}
        </Text>
      </View>
    </Pressable>
  );
}

function Stepper({ label, yon, onPress }: { label: string; yon: 1 | -1; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={yon > 0 ? '15 dakika ileri' : '15 dakika geri'}
      style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}>
      <Text style={styles.stepSign} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
      <Text style={styles.stepHint} maxFontSizeMultiplier={1.1}>
        15 dk
      </Text>
    </Pressable>
  );
}

/** Yatay saat cetveli: sürükleyince 15 dakikalık dilimlere oturur. */
function Cetvel({ visible, dk, onChange }: { visible: boolean; dk: number; onChange: (dk: number) => void }) {
  const ref = useRef<ScrollViewInstance>(null);
  const [w, setW] = useState(0);
  const sonDk = useRef(dk);
  const ilk = useRef(true);
  const kod = useRef(false);
  const zaman = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Dışarıdan (düğme, çip, açılış) gelen değişiklikte cetveli o saate kaydır.
  // Kaydırmanın kendisinden gelen değişiklikte (sonDk zaten eşit) dokunma.
  useEffect(() => {
    if (!visible) {
      ilk.current = true;
      return;
    }
    if (!w || (!ilk.current && sonDk.current === dk)) return;
    kod.current = true;
    ref.current?.scrollTo({ x: cetvelKonumu(dk, CIZGI), animated: !ilk.current });
    ilk.current = false;
    sonDk.current = dk;
    if (zaman.current) clearTimeout(zaman.current);
    zaman.current = setTimeout(() => {
      kod.current = false;
      zaman.current = null;
    }, 450);
  }, [dk, w, visible]);

  useEffect(() => () => void (zaman.current && clearTimeout(zaman.current)), []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (kod.current) return;
    const yeni = cetveldenDakika(e.nativeEvent.contentOffset.x, CIZGI);
    if (yeni !== sonDk.current) {
      sonDk.current = yeni;
      if (yeni % 60 === 0) dokunus('hafif');
      onChange(yeni);
    }
  };
  const oturt = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (kod.current) return;
    const x = e.nativeEvent.contentOffset.x;
    const hedef = cetvelKonumu(cetveldenDakika(x, CIZGI), CIZGI);
    if (Math.abs(hedef - x) > 0.5) ref.current?.scrollTo({ x: hedef, animated: true });
  };

  return (
    <View
      style={[styles.ruler, { height: CETVEL_BOYU }]}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Saat cetveli"
      accessibilityValue={{ text: saatYazisi(dk) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(adimla(dk, e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
      {w > 0 ? (
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={CIZGI}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          onMomentumScrollEnd={oturt}
          onScrollEndDrag={oturt}
          contentContainerStyle={{ paddingHorizontal: w / 2 - CIZGI / 2 }}>
          {Array.from({ length: CIZGI_SAYISI }, (_, i) => {
            const saatBasi = i % 4 === 0;
            return (
              <View key={i} style={{ width: CIZGI, height: CETVEL_BOYU, alignItems: 'center' }}>
                <View style={[styles.tick, saatBasi && styles.tickMajor]} />
                {saatBasi ? (
                  <Text style={[styles.tickLabel, { width: 40, left: CIZGI / 2 - 20 }]} maxFontSizeMultiplier={1.1}>
                    {String(i / 4).padStart(2, '0')}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      ) : null}
      <View pointerEvents="none" style={styles.indicator} />
    </View>
  );
}

const styles = StyleSheet.create({
  icerik: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b4 },
  saatEtiket: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  navs: { flexDirection: 'row' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Bosluk.b4 },
  wd: { width: GUN_ENI, textAlign: 'center', fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted, paddingBottom: Bosluk.b4 },
  cell: { width: GUN_ENI, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayToday: { borderWidth: 1.5, borderColor: Brand.line },
  dayOn: { backgroundColor: Brand.yellow },
  day: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  line: { height: 1, backgroundColor: Brand.line, marginTop: Bosluk.b10, marginBottom: Bosluk.b6 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 52, height: 52, borderRadius: 26, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.sayfa, lineHeight: 24, color: Brand.yellow },
  stepHint: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  big: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, color: Brand.text },
  ruler: { marginTop: Bosluk.b6, justifyContent: 'center' },
  tick: { width: 1.5, height: 10, backgroundColor: Brand.line, marginTop: Bosluk.b4 },
  tickMajor: { height: 18, backgroundColor: Brand.textMuted },
  tickLabel: { position: 'absolute', top: 26, textAlign: 'center', fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  indicator: { position: 'absolute', left: '50%', top: 0, width: 3, height: 28, marginLeft: -1.5, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  quick: { flexDirection: 'row', marginHorizontal: -4, marginTop: Bosluk.b8 },
  quickCell: { flex: 1, height: 48, padding: Bosluk.b4 },
  chip: { flex: 1, borderRadius: Kose.tam, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  summary: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
});
