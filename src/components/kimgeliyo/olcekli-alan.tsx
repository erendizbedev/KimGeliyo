import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { TASARIM_GENISLIGI } from "@/constants/olcek";
import { ETKIN_OLCEK } from "@/lib/arayuz-olcegi";

/**
 * Yerel ölçek (yeni-1 tasarımı; Profil, Premium, Ayarlar, KimGeliyo? nedir, SSS, Yasal, Bize ulaşın).
 * Genel küçültme (ARAYUZ_OLCEGI) bu alanın dışında aynen kalır; içerik burada büyütülür ki
 * yazı ve boşluklar tasarımdaki boya gelsin ve ekranı dikeyde doldursun. Sığmazsa orantılı küçülür:
 * kaydırma olmaz. Alt kısım (footer) en alta yaslanır.
 */
const TASARIM_TAVANI = 1.06;

function yuvarla(k: number): number {
  return Math.floor(k * 200) / 200;
}

export function OlcekliAlan({
  children,
  alt,
  icerikStili,
  altStili,
  altBosluk = 0,
  dondur,
}: {
  children: ReactNode;
  /** En alta yaslanan parça (ör. Çıkış yap, kimgeliyo.com). */
  alt?: ReactNode;
  icerikStili?: StyleProp<ViewStyle>;
  altStili?: StyleProp<ViewStyle>;
  /** Ekran biriminde alt boşluk (güvenli alan, alt menü). */
  altBosluk?: number;
  /** Klavye açıkken ölçek değişmez (alan daralınca yazı küçülmesin). */
  dondur?: boolean;
}) {
  const pencere = useWindowDimensions();
  const tasarim = Math.min(
    1.1,
    Math.max(0.85, pencere.width / TASARIM_GENISLIGI),
  );
  const tavan = (tasarim * TASARIM_TAVANI) / ETKIN_OLCEK;
  const [alan, setAlan] = useState({ w: pencere.width, h: 0 });
  const [govde, setGovde] = useState(0);
  const [altH, setAltH] = useState(0);
  const [k, setK] = useState(tavan);
  const deneme = useRef(0);

  useEffect(() => {
    deneme.current = 0;
  }, [alan.w, alan.h]);

  useEffect(() => {
    if (dondur || !alan.h || !govde) return;
    const icerik = govde + altH + altBosluk / k;
    const yeni = yuvarla(Math.min(tavan, alan.h / icerik));
    if (Math.abs(yeni - k) < 0.004) return;
    // Satır kırılması ölçeğe bağlı; birkaç denemede oturur, gidip gelmeyi önle.
    if (deneme.current > 6 && yeni > k) return;
    deneme.current += 1;
    setK(yeni);
  }, [alan.h, govde, altH, altBosluk, tavan, k, dondur]);

  const icW = alan.w / k;
  const icH = alan.h ? alan.h / k : undefined;
  return (
    <View
      style={
        dondur && alan.h
          ? { height: alan.h, overflow: "hidden" }
          : { flex: 1, overflow: "hidden" }
      }
      onLayout={(e: LayoutChangeEvent) => {
        if (dondur) return;
        const { width, height } = e.nativeEvent.layout;
        setAlan({ w: width, h: height });
      }}
    >
      <View
        style={{
          // Mutlak konum: iç alan dış kutunun boyunu büyütmez. Yoksa telefonda (ScrollView içinde) dış kutu
          // içerik kadar uzar, ölçek yeniden hesaplanır ve ekran titrer / alt kısım menünün altına taşar.
          position: "absolute",
          top: 0,
          left: 0,
          width: icW,
          height: icH,
          transform: alan.h
            ? [
                { translateX: (alan.w - icW) / 2 },
                { translateY: (alan.h - (icH ?? 0)) / 2 },
                { scale: k },
              ]
            : undefined,
        }}
      >
        <View
          style={icerikStili}
          onLayout={(e) => setGovde(e.nativeEvent.layout.height)}
        >
          {children}
        </View>
        <View style={{ flex: 1 }} />
        {alt ? (
          <View
            style={[altStili, { paddingBottom: altBosluk / k }]}
            onLayout={(e) =>
              setAltH(e.nativeEvent.layout.height - altBosluk / k)
            }
          >
            {alt}
          </View>
        ) : null}
      </View>
    </View>
  );
}
