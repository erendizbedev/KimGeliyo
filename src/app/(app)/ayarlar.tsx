import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { cikisSor } from '@/components/drawer/drawer-menu';
import { SecimHapi } from '@/components/drawer/secim-hapi';
import { SevdigimIkon, TonluIkonKutu, type SevdigimIkonAdi } from '@/components/drawer/sevdigim-ikon';
import { CizgiDugme, IkonKutu, OkIsareti, SayfaBasligi } from '@/components/sevdigim';
import { Toggle } from '@/components/sevdigim/dugme';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { YAZI_BOYUTU_CARPANI, YAZI_BOYUTU_SECENEKLERI } from '@/lib/erisilebilirlik';
import { useErisilebilirlik } from '@/lib/erisilebilirlik-context';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { PRIVACY_HINTS, PRIVACY_LABELS, PRIVACY_LEVELS, type ProfilePrivacy } from '@/lib/follow-service';
import { dokunus } from '@/lib/dokunus';
import { useUygulamaSesleri } from '@/lib/use-ses-tercihi';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { useTitresim } from '@/lib/use-titresim-tercihi';

/** Ayarlar (Sevdiğim Tasarım 55): lavanta bölüm başlıkları, gruplu kartlar, tonlu ikon kutuları, sade lavanta toggle. Görünüm: yazı boyutu ve yüksek kontrast (telefonda saklanır). */
export default function SettingsScreen() {
  const { signOut, newRecoveryCode, hasRecoveryCode, recoveryCode, profile } = useAuth();
  const { myPrivacy, setMyPrivacy } = useFollow();
  const [error, setError] = useState<{ yer: 'gizlilik' | 'kod'; metin: string } | null>(null);
  const [hasCode, setHasCode] = useState<boolean | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [sesAcik, sesAyarla, sesHata] = useUygulamaSesleri();
  const [titresimAcik, titresimAyarla] = useTitresim();
  const { yaziBoyutu, setYaziBoyutu, yuksekKontrast, setYuksekKontrast } = useErisilebilirlik();

  // Kod ekranı kapanınca (ya da açılışta) kodun olup olmadığı sunucudan okunur.
  useEffect(() => {
    if (recoveryCode) return;
    let active = true;
    hasRecoveryCode()
      .then((v) => active && setHasCode(v))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasRecoveryCode, recoveryCode]);

  async function onNewCode() {
    if (codeBusy) return;
    const ok = await confirmAction(
      hasCode === false ? 'Kurtarma kodu oluşturulsun mu?' : 'Yeni kurtarma kodu oluşturulsun mu?',
      hasCode === false ? 'Kod bir kez gösterilir. Güvenli bir yere yaz.' : 'Eski kodun artık çalışmaz. Yeni kodu güvenli bir yere yaz.',
      'Oluştur',
    );
    if (!ok) return;
    setError(null);
    setCodeBusy(true);
    try {
      await newRecoveryCode(); // Kod ekranı kendiliğinden açılır.
    } catch (e) {
      setError({ yer: 'kod', metin: errorToMessage(e, 'Kurtarma kodu oluşturulamadı.') });
    } finally {
      setCodeBusy(false);
    }
  }

  async function onPrivacy(p: ProfilePrivacy) {
    if (p === myPrivacy) return;
    setError(null);
    try {
      await setMyPrivacy(p);
    } catch (e) {
      setError({ yer: 'gizlilik', metin: errorToMessage(e, 'Ayar kaydedilemedi.') });
    }
  }

  async function cikis() {
    dokunus('uyari');
    if (await cikisSor()) await signOut();
  }

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Ayarlar" />

      <Etiket>Görünüm ve ses</Etiket>
      <View style={styles.card} testID="ayar-gorunum">
        <Row sol={<IkonKutu ikon="type" ton="lavanta" boyut={44} />} label="Yazı boyutu" sub="Bütün ekranlarda hemen değişir" />
        <SecimHapi
          etiket="Yazı boyutu"
          secili={yaziBoyutu}
          onSec={setYaziBoyutu}
          secenekler={YAZI_BOYUTU_SECENEKLERI.map((s) => ({
            anahtar: s.anahtar,
            etiket: s.etiket,
            erisim: `Yazı boyutu: ${s.etiket}`,
            testID: `ayar-yazi-${s.anahtar}`,
            ust: (acik) => (
              <View style={styles.ornekKutu} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={[styles.ornek, ornekBoyu(YAZI_BOYUTU_CARPANI[s.anahtar]), acik && { color: Brand.koyuYazi }]} allowFontScaling={false}>
                  Aa
                </Text>
              </View>
            ),
          }))}
        />
        <View style={[styles.cizgi, styles.cizgiAra]} />
        <Row
          sol={<IkonKutu ikon="eye" ton="mavi" boyut={44} />}
          label="Yüksek kontrast"
          sub="Yazılar ve kenarlar belirginleşir"
          sag={<Toggle testID="ayar-yuksek-kontrast" deger={yuksekKontrast} onDegis={setYuksekKontrast} etiket="Yüksek kontrast" />}
        />
        <View style={styles.cizgi} />
        <Row
          icon="ses"
          ton="nane"
          label="Uygulama sesleri"
          sub="Dokunuşlarda kısa sesler"
          sag={
            <Toggle
              testID="ayar-uygulama-sesleri"
              deger={sesAcik}
              onDegis={(v) => {
                sesAyarla(v);
                dokunus(v ? 'sesAcildi' : 'hafif');
              }}
              etiket="Uygulama sesleri"
            />
          }
        />
        {sesHata ? <KartHatasi>Ayar kaydedilemedi. Tekrar dene.</KartHatasi> : null}
        <View style={styles.cizgi} />
        <Row
          sol={<IkonKutu ikon="smartphone" ton="seftali" boyut={44} />}
          label="Titreşim"
          sub="Dokununca kısa titreşim"
          sag={
            <Toggle
              testID="ayar-titresim"
              deger={titresimAcik}
              onDegis={(v) => {
                titresimAyarla(v);
                if (v) dokunus('hafif');
              }}
              etiket="Titreşim"
            />
          }
        />
      </View>

      <Etiket>Gizlilik</Etiket>
      <View style={styles.card}>
        <Row icon="kilit" ton="pembe" label="Profil gizliliği" sub="Profilini kimler görsün?" />
        <SecimHapi
          etiket="Profil gizliliği"
          secili={myPrivacy}
          onSec={(p) => void onPrivacy(p)}
          secenekler={PRIVACY_LEVELS.map((p) => ({ anahtar: p, etiket: PRIVACY_LABELS[p], erisim: `Profil gizliliği: ${PRIVACY_LABELS[p]}`, testID: `gizlilik-${p}` }))}
        />
        <Text style={styles.ipucu} testID="gizlilik-aciklama">
          {PRIVACY_HINTS[myPrivacy]}
        </Text>
        {error?.yer === 'gizlilik' ? <KartHatasi>{error.metin}</KartHatasi> : null}
      </View>

      <Etiket>Hesap</Etiket>
      <View style={styles.card}>
        <Row
          testID="ayar-profil-duzenle"
          icon="kisi"
          ton="lavanta"
          label="Profili düzenle"
          sub={profile?.username ? `@${profile.username} · Ad, fotoğraf` : 'Ad, kullanıcı adı, fotoğraf'}
          // navigate Ayarlar'ın üstüne yeni sekmeler açar (geri yine Ayarlar'a gider); dismissTo alttaki sekmelere iner.
          onPress={() => router.dismissTo({ pathname: '/profil', params: { duzenle: '1' } })}
        />
        <View style={styles.cizgi} />
        <Row
          testID="ayar-kurtarma-kodu"
          icon="anahtar"
          ton="seftali"
          label="Kurtarma kodu"
          sub={hasCode === false ? 'Henüz kodun yok. Şifreni unutursan gerekir, şimdi oluştur.' : 'Şifreni unutursan hesabını bu kodla açarsın. Dokun, yeni kod al.'}
          onPress={onNewCode}
        />
        {error?.yer === 'kod' ? <KartHatasi>{error.metin}</KartHatasi> : null}
      </View>

      <CizgiDugme testID="profil-cikis" etiket="Çıkış yap" yukseklik={52} renk={Brand.pembe} ikon={<SevdigimIkon ad="cikis" renk={Brand.pembe} boyut={Ikon.orta * ETKIN_OLCEK} />} onPress={cikis} style={styles.cikis} />
    </Screen>
  );
}

