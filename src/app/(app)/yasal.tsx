import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_SECTIONS, LEGAL_SUMMARY, type LegalBlock } from '@/lib/legal';
import { Bosluk, Kose } from '@/constants/olcu';

const iconOf = (n: string): IconName => (n in ICONS ? (n as IconName) : 'file-text');
const SUMMARY_ICONS: IconName[] = ['scale', 'lock', 'users', 'shield-check'];

/** Menüdeki "Sorumluluk Reddi": sorumluluk reddi, kullanıcılar arası ilişkiler, KVKK, gizlilik, koşullar. */
export default function YasalScreen() {
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenId(openId === id ? null : id);
  };

  return (
    <Screen header={<AppHeader />}>
      <H1 accent="sıkıcı değil.">Yasal ama</H1>
      <Body style={{ marginTop: Bosluk.b6 }}>Önce kısası, merak edersen uzunu. Başlığa dokun, açılsın.</Body>

      {LEGAL_DRAFT ? (
        <View style={styles.draft} testID="yasal-taslak">
          <Icon name="info" size={18} color={Brand.yellow} />
          <Text style={styles.draftText}>Taslak metin. Yayından önce bir hukukçuya kontrol ettirilecek.</Text>
        </View>
      ) : null}

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Kısaca</Text>
        {LEGAL_SUMMARY.map((line, i) => (
          <View key={line} style={styles.summaryRow}>
            <View style={styles.summaryIcon}>
              <Icon name={SUMMARY_ICONS[i] ?? 'circle-check'} size={18} color={Brand.black} />
            </View>
            <Text style={styles.summaryText}>{line}</Text>
          </View>
        ))}
      </View>

      <View style={{ marginTop: Bosluk.b10 }}>
        {LEGAL_SECTIONS.map((s) => {
          const open = openId === s.id;
          return (
            <View key={s.id} style={styles.item}>
              <Pressable
                testID={`yasal-${s.id}`}
                onPress={() => toggle(s.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                style={styles.q}>
                <View style={[styles.badge, open && { backgroundColor: Brand.yellow }]}>
                  <Icon name={iconOf(s.icon)} size={20} color={open ? Brand.black : Brand.yellow} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.qText}>{s.title}</Text>
                  {!open ? (
                    <Text style={styles.qSub} numberOfLines={2}>
                      {s.summary}
                    </Text>
                  ) : null}
                </View>
                <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
                  <Icon name="chevron-right" size={20} color={Brand.textMuted} />
                </View>
              </Pressable>
              {open ? (
                <View style={styles.answer}>
                  <Text style={styles.lead}>{s.summary}</Text>
                  {s.blocks.map((b, i) => (
                    <Block key={i} block={b} />
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <Text style={styles.updated}>Son güncelleme: {LEGAL_CONTACT.updatedAt}</Text>
    </Screen>
  );
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') return <Body style={styles.p}>{block}</Body>;
  return (
    <View style={{ gap: Bosluk.b8, marginBottom: Bosluk.b10 }}>
      {block.list.map((li) => (
        <View key={li} style={styles.li}>
          <View style={styles.dot} />
          <Body style={styles.liText}>{li}</Body>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  draft: {
    flexDirection: 'row',
    gap: Bosluk.b10,
    alignItems: 'center',
    marginTop: Bosluk.b16,
    padding: Bosluk.b12,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  draftText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text },
  summary: { marginTop: Bosluk.b16, backgroundColor: Brand.surface, borderWidth: 1.5, borderColor: Brand.line, borderRadius: Kose.k16, padding: Bosluk.b18, gap: Bosluk.b12 },
  summaryTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.yellow },
  summaryRow: { flexDirection: 'row', gap: Bosluk.b12, alignItems: 'flex-start' },
  summaryIcon: { width: 30, height: 30, borderRadius: Kose.k12, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text },
  item: { borderBottomWidth: 1, borderBottomColor: Brand.line },
  q: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, paddingVertical: Bosluk.b12 },
  badge: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  qText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  qSub: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
  answer: { paddingBottom: Bosluk.b16, paddingLeft: 54 },
  lead: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.yellow, marginBottom: Bosluk.b10 },
  p: { fontSize: Yazi.govde, lineHeight: YaziSatir.govde, marginBottom: Bosluk.b10 },
  li: { flexDirection: 'row', gap: Bosluk.b10 },
  dot: { width: 6, height: 6, borderRadius: Kose.k4, backgroundColor: Brand.yellow, marginTop: 9 },
  liText: { flex: 1, fontSize: Yazi.govde, lineHeight: YaziSatir.govde },
  updated: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b20 },
});
