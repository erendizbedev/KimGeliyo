import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ZodiacIcon } from '@/components/burc/zodiac-badge';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { MONTHS_TR } from '@/lib/date-utils';
import {
  daysInMonth,
  formatBirthDate,
  isValidBirthDate,
  MIN_BIRTH_YEAR,
  parseBirthDate,
  toBirthDate,
  todayBirthDate,
  zodiacFromBirthDate,
} from '@/lib/zodiac';
import { Icon } from '@/components/kimgeliyo/icon';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

type Ymd = { y: number; m: number; d: number };

function initial(value: string | null, now: number): Ymd {
  const p = parseBirthDate(value);
  if (p) return p;
  const y = Math.min(2000, new Date(now).getFullYear());
  return { y, m: 1, d: 1 };
}

/** Ay/yıl değişince gün o ayda yoksa ayın son gününe çekilir. */
function clamp(s: Ymd): Ymd {
  return { ...s, d: Math.min(s.d, daysInMonth(s.y, s.m)) };
}

/** Türkçe ünlü uyumu: 1980'ler, 1990'lar (seksenler, doksanlar). */
const onYilAdi = (y: number) => `${y}'${[10, 40, 60, 90].includes(y % 100) ? 'lar' : 'ler'}`;

/** Doğum tarihi seçimi: on yıl → yıl → ay → gün. Gelecek tarih seçilemez. */
export function BirthDatePicker({
  visible,
  value,
  onDone,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  onDone: (birthDate: string) => void;
  onClose: () => void;
}) {
  const now = useNow(60_000);
  const thisYear = new Date(now).getFullYear();
  const [s, setS] = useState(() => initial(value, now));
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setS(initial(value, now));
  }

  const picked = toBirthDate(s.y, s.m, s.d);
  const ok = isValidBirthDate(picked, now);
  const sign = zodiacFromBirthDate(picked);
  const decade = Math.floor(s.y / 10) * 10;
  const decades: number[] = [];
  for (let dec = Math.floor(thisYear / 10) * 10; dec >= MIN_BIRTH_YEAR; dec -= 10) decades.push(dec);
  const years = Array.from({ length: 10 }, (_, i) => decade + i).filter((y) => y >= MIN_BIRTH_YEAR && y <= thisYear);
  const days = Array.from({ length: daysInMonth(s.y, s.m) }, (_, i) => i + 1);
  const today = todayBirthDate(now);
  const future = (y: number, m: number, d: number) => toBirthDate(y, m, d) > today;

  return (
    <Sheet
      visible={visible}
      title="Doğum tarihi"
      onClose={onClose}
      tall
      footer={
        <View style={{ gap: Bosluk.b8 }}>
          <View style={styles.summaryRow}>
            {ok && sign ? <ZodiacIcon sign={sign.id} size={20} /> : null}
            <Text style={[styles.summary, !ok && { color: Brand.danger }]} testID="dogum-ozet">
              {ok ? `${formatBirthDate(picked)}${sign ? ` · ${sign.name}` : ''}` : 'Bugünden sonraki bir tarih seçilemez.'}
            </Text>
          </View>
          <SheetButton
            label="Tamam"
            disabled={!ok}
            onPress={() => {
              onDone(picked);
              onClose();
            }}
          />
        </View>
      }>
      <ScrollView contentContainerStyle={styles.icerik}>
        <Text style={styles.section}>Yıl</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {decades.map((dec) => (
            <Chip
              key={dec}
              wide
              label={onYilAdi(dec)}
              on={dec === decade}
              onPress={() => setS((p) => clamp({ ...p, y: Math.min(dec + (p.y % 10), thisYear) }))}
            />
          ))}
        </ScrollView>
        <View style={[styles.chips, styles.yillar]}>
          {years.map((y) => (
            <Chip key={y} bes label={String(y)} on={y === s.y} onPress={() => setS((p) => clamp({ ...p, y }))} testID={`dogum-yil-${y}`} />
          ))}
        </View>

        <Text style={styles.section}>Ay</Text>
        <View style={styles.chips}>
          {MONTHS_TR.map((name, i) => (
            <Chip
              key={name}
              dort
              label={name.slice(0, 3)}
              a11y={name}
              on={i + 1 === s.m}
              disabled={future(s.y, i + 1, 1)}
              onPress={() => setS((p) => clamp({ ...p, m: i + 1 }))}
            />
          ))}
        </View>

        <Text style={styles.section}>Gün</Text>
        <View style={styles.chips}>
          {days.map((d) => (
            <Chip key={d} label={String(d)} on={d === s.d} disabled={future(s.y, s.m, d)} onPress={() => setS((p) => ({ ...p, d }))} />
          ))}
        </View>
      </ScrollView>
    </Sheet>
  );
}

