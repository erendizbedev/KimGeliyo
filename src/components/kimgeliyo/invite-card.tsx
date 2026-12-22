import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { DAVET_GORSELLERI } from '@/components/kimgeliyo/davet-gorselleri';
import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { InviteMotif } from '@/components/kimgeliyo/invite-motifs';
import { TamDolgu, useSvgId } from '@/components/sevdigim/arka-plan';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { renderCard, type CardTextInput, type InviteCardTemplate, type KartTasarimi } from '@/lib/invite-cards';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';

const LOGO = require('@/assets/images/logo-kapak.png');

const iconOf = (n: string): IconName => (n in ICONS ? (n as IconName) : 'sparkles');

/**
 * Premium davet kartı: seçilen şablon, davetlinin adıyla dijital olarak çizilir.
 * mini = kart seçicideki küçük önizleme.
 */
export function InviteCard(p: KartOzellik) {
  return p.template.tasarim ? <OzelKart {...p} tasarim={p.template.tasarim} /> : <SadeKart {...p} />;
}

type KartOzellik = { template: InviteCardTemplate; text: CardTextInput; mini?: boolean; locked?: boolean };

const kartEtiketi = (ad: string, c: ReturnType<typeof renderCard>) =>
  `${ad} davet kartı. ${c.headline.replace('\n', ' ')}. ${c.greeting} ${c.line} ${[c.title, c.when, c.place].filter(Boolean).join(', ')}. ${c.signature}`;