/** "Aa" örneği o seçenekteki gerçek boyda (geçerli tercihten bağımsız): ölçek × seçeneğin çarpanı. */
function ornekBoyu(carpan: number) {
  const boy = Yazi.bolum * ETKIN_OLCEK * carpan;
  return { fontSize: boy, lineHeight: boy * 1.35 };
}

/** Kartın içinde, ilgili ayarın hemen altında duran hata. */
function KartHatasi({ children }: { children: string }) {
  return (
    <Text style={styles.hata} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

function Etiket({ children }: { children: string }) {
  return (
    <Text style={styles.label} accessibilityRole="header">
      {children}
    </Text>
  );
}

function Row({
  icon,
  sol,
  ton,
  label,
  sub,
  sag,
  onPress,
  testID,
}: {
  icon?: SevdigimIkonAdi;
  /** icon yerine hazır sol öğe (ör. IkonKutu). */
  sol?: ReactNode;
  ton?: PastelTon;
  label: string;
  sub: string;
  sag?: ReactNode;
  onPress?: () => void;
  testID?: string;
}) {
  const ic = (
    <>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {sol ?? (icon ? <TonluIkonKutu ad={icon} ton={ton ?? 'lavanta'} boyut={44} /> : null)}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowText}>
          {label}
        </Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      {sag ?? (onPress ? <OkIsareti /> : null)}
    </>
  );
  if (!onPress)
    return (
      <View testID={testID} style={styles.row}>
        {ic}
      </View>
    );
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. ${sub}`} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      {ic}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /** Bölüm başlığı BolumBasligi ile aynı ölçüde; rengi Tasarım 55'teki lavanta. */
  label: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, letterSpacing: -0.3, color: Brand.lavanta, marginTop: Bosluk.b10, marginBottom: Bosluk.b8 },
  card: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b2 },
  cizgi: { height: 1, backgroundColor: Brand.line, marginLeft: 58 },
  cizgiAra: { marginTop: Bosluk.b10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 58, paddingVertical: Bosluk.b6 },
  rowText: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  rowSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: Bosluk.b2 },
  hata: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.danger, paddingBottom: Bosluk.b10 },
  /** Üç örneğin yazısı aynı hizada dursun diye en büyük örneğin yüksekliği kadar yer. */
  ornekKutu: { height: 30, alignItems: 'center', justifyContent: 'center' },
  ornek: { fontFamily: BrandFonts.bold, color: Brand.text },
  ipucu: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, paddingTop: Bosluk.b10, paddingBottom: Bosluk.b10 },
  cikis: { marginTop: Bosluk.b14 },
});