function Chip({
  label,
  a11y,
  on,
  onPress,
  disabled,
  wide,
  bes,
  dort,
  testID,
}: {
  label: string;
  a11y?: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Kayan sıradaki geniş hap; `bes`/`dort`: satırda beş ya da dört; hiçbiri yoksa haftalık takvim gibi yedi. */
  wide?: boolean;
  bes?: boolean;
  dort?: boolean;
  testID?: string;
}) {
  const hap = (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      hitSlop={3}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: on, disabled }}
      style={({ pressed }) => [styles.chip, wide && styles.chipWide, on && styles.chipOn, disabled && { opacity: 0.3 }, pressed && { opacity: 0.7 }]}>
      <Text style={[styles.chipText, on && { color: Brand.koyuYazi }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </Pressable>
  );
  return wide ? hap : <View style={[styles.hucre, bes ? styles.besli : dort ? styles.dortlu : styles.yedili]}>{hap}</View>;
}

/** Formda doğum tarihi satırı: dokununca seçici açılır; seçilen tarih ve burç görünür. */
export function BirthDateField({
  label = 'Doğum tarihi (isteğe bağlı)',
  value,
  onChange,
  testID = 'dogum-tarihi',
  sade,
}: {
  label?: string;
  /** Yeni-1 (Kayıt): etiket yazılmaz; takvim ikonu, "Doğum tarihi" ve sağda "isteğe bağlı". */
  sade?: boolean;
  value: string | null;
  onChange: (birthDate: string | null) => void;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const sign = zodiacFromBirthDate(value);
  return (
    <View style={{ gap: Bosluk.b6 }}>
      {sade ? null : <Text style={styles.label}>{label}</Text>}
      <View style={[styles.box, sade && styles.boxSade]}>
        <Pressable
          testID={testID}
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={value ? `${label}: ${formatBirthDate(value)}` : `${label}: seç`}
          style={[styles.boxPress, sade && styles.boxPressSade]}>
          {sign ? <ZodiacIcon sign={sign.id} size={20} /> : sade ? <Icon name="calendar-days" size={20} color={Brand.textMuted} /> : null}
          <Text style={[styles.boxText, sade && styles.boxTextSade, !value && { color: Brand.textMuted }]} numberOfLines={1}>
            {value ? `${formatBirthDate(value)}${sign ? ` · ${sign.name}` : ''}` : sade ? 'Doğum tarihi' : 'Gün / Ay / Yıl seç'}
          </Text>
          {sade && !value ? <Text style={styles.istege}>isteğe bağlı</Text> : null}
        </Pressable>
        {value ? (
          <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel="Doğum tarihini temizle" hitSlop={8} style={styles.clear}>
            <Icon name="x" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>
      <BirthDatePicker visible={open} value={value} onDone={onChange} onClose={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  icerik: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b8 },
  section: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text, marginTop: Bosluk.b10, marginBottom: Bosluk.b4 },
  row: { flexDirection: 'row', gap: Bosluk.b8 },
  // Hücreler satırı tam doldurur (her telefonda düzgün ızgara); boşluk hücre dolgusundadır.
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  yillar: { marginTop: Bosluk.b6 },
  hucre: { padding: 3 },
  yedili: { width: '14.28%' },
  besli: { width: '20%' },
  dortlu: { width: '25%' },
  chip: { minHeight: 44, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  chipWide: { minWidth: 72, paddingHorizontal: Bosluk.b12 },
  chipOn: { backgroundColor: Brand.yellow },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b8 },
  summary: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
  label: { fontFamily: BrandFonts.bodySemiBold, color: Brand.textMuted, fontSize: Yazi.metin },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Brand.surface,
    borderColor: Brand.line,
    borderWidth: 1.5,
    minHeight: 52,
    borderRadius: Kose.k12,
  },
  boxPress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingHorizontal: Bosluk.b16, paddingVertical: Bosluk.b14 },
  boxSade: { backgroundColor: Brand.black, borderRadius: Kose.k16, minHeight: 48 },
  boxPressSade: { paddingVertical: Bosluk.b12 },
  boxTextSade: { flex: 1, fontFamily: BrandFonts.body },
  istege: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textFaint },
  boxText: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.text },
  clear: { minWidth: TOUCH_MIN, minHeight: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
});
