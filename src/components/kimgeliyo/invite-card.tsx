import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { InviteMotif } from '@/components/kimgeliyo/invite-motifs';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { renderCard, type CardTextInput, type InviteCardTemplate } from '@/lib/invite-cards';
import { Bosluk, Kose } from '@/constants/olcu';

const iconOf = (n: string): IconName => (n in ICONS ? (n as IconName) : 'sparkles');

/**
 * Premium davet kartı: seçilen şablon, davetlinin adıyla dijital olarak çizilir.
 * mini = kart seçicideki küçük önizleme.
 */
export function InviteCard({ template, text, mini, locked }: { template: InviteCardTemplate; text: CardTextInput; mini?: boolean; locked?: boolean }) {
  const c = renderCard(template, text);
  const { background, ink, accent } = template.colors;
  return (
    <View
      accessibilityLabel={`${template.name} davet kartı. ${c.greeting} ${c.line} ${c.title}, ${c.when}. ${c.signature}`}
      style={[styles.card, mini && styles.mini, { backgroundColor: background, borderColor: accent }]}>
      {template.motif ? null : <View style={[styles.corner, { borderColor: accent }]} />}
      {template.frame ? <View pointerEvents="none" style={[styles.frame, mini && { inset: 5, borderRadius: Kose.k12 }, { borderColor: accent }]} /> : null}
      {template.motif ? (
        <View style={styles.motif}>
          <InviteMotif name={template.motif} color={accent} width={mini ? 66 : 132} />
        </View>
      ) : null}
      <View style={styles.top}>
        {template.motif ? null : <Icon name={iconOf(template.icon)} size={mini ? 20 : 30} color={accent} />}
        <Text style={[styles.headline, mini && styles.headlineMini, template.motif && styles.headlineCentered, { color: accent }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {c.headline}
        </Text>
      </View>
      <Text style={[styles.greeting, mini && { fontSize: Yazi.govde }, { color: ink }]} numberOfLines={mini ? 1 : 2}>
        {c.greeting}
      </Text>
      {!mini ? <Text style={[styles.line, { color: ink }]}>{c.line}</Text> : null}
      <View style={[styles.rule, { backgroundColor: accent }]} />
      <Text style={[styles.title, mini && { fontSize: Yazi.govde }, { color: ink }]} numberOfLines={1}>
        {c.title}
      </Text>
      {c.when ? (
        <Text style={[styles.meta, mini && { fontSize: Yazi.kucuk }, { color: ink }]} numberOfLines={1}>
          {c.when}
        </Text>
      ) : null}
      {!mini && c.place ? <Text style={[styles.meta, { color: ink }]}>{c.place}</Text> : null}
      {!mini ? <Text style={[styles.signature, { color: accent }]}>{c.signature}</Text> : null}
      {template.draft && !mini ? <Text style={[styles.draft, { color: ink }]}>Taslak tasarım</Text> : null}
      {locked ? (
        <View style={styles.lock}>
          <Icon name="lock" size={16} color={Brand.black} />
        </View>
      ) : null}
    </View>
  );
}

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
      <Text style={styles.optMood} numberOfLines={1}>
        {template.mood}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Kose.k20, borderWidth: 2, padding: Bosluk.b20, gap: Bosluk.b6, overflow: 'hidden' },
  mini: { borderRadius: Kose.k12, padding: Bosluk.b12, gap: 3, minHeight: 150 },
  corner: { position: 'absolute', right: -26, top: -26, width: 70, height: 70, borderRadius: 35, borderWidth: 2, opacity: 0.5 },
  frame: { position: 'absolute', inset: 8, borderWidth: 1, borderRadius: Kose.k16, opacity: 0.55 },
  motif: { alignItems: 'center', marginBottom: Bosluk.b2 },
  headlineCentered: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginBottom: Bosluk.b6 },
  headline: { flex: 1, fontFamily: BrandFonts.heading, fontSize: Yazi.baslik },
  headlineMini: { fontSize: Yazi.govde },
  greeting: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu },
  line: { fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, opacity: 0.9 },
  rule: { height: 2, width: 36, borderRadius: 1, marginVertical: Bosluk.b6 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, opacity: 0.85 },
  signature: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, marginTop: Bosluk.b10 },
  draft: { position: 'absolute', right: 14, bottom: 10, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, opacity: 0.55 },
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
  option: { width: '48%', borderRadius: Kose.k16, padding: Bosluk.b6, borderWidth: 2, borderColor: 'transparent' },
  optionOn: { borderColor: Brand.yellow, backgroundColor: Brand.surfaceRaised },
  optName: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.text, marginTop: Bosluk.b8, marginHorizontal: Bosluk.b4 },
  optMood: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginHorizontal: Bosluk.b4, marginBottom: Bosluk.b4 },
});
