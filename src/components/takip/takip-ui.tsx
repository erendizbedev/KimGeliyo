import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { PRIVACY_LABELS, type FollowCounts, type ProfilePrivacy } from '@/lib/follow-service';

/** Takip et (sarı dolu) / Takiptesin (siyah, sarı çerçeve). Tekrar basınca takip bırakılır. */
export function FollowButton({ following, onPress }: { following: boolean; onPress: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  async function press() {
    if (busy) return;
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Pressable
      testID="takip-butonu"
      onPress={press}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: following, busy }}
      accessibilityLabel={following ? 'Takiptesin. Takibi bırakmak için dokun.' : 'Takip et'}
      style={({ pressed }) => [styles.btn, following ? styles.btnOn : styles.btnOff, (pressed || busy) && { opacity: 0.75 }]}>
      <Text style={[styles.btnText, { color: following ? Brand.yellow : Brand.black }]} maxFontSizeMultiplier={1.3}>
        {following ? 'Takiptesin ✓' : 'Takip et'}
      </Text>
    </Pressable>
  );
}

/** Takipçi / Takip sayıları. */
export function FollowStats({ counts }: { counts: FollowCounts }) {
  return (
    <View style={styles.stats} testID="takip-sayilari">
      <Stat n={counts.followers} label="Takipçi" />
      <View style={styles.divider} />
      <Stat n={counts.following} label="Takip" />
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${n} ${label}`}>
      <Text style={styles.statN} maxFontSizeMultiplier={1.2}>
        {n}
      </Text>
      <Text style={styles.statL} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

/** Profil ayarı: Herkese açık / Gizli. */
export function PrivacyPicker({ value, onChange }: { value: ProfilePrivacy; onChange: (p: ProfilePrivacy) => void }) {
  return (
    <View>
      <Text style={styles.label}>Profil gizliliği</Text>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {(['public', 'private'] as const).map((p) => {
          const on = value === p;
          return (
            <Pressable
              key={p}
              testID={`gizlilik-${p}`}
              onPress={() => onChange(p)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.segBtn, on && styles.segOn]}>
              <Text style={[styles.segText, { color: on ? Brand.black : Brand.text }]}>{PRIVACY_LABELS[p]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        {value === 'private'
          ? 'Başkaları yalnızca adını, fotoğrafını ve Takip et butonunu görür. Hakkında yazın, sosyal puanın, rozetlerin ve etkinlik geçmişin gizli kalır.'
          : 'Herkes profilini, hakkında yazını, sosyal puanını ve etkinlik geçmişini görebilir.'}
      </Text>
    </View>
  );
}

/** Gizli profil uyarısı. */
export function PrivateNotice() {
  return (
    <View style={styles.notice} testID="gizli-profil">
      <Text style={styles.lock}>🔒</Text>
      <Text style={styles.noticeTitle}>Bu profil gizli</Text>
      <Text style={styles.noticeText}>Hakkında yazısı, sosyal puan, rozetler ve etkinlik geçmişi yalnızca profil sahibine açık.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: TOUCH_MIN, minWidth: 160, borderRadius: 16, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  btnOff: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  btnOn: { backgroundColor: Brand.black, borderColor: Brand.yellow },
  btnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16 },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginTop: 4 },
  stat: { alignItems: 'center', minWidth: 72 },
  statN: { fontFamily: BrandFonts.heading, fontSize: 24, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted },
  divider: { width: 1, height: 32, backgroundColor: Brand.line },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.yellow, marginBottom: 8 },
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: 16, borderWidth: 1, borderColor: Brand.line, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: TOUCH_MIN - 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Brand.yellow },
  segText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15 },
  hint: { fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 19, color: Brand.textMuted, marginTop: 8 },
  notice: { alignItems: 'center', gap: 6, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, padding: 22, marginTop: 24 },
  lock: { fontSize: 28 },
  noticeTitle: { fontFamily: BrandFonts.heading, fontSize: 22, color: Brand.text },
  noticeText: { fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, color: Brand.textMuted, textAlign: 'center' },
});
