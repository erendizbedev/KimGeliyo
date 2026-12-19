import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { getToken } from '@/lib/auth-backend';

const LOGO = require('@/assets/images/logo-kapak.png');

/**
 * Etkinlik detayının üstündeki kapak (Tasarım 360): etkinlik görseli varsa o (oturum anahtarıyla okunur),
 * yoksa ya da yüklenemezse KimGeliyo? logosu aynı alanda.
 */
export function EtkinlikKapak({ url, testID = 'etkinlik-kapak' }: { url: string | null | undefined; testID?: string }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  // Yüklenemeyen adres: yalnızca o adres için logoya düşülür (yeni görselde tekrar denenir).
  const [hataliUrl, setHataliUrl] = useState<string | null>(null);
  const hata = !!url && hataliUrl === url;
  useEffect(() => {
    let canli = true;
    if (!url) return;
    getToken()
      .then((t) => canli && setToken(t))
      .catch(() => canli && setToken(null));
    return () => {
      canli = false;
    };
  }, [url]);

  if (url && !hata && token) {
    return (
      <View style={[styles.kutu, styles.gorselKutu]} testID={testID} accessible accessibilityRole="image" accessibilityLabel="Etkinlik görseli">
        <Image
          source={{ uri: url, headers: { Authorization: `Bearer ${token}` } }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          onError={() => setHataliUrl(url)}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  return (
    <View style={[styles.kutu, styles.logoKutu]} testID={`${testID}-logo`} accessible accessibilityRole="image" accessibilityLabel="KimGeliyo? logosu">
      <Image source={LOGO} style={styles.logo} contentFit="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { width: '100%', borderRadius: Kose.k24, overflow: 'hidden', backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, marginBottom: Bosluk.b12 },
  gorselKutu: { aspectRatio: 16 / 9 },
  logoKutu: { aspectRatio: 2.8, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.lavantaZemin },
  logo: { width: '78%', height: '60%' },
});