/** Etkinliğe özel kart (tasarım 651-660): üstte çizim, altta o etkinliğin yazı tipiyle başlık ve bilgi kutusu. */
function OzelKart({ template, tasarim, text, mini, locked }: KartOzellik & { tasarim: KartTasarimi }) {
  const id = useSvgId('davet');
  const c = renderCard(template, text);
  const { background, ink, accent } = template.colors;
  const kose = (mini ? Kose.k16 : Kose.k24) * ETKIN_OLCEK;
  const oran = ETKIN_OLCEK * (mini ? 0.44 : 1);
  return (
    <View accessible accessibilityLabel={kartEtiketi(template.name, c)} style={[styles.ozel, { borderRadius: kose }]}>
      <TamDolgu>
        <Defs>
          <LinearGradient id={`${id}k`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={accent} />
            <Stop offset="0.55" stopColor={tasarim.ikincil} />
            <Stop offset="1" stopColor={Brand.nane} />
          </LinearGradient>
          <LinearGradient id={`${id}z`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.3" stopColor={background} />
            <Stop offset="0.78" stopColor={Brand.drawer} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" rx={kose} ry={kose} fill={`url(#${id}k)`} />
      </TamDolgu>
      <View style={[styles.ozelIc, { borderRadius: kose - OZEL_KENAR }]}>
        <TamDolgu>
          <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id}z)`} />
        </TamDolgu>
        <Image source={DAVET_GORSELLERI[tasarim.gorsel]} style={styles.sahne} contentFit="cover" accessibilityIgnoresInvertColors />
        <View style={[styles.ozelGovde, mini && styles.ozelGovdeMini]}>
          <Text
            style={{ fontFamily: tasarim.yaziTipi, fontSize: tasarim.boy * oran, lineHeight: tasarim.satir * oran, color: accent, textAlign: 'center' }}
            maxFontSizeMultiplier={1}>
            {c.headline}
          </Text>
          {mini ? null : (
            <>
              <Text style={[styles.ozelAd, { color: ink }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
                {c.greeting}
              </Text>
              <Text style={styles.ozelCumle} maxFontSizeMultiplier={1.3}>
                {c.line}
              </Text>
              <View style={[styles.bilgi, { borderColor: `${accent}55` }]}>
                <Text style={[styles.title, { color: ink }]} numberOfLines={4} maxFontSizeMultiplier={1.3}>
                  {c.title}
                </Text>
                {c.when ? <BilgiSatiri ikon="calendar-days" renk={accent} yazi={c.when} /> : null}
                {c.place ? <BilgiSatiri ikon="map-pin" renk={tasarim.ikincil} yazi={c.place} /> : null}
              </View>
              <View style={styles.ozelAlt}>
                <Text style={styles.ozelImza} numberOfLines={3} maxFontSizeMultiplier={1.3}>
                  {c.signature}
                </Text>
                <Image source={LOGO} style={styles.ozelLogo} contentFit="contain" accessibilityIgnoresInvertColors />
              </View>
            </>
          )}
        </View>
      </View>
      {locked ? <Kilit ust /> : null}
    </View>
  );
}

function BilgiSatiri({ ikon, renk, yazi }: { ikon: IconName; renk: string; yazi: string }) {
  return (
    <View style={styles.bilgiSatir}>
      <Icon name={ikon} size={Ikon.orta * ETKIN_OLCEK} color={renk} strokeWidth={2} />
      <Text style={styles.bilgiYazi} numberOfLines={5} maxFontSizeMultiplier={1.3}>
        {yazi}
      </Text>
    </View>
  );
}

/** ust: başlığın üstüne binmesin diye sağ üst köşede */
function Kilit({ ust }: { ust?: boolean }) {
  return (
    <View style={[styles.lock, ust && styles.lockUst]}>
      <Icon name="lock" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.black} />
    </View>
  );
}

function SadeKart({ template, text, mini, locked }: KartOzellik) {
  const c = renderCard(template, text);
  const { background, ink, accent } = template.colors;
  return (
    <View
      accessible
      accessibilityLabel={kartEtiketi(template.name, c)}
      style={[styles.card, mini && styles.mini, { backgroundColor: background, borderColor: accent }]}>
      {template.motif ? null : <View style={[styles.corner, mini && styles.cornerMini, { borderColor: accent }]} />}
      {template.frame ? <View pointerEvents="none" style={[styles.frame, mini && { inset: 5, borderRadius: Kose.k12 }, { borderColor: accent }]} /> : null}
      {template.motif ? (
        <View style={styles.motif}>
          <InviteMotif name={template.motif} color={accent} width={mini ? 66 : 132} />
        </View>
      ) : null}
      <View style={styles.top}>
        {template.motif ? null : <Icon name={iconOf(template.icon)} size={(mini ? Ikon.orta : Ikon.dev) * ETKIN_OLCEK} color={accent} />}
        <Text style={[styles.headline, mini && styles.headlineMini, template.motif && styles.headlineCentered, { color: accent }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {c.headline}
        </Text>
      </View>
      <Text style={[styles.greeting, mini && { fontSize: Yazi.metin }, { color: ink }]} numberOfLines={2}>
        {c.greeting}
      </Text>
      {!mini ? <Text style={[styles.line, { color: ink }]}>{c.line}</Text> : null}
      <View style={[styles.rule, { backgroundColor: accent }]} />
      <Text style={[styles.title, mini && { fontSize: Yazi.metin }, { color: ink }]} numberOfLines={2}>
        {c.title}
      </Text>
      {c.when ? (
        <Text style={[styles.meta, mini && { fontSize: Yazi.kucuk }, { color: ink }]} numberOfLines={2}>
          {c.when}
        </Text>
      ) : null}
      {!mini && c.place ? <Text style={[styles.meta, { color: ink }]}>{c.place}</Text> : null}
      {!mini ? <Text style={[styles.signature, { color: accent }]}>{c.signature}</Text> : null}
      {locked ? <Kilit /> : null}
    </View>
  );
}

const OZEL_KENAR = 1.5;

/** Kart seçicideki bir seçenek: önizleme + ad. */
export function InviteCardOption({
  template,
  text,
  selected,
  locked,
  onPress,
}: {
  template: InviteCardTemplate;
  text: CardTextInput;
  selected?: boolean;
  locked?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected, disabled: !onPress }}
      accessibilityLabel={`${template.name}: ${template.mood}${locked ? ', Premium' : ''}`}
      style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && { opacity: 0.85 }]}>
      <InviteCard template={template} text={text} mini locked={locked} />
      <Text style={styles.optName} numberOfLines={1}>
        {template.name}
      </Text>
      <Text style={styles.optMood} numberOfLines={2}>
        {template.mood}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ozel: { padding: OZEL_KENAR },
  ozelIc: { overflow: 'hidden' },
  sahne: { width: '100%', aspectRatio: 360 / 236 },
  ozelGovde: { paddingHorizontal: Bosluk.b18, paddingTop: Bosluk.b10, paddingBottom: Bosluk.b16 },
  ozelGovdeMini: { paddingHorizontal: Bosluk.b6, paddingTop: Bosluk.b6, paddingBottom: Bosluk.b10 },
  ozelAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 21, textAlign: 'center', marginTop: Bosluk.b6 },
  ozelCumle: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, textAlign: 'center', color: Brand.textMuted, marginTop: Bosluk.b2 },
  bilgi: { gap: Bosluk.b8, marginTop: Bosluk.b14, paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b12, borderWidth: 1, borderRadius: Kose.k16, backgroundColor: Brand.surface },
  bilgiSatir: { flexDirection: 'row', gap: Bosluk.b10 },
  bilgiYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text },
  ozelAlt: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, marginTop: Bosluk.b14 },
  ozelImza: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, lineHeight: 17, color: Brand.textMuted },
  ozelLogo: { width: 72, height: 21 },
  card: { borderRadius: Kose.k20, borderWidth: 2, padding: Bosluk.b20, gap: Bosluk.b6, overflow: 'hidden' },
  mini: { borderRadius: Kose.k12, padding: Bosluk.b12, gap: 3, minHeight: 150 },
  corner: { position: 'absolute', right: -26, top: -26, width: 70, height: 70, borderRadius: 35, borderWidth: 2, opacity: 0.5 },
  cornerMini: { right: -22, top: -22, width: 48, height: 48, borderRadius: Kose.k24 },
  frame: { position: 'absolute', inset: 8, borderWidth: 1, borderRadius: Kose.k16, opacity: 0.55 },
  motif: { alignItems: 'center', marginBottom: Bosluk.b2 },
  headlineCentered: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginBottom: Bosluk.b6 },
  headline: { flex: 1, fontFamily: BrandFonts.heading, fontSize: Yazi.sayac },
  headlineMini: { fontSize: Yazi.metin },
  greeting: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum },
  line: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, opacity: 0.9 },
  rule: { height: 2, width: 36, borderRadius: 1, marginVertical: Bosluk.b6 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, opacity: 0.85 },
  signature: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, marginTop: Bosluk.b10 },
  lock: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockUst: { top: 8, bottom: undefined },
  option: { width: '48%', borderRadius: Kose.k16, padding: Bosluk.b6, borderWidth: 2, borderColor: 'transparent' },
  optionOn: { borderColor: Brand.yellow, backgroundColor: Brand.surfaceRaised },
  optName: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text, marginTop: Bosluk.b8, marginHorizontal: Bosluk.b4 },
  optMood: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginHorizontal: Bosluk.b4, marginBottom: Bosluk.b4 },
});
