import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openPerson } from '@/components/kimgeliyo/person';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { followActionFor, personSubtitle, type PersonSummary } from '@/lib/people-service';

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

/** Üye satırı: resim, ad, alt yazı; sağda düğme(ler). Satıra dokununca profil açılır. */
export function UyeSatiri({ person, right, testID }: { person: PersonSummary; right?: ReactNode; testID?: string }) {
  const sub = personSubtitle(person);
  const hidden = !person.can_see_details;
  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        onPress={() => openPerson(person.id)}
        accessibilityRole="button"
        accessibilityLabel={`${person.full_name}${hidden ? ', gizli profil' : ''}. Profili aç`}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
        <UyeAvatar person={person} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {person.full_name}
          </Text>
          {sub ? (
            <Text style={styles.sub} numberOfLines={1}>
              {sub}
              {person.follows_me && !hidden ? ' · Seni takip ediyor' : ''}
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
    } catch (e) {
      onError(errorToMessage(e, 'İşlem yapılamadı. Tekrar dene.'));
    }
  };
}

/** Küçük metin düğmesi (Kabul et, Reddet, Çıkar). */
export function KucukButon({
  label,
  onPress,
  primary,
  testID,
  a11y,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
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
      style={({ pressed }) => [styles.small, primary ? styles.smallOn : styles.smallOff, pressed && { opacity: 0.75 }]}>
      <Text style={[styles.smallText, { color: primary ? Brand.black : Brand.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontFamily: BrandFonts.bodySemiBold, color: Brand.black },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Brand.line },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 2 },
  small: { minHeight: 44, borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  smallOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  smallOff: { backgroundColor: Brand.surfaceRaised, borderColor: Brand.line },
  smallText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
});
