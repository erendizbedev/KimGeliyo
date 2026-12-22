import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { openPerson } from '@/components/kimgeliyo/person';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { followActionFor, personSubtitle, type PersonSummary } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';
import { dokunus } from '@/lib/dokunus';

/** Sunucudaki üyenin resmi: fotoğrafı varsa o, yoksa adının baş harfi. */
export function UyeAvatar({ person, size }: { person: Pick<PersonSummary, 'full_name' | 'avatar_url'>; size: number }) {
  const uri = person.avatar_url;
  if (uri && /^https:\/\//i.test(uri)) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.initialText, { fontSize: size * 0.42 }]}>{person.full_name.charAt(0).toLocaleUpperCase('tr')}</Text>
    </View>
  );
}

/**
 * Üye satırı (tasarım 25): resim, ad, @kullanıcı adı ya da kilitli "Gizli profil", "Seni takip ediyor";
 * sağda düğme(ler). `ListeKarti` içinde durur (çizgileri kart koyar). Satıra dokununca profil açılır.
 */
export function UyeSatiri({ person, right, testID }: { person: PersonSummary; right?: ReactNode; testID?: string }) {
  const hidden = !person.can_see_details;
  const sub = hidden ? '' : personSubtitle(person);
  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        onPress={() => openPerson(person.id)}
        accessibilityRole="button"
        accessibilityLabel={`${person.full_name}${hidden ? ', gizli profil' : ''}. Profili aç`}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
        <UyeAvatar person={person} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {person.full_name}
          </Text>
          {hidden ? (
            <View style={styles.lockLine}>
              <Icon name="lock" size={13} color={Brand.textMuted} strokeWidth={2.2} />
              <Text style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                Gizli profil
              </Text>
            </View>
          ) : sub ? (
            <Text style={[styles.sub, styles.subLine]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {sub}
              {person.follows_me ? (
                <>
                  {' · '}
                  <Text style={styles.followsMe}>Seni takip ediyor</Text>
                </>
              ) : null}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

/**
 * Takip butonuna basınca: "Takip et" istek gönderir; "İstek gönderildi" ve "Takiptesin"
 * kısa bir onaydan sonra isteği geri alır / takibi bırakır. Hata `onError` ile Türkçe döner.
 */
export function useFollowPress(onError: (message: string) => void) {
  const { toggleFollow, person } = useFollow();
  return async (id: string, name: string) => {
    const action = followActionFor(person(id)?.status ?? 'none');
    if (action === 'cancel' && !(await confirmAction('İsteği geri al?', `${name} için gönderdiğin takip isteği geri alınacak.`, 'Geri al'))) return;
    if (action === 'unfollow' && !(await confirmAction('Takibi bırak?', `${name} artık takip ettiklerin arasında olmayacak.`, 'Bırak'))) return;
    try {
      onError('');
      await toggleFollow(id);
      dokunus(action === 'cancel' || action === 'unfollow' ? 'uyari' : 'hafif');
    } catch (e) {
      dokunus('olmadi');
      onError(errorToMessage(e, 'İşlem yapılamadı. Tekrar dene.'));
    }
  };
}

/** Küçük metin düğmesi (Kabul et, Reddet, Çıkar). `hap`: liste kartındaki yuvarlak, çerçeveli küçük hal (tasarım 25). */
export function KucukButon({
  label,
  onPress,
  primary,
  hap,
  testID,
  a11y,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  hap?: boolean;
  testID?: string;
  a11y?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      style={({ pressed }) => [styles.small, primary ? styles.smallOn : styles.smallOff, hap && (primary ? styles.hap : styles.hapOff), pressed && { opacity: 0.75 }]}>
      <Text style={[styles.smallText, hap && styles.hapText, { color: primary ? Brand.black : Brand.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontFamily: BrandFonts.bodySemiBold, color: Brand.black },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, minHeight: 62, paddingVertical: Bosluk.b10, paddingHorizontal: Bosluk.b14 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  right: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  name: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  subLine: { marginTop: Bosluk.b2 },
  lockLine: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, marginTop: Bosluk.b2 },
  followsMe: { fontFamily: BrandFonts.bodyMedium, color: Brand.success },
  small: { minHeight: 44, borderRadius: Kose.k12, paddingHorizontal: Bosluk.b12, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  smallOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  smallOff: { backgroundColor: Brand.surfaceRaised, borderColor: Brand.line },
  smallText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
  hap: { minHeight: 36, borderRadius: Kose.k16, paddingHorizontal: 13, borderWidth: 1.5 },
  hapOff: { minHeight: 36, borderRadius: Kose.k16, paddingHorizontal: 13, borderWidth: 1.5, backgroundColor: 'transparent' },
  hapText: { fontSize: Yazi.kucuk },
});
