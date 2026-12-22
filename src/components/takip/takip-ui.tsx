import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { IkonKutu, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { PRIVACY_HINTS, PRIVACY_LABELS, PRIVACY_LEVELS, type FollowCounts, type ProfilePrivacy } from '@/lib/follow-service';
import { FOLLOW_BUTTON_LABELS, type FollowStatus } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Takip butonu: "Takip et" (sarı dolu) → "İstek gönderildi" (çerçeveli; dokununca istek geri alınır)
 * → "Takiptesin ✓" (siyah, sarı çerçeve; dokununca takip bırakılır). `compact`: liste satırı için küçük hap (tasarım 25).
 */
export function FollowButton({
  status,
  onPress,
  compact,
  cizgili,
  testID = 'takip-butonu',
}: {
  status: FollowStatus;
  onPress: () => Promise<void>;
  compact?: boolean;
  /** "Takip et" de dolgusuz, çizgili (yeni-1 Kişi bul: ekranda tek sarı düğme kalsın). */
  cizgili?: boolean;
  testID?: string;
}) {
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
  const filled = status === 'none' && !cizgili;
  const label =
    status === 'following'
      ? 'Takiptesin. Takibi bırakmak için dokun.'
      : status === 'requested'
        ? 'Takip isteği gönderildi. Geri almak için dokun.'
        : 'Takip et. Takip isteği gönderir.';
  return (
    <Pressable
      testID={testID}
      onPress={press}
      disabled={busy}
      hitSlop={compact ? 4 : undefined}
      accessibilityRole="button"
      accessibilityState={{ selected: status !== 'none', busy }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        filled ? styles.btnOff : status === 'requested' ? styles.btnReq : styles.btnOn,
        compact && status === 'following' && styles.btnOnCompact,
        (pressed || busy) && { opacity: 0.75 },
      ]}>
      <Text
        style={[styles.btnText, compact && styles.btnTextCompact, { color: filled ? Brand.black : status === 'requested' ? Brand.text : Brand.text }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {compact && status === 'following' ? 'Takiptesin' : FOLLOW_BUTTON_LABELS[status]}
      </Text>
      {compact && status === 'following' ? <Icon name="check" size={14} color={Brand.yellow} strokeWidth={2.6} /> : null}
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

/** Profil ayarı: Herkese açık / Takipçiler / Gizli. `bare`: başlıksız (Ayarlar kartının içinde). */
export function PrivacyPicker({
  value,
  onChange,
  bare,
}: {
  value: ProfilePrivacy;
  onChange: (p: ProfilePrivacy) => void;
  bare?: boolean;
}) {
  return (
    <View>
      {bare ? null : <Text style={styles.label}>Profil gizliliği</Text>}
      <View style={styles.segment} accessibilityRole="radiogroup">
        {PRIVACY_LEVELS.map((p) => {
          const on = value === p;
          return (
            <Pressable
              key={p}
              testID={`gizlilik-${p}`}
              onPress={() => onChange(p)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.segBtn, on && styles.segOn]}>
              <Text style={[styles.segText, { color: on ? Brand.black : Brand.text }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {PRIVACY_LABELS[p]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint} testID="gizlilik-aciklama">
        {PRIVACY_HINTS[value]}
      </Text>
    </View>
  );
}

/** Gizli profil uyarısı. "Takipçiler" seçili profilde takip isteği kabul edilince açılır. */
export function PrivateNotice({ privacy = 'private' }: { privacy?: ProfilePrivacy }) {
  return (
    <Kart style={styles.notice} testID="gizli-profil">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <IkonKutu ikon="lock" boyut={56} />
      </View>
      <Text style={styles.noticeTitle} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        Bu profil gizli
      </Text>
      <Text style={styles.noticeText} maxFontSizeMultiplier={1.3}>
        {privacy === 'followers'
          ? 'Hakkında yazısı, sosyal puan, rozetler ve etkinlik geçmişi yalnızca takipçilerine açık. Takip isteğin kabul edilince görebilirsin.'
          : 'Hakkında yazısı, sosyal puan, rozetler ve etkinlik geçmişi yalnızca profil sahibine açık.'}
      </Text>
    </Kart>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: TOUCH_MIN, minWidth: 160, borderRadius: Kose.k16, paddingHorizontal: Bosluk.b28, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  btnOff: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  btnOn: { backgroundColor: 'transparent', borderColor: Brand.line },
  btnReq: { backgroundColor: Brand.surfaceRaised, borderColor: Brand.line },
  btnCompact: { minWidth: 0, minHeight: 36, borderRadius: Kose.k16, paddingHorizontal: 13, borderWidth: 1.5, flexDirection: 'row', gap: 5 },
  btnOnCompact: { backgroundColor: Brand.yellowSoft },
  btnTextCompact: { fontSize: Yazi.kucuk },
  btnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b20, marginTop: Bosluk.b4 },
  stat: { alignItems: 'center', minWidth: 72 },
  statN: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.sayfa, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  divider: { width: 1, height: 32, backgroundColor: Brand.line },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.textMuted, marginBottom: Bosluk.b8 },
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, padding: Bosluk.b4, gap: Bosluk.b4 },
  segBtn: { flex: 1, minHeight: TOUCH_MIN - 4, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4 },
  segOn: { backgroundColor: Brand.yellow },
  segText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b8 },
  notice: { alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b14 },
  noticeTitle: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, marginTop: Bosluk.b6, color: Brand.text },
  noticeText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center' },
});
