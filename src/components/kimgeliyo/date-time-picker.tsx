import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { formatEventDate, monthGrid, MONTHS_TR, WEEKDAYS_TR } from '@/lib/date-utils';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const pad = (n: number) => String(n).padStart(2, '0');

function initial(value: string | null, now: number) {
  const d = value ? new Date(value) : new Date(now + 86400e3);
  if (!value) d.setHours(20, 0, 0, 0);
  return { y: d.getFullYear(), m: d.getMonth(), day: d.getDate(), h: d.getHours(), min: d.getMinutes() - (d.getMinutes() % 5) };
}

/** Takvim + saat seçimi. */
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
  const [view, setView] = useState({ y: s.y, m: s.m });
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const n = initial(value, now);
      setS(n);
      setView({ y: n.y, m: n.m });
    }
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const picked = new Date(s.y, s.m, s.day, s.h, s.min);
  const past = picked.getTime() < now;
  const cells = monthGrid(view.y, view.m);

  const shift = (k: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + k, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const canBack = new Date(view.y, view.m, 1) > new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <Sheet
      visible={visible}
      title="Ne zaman?"
      onClose={onClose}
      tall
      footer={
        <View style={{ gap: 8 }}>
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
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <View style={styles.monthBar}>
          <Pressable onPress={() => shift(-1)} disabled={!canBack} style={styles.nav} accessibilityLabel="Önceki ay">
            <View style={[styles.navDot, !canBack && { opacity: 0.3 }]}>
              <Icon name="chevron-left" size={18} strokeWidth={2.4} />
            </View>
          </Pressable>
          <Text style={styles.month} maxFontSizeMultiplier={1.15}>
            {MONTHS_TR[view.m]} {view.y}
          </Text>
          <Pressable onPress={() => shift(1)} style={styles.nav} accessibilityLabel="Sonraki ay">
            <View style={styles.navDot}>
              <Icon name="chevron-right" size={18} strokeWidth={2.4} />
            </View>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {WEEKDAYS_TR.map((w) => (
            <Text key={w} style={styles.wd} maxFontSizeMultiplier={1.1}>
              {w}
            </Text>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <View key={`e${i}`} style={styles.cell} />;
            const isPast = new Date(view.y, view.m, d) < today;
            const on = d === s.day && view.m === s.m && view.y === s.y;
            return (
              <Pressable
                key={d}
                disabled={isPast}
                onPress={() => setS((p) => ({ ...p, y: view.y, m: view.m, day: d }))}
                accessibilityRole="button"
                accessibilityLabel={`${d} ${MONTHS_TR[view.m]}`}
                accessibilityState={{ selected: on, disabled: isPast }}
                style={styles.cell}>
                <View style={[styles.dayDot, on && styles.dayOn]}>
                  <Text style={[styles.day, isPast && { opacity: 0.3 }, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>{d}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section} maxFontSizeMultiplier={1.15}>
          Saat
        </Text>
        <View style={styles.chips}>
          {HOURS.map((h) => (
            <Chip key={h} label={pad(h)} on={h === s.h} onPress={() => setS((p) => ({ ...p, h }))} />
          ))}
        </View>
        <Text style={styles.section} maxFontSizeMultiplier={1.15}>
          Dakika
        </Text>
        <View style={styles.chips}>
          {MINUTES.map((m) => (
            <Chip key={m} wide label={pad(m)} on={m === s.min} onPress={() => setS((p) => ({ ...p, min: m }))} />
          ))}
        </View>
      </ScrollView>
    </Sheet>
  );
}

function Chip({ label, on, onPress, wide }: { label: string; on: boolean; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chipCell, wide && styles.chipCellWide]}>
      <View style={[styles.chip, on && styles.chipOn]}>
        <Text style={[styles.chipText, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  month: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  wd: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: BrandFonts.bodyMedium, fontSize: 11, color: Brand.textMuted, paddingBottom: 4 },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: Brand.yellow },
  day: { fontFamily: BrandFonts.bodyMedium, fontSize: 15, color: Brand.text },
  section: { fontFamily: BrandFonts.bodySemiBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.yellow, marginTop: 14, marginBottom: 6 },
  // Saat 8'li, dakika 6'lı satıra sığar; her hücre 44dp dokunma alanı.
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  chipCell: { width: '12.5%', height: 44, padding: 3 },
  chipCellWide: { width: `${100 / 6}%` },
  chip: { flex: 1, borderRadius: 10, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 14, color: Brand.text },
  summary: { fontFamily: BrandFonts.bodyMedium, fontSize: 14, color: Brand.text, textAlign: 'center' },
});
