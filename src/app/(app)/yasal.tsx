import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { ICONS, type IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_SECTIONS, LEGAL_SUMMARY, type LegalBlock } from '@/lib/legal';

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
    <Screen header={<AppHeader title="Sorumluluk Reddi" />}>
      <H1 accent="sıkıcı değil.">Yasal ama</H1>
      <Body style={{ marginTop: 6 }}>Önce kısası, merak edersen uzunu. Başlığa dokun, açılsın.</Body>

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

      <View style={{ marginTop: 10 }}>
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
    <View style={{ gap: 8, marginBottom: 10 }}>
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
    gap: 10,
    alignItems: 'center',
    marginTop: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.yellow,
    backgroundColor: '#2C251A',
  },
  draftText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 19, color: Brand.text },
  summary: { marginTop: 16, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, padding: 18, gap: 12 },
  summaryTitle: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.yellow },
  summaryRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  summaryIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text },
  item: { borderBottomWidth: 1, borderBottomColor: Brand.line },
  q: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  badge: { width: 40, height: 40, borderRadius: 12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  qText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  qSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: 2 },
  answer: { paddingBottom: 16, paddingLeft: 54 },
  lead: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, lineHeight: 24, color: Brand.yellow, marginBottom: 10 },
  p: { fontSize: Yazi.metin, lineHeight: 20, marginBottom: 10 },
  li: { flexDirection: 'row', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.yellow, marginTop: 9 },
  liText: { flex: 1, fontSize: Yazi.metin, lineHeight: 20 },
  updated: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 20 },
});
