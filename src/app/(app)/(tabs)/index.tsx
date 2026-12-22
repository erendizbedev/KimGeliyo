import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BildirimIzniKarti } from '@/components/kimgeliyo/bildirim-izni-karti';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { etkinligiAc as open, etkinlikDurumu, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { AnaSayfaIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import {
  AvatarDizisi,
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  IkonKutu,
  Kart,
  SayfaBasligi,
} from '@/components/sevdigim';
import { dokunus } from '@/lib/dokunus';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { formatShortDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { selamMetni } from '@/lib/selamlama';
import { haftaBasi } from '@/lib/zaman-secici';
import { Bosluk, Kose } from '@/constants/olcu';

const GUN_MS = 86400e3;
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iki = (n: number) => String(n).padStart(2, '0');

/** "Cumartesi · 10:00" (bir hafta içinde gün adı, sonra "24 Ara · 10:00"). */
function gunSaat(iso: string, now: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const saat = `${iki(d.getHours())}:${iki(d.getMinutes())}`;
  const gun = d.getTime() - now < 6 * GUN_MS ? GUNLER[d.getDay()] : formatShortDate(iso).split(' · ')[0].split(' ').slice(1).join(' ');
  return `${gun} · ${saat}`;
}

/** Geri sayım (Tasarım 45): "2 gün 4 saat", 1 günden az "4 saat 12 dk", 1 saatten az "12 dk". */
function geriSayim(target: number, now: number): string {
  const ms = Math.max(0, target - now);
  const g = Math.floor(ms / GUN_MS);
  const h = Math.floor((ms % GUN_MS) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  if (g) return `${g} gün ${h} saat`;
  if (h) return `${h} saat ${m} dk`;
  return `${m} dk`;
}

/** Hiç etkinlik yokken kısa yol gösterici (uygulamanın gerçek akışı). */
const ADIMLAR: readonly { ikon: IconName; ton: PastelTon; baslik: string; alt: string }[] = [
  { ikon: 'calendar-days', ton: 'lavanta', baslik: 'Etkinlik oluştur', alt: 'Sebep, gün, saat ve yer seç.' },
  { ikon: 'send', ton: 'seftali', baslik: 'Davet et', alt: 'Takip ettiklerini çağır ya da linki paylaş.' },
  { ikon: 'users', ton: 'nane', baslik: 'Kim geliyor gör', alt: 'Yanıtlar ve geri sayım burada görünür.' },
];

/** Yeni etkinlik: alt menüdeki + ile aynı ses ve sayfa. */
function yeniEtkinlik() {
  dokunus('olustur');
  router.push('/yeni-etkinlik');
}

/**
 * Ana sayfa (Sevdiğim Tasarım 45; iyileştirme Madde 1, 3, 6, 9): saate göre selam + ad (Tasarım 355–358), bu haftaki davet sayısı,
 * tek öne çıkan gradyan kenarlı "Yaklaşan etkinlik" kartı (3D ikon, geri sayım, gelenler), gerçek veriden
 * "Önümüzdeki 7 gün" özeti, "Sıradaki buluşmalar" ve "Son buluşmalar". Hiç etkinlik yoksa yol gösteren boş ekran.
 * Canlı/parola kartları en üstte. Üst çubuk: logo + zil + menü (Profil alt menüde, ayrı avatar düğmesi yok).
 */
export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const { refreshNotifications } = useFollow();
  const [rsvpErr, setRsvpErr] = useState('');
  // Ana ekran her açıldığında etkinlikler ve bildirim rozeti sunucudan tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  const me = session?.userId;
  const { upcoming, invites, live: toClose, past } = etkinlikKumeleri(events, me, now);
  // Davetli olduğum, başlamış ve parolası olan etkinlik: parolayı girmem bekleniyor.
  const parolaBekleyen = events.filter((e) => needsParola(e, now));
  const gelecek = [...upcoming, ...invites].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const odak = gelecek[0];
  const digerleri = gelecek.slice(1, 4);
  const pzt = haftaBasi(new Date(now)).getTime();
  const buHaftaDavet = invites.filter((e) => {
    const t = Date.parse(e.startsAt);
    return t >= pzt && t < pzt + 7 * GUN_MS;
  }).length;
  const yediGunde = (e: KimGeliyoEvent) => {
    const t = Date.parse(e.startsAt);
    return t >= now && t < now + 7 * GUN_MS;
  };
  // Önümüzdeki 7 günün özeti (gerçek sayılar): yanıt bekleyen davet, geleceğim, düzenlediğim.
  const ozet: { sayi: number; etiket: string; ton: PastelTon }[] = [
    { sayi: invites.filter(yediGunde).length, etiket: 'Yanıt bekliyor', ton: 'seftali' },
    { sayi: upcoming.filter((e) => e.myRole !== 'owner' && yediGunde(e)).length, etiket: 'Geliyorsun', ton: 'nane' },
    { sayi: upcoming.filter((e) => e.myRole === 'owner' && yediGunde(e)).length, etiket: 'Senin etkinliğin', ton: 'lavanta' },
  ];
  // Son buluşmalar: kapanmış geçmiş etkinlikler (en yeni iki).
  const sonBulusmalar = past.filter((e) => e.closedAt).slice(0, 2);
  const hicYok = !events.length;
  const altYazi = eventsStatus !== 'ready' ? ' ' : buHaftaDavet ? `Bu hafta ${buHaftaDavet} davetin var` : 'Bu hafta yeni davetin yok';

  /** Davete hızlı yanıt: Etkinlikler ekranındaki aynı istek ve aynı sesler. */
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    setRsvpErr('');
    respond(e.id, rsvp)
      .then(() => {
        dokunus(rsvp === 'going' ? 'geliyorum' : 'gelemem');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setRsvpErr(errorToMessage(err, 'Kaydedilemedi.'));
        dokunus('olmadi');
      });
  };

  return (
    <Screen onRefresh={refreshEvents} header={<AppHeader back={false} />}>
      <SayfaBasligi tekSatir baslik={selamMetni(firstName, new Date(now))} alt={altYazi} />

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <View style={styles.akis}>
          <BildirimIzniKarti events={events} />

          {toClose.map((e) => (
            <CanliKart key={e.id} e={e} now={now} metin="Kim geldi? Katılımı işaretle, etkinliği kapat." dugme="Yoklamayı başlat" ikon="bell-ring" />
          ))}
          {parolaBekleyen.map((e) => (
            <CanliKart key={`parola-${e.id}`} testID="parola-gir-karti" e={e} now={now} metin="Etkinlik başladı. Düzenleyenin verdiği parolayı gir." dugme="Parolayı gir" ikon="lock" />
          ))}

          {odak ? (
            <OdakKarti e={odak} me={me} now={now} onYanit={(r) => yanitla(odak, r)} />
          ) : hicYok ? (
            <BosDurumKarti
              testID="ana-bos"
              ikon="party-popper"
              baslik="Henüz buluşman yok"
              aciklama="Bir sebep seç, takip ettiklerini davet et. Gelenler ve geri sayım burada görünür."
              eylemler={
                <>
                  <GradyanDugme etiket="Etkinlik oluştur" ikon="plus" testID="ana-yeni-etkinlik" onPress={yeniEtkinlik} />
                  <CizgiDugme etiket="Arkadaş bul" ikon="user-plus" testID="ana-arkadas-bul" onPress={() => router.navigate('/arkadaslar')} />
                </>
              }
            />
          ) : (
            <Kart testID="ana-yeni-etkinlik" etiket="Yaklaşan etkinlik yok. Yeni etkinlik oluştur" onPress={yeniEtkinlik}>
              <View style={styles.bosSatir}>
                <IkonKutu ikon="plus" ton="lavanta" boyut={56} />
                <View style={styles.esnek}>
                  <Text style={styles.satirBaslik}>Yaklaşan etkinlik yok</Text>
                  <Text style={styles.satirAlt}>Bir sebep seç, arkadaşlarını çağır.</Text>
                </View>
              </View>
            </Kart>
          )}
          {rsvpErr ? <Text style={styles.hata}>{rsvpErr}</Text> : null}

          {hicYok ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Nasıl işler?" />
              <Kart dolgu={Bosluk.b16}>
                {ADIMLAR.map((a, i) => (
                  <View key={a.baslik} style={[styles.satir, i > 0 && styles.ust12]} accessible accessibilityLabel={`${i + 1}. adım: ${a.baslik}. ${a.alt}`}>
                    <IkonKutu ikon={a.ikon} ton={a.ton} boyut={44} />
                    <View style={styles.esnek}>
                      <Text style={styles.adimBaslik} maxFontSizeMultiplier={1.25}>
                        {a.baslik}
                      </Text>
                      <Text style={styles.satirAlt} maxFontSizeMultiplier={1.25}>
                        {a.alt}
                      </Text>
                    </View>
                  </View>
                ))}
              </Kart>
            </View>
          ) : null}

          {!hicYok ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Önümüzdeki 7 gün" />
              <View style={styles.ozetSatir}>
                {ozet.map((o) => (
                  <View key={o.etiket} style={styles.ozetKutu} accessible accessibilityLabel={`${o.etiket}: ${o.sayi}`}>
                    <Text style={[styles.ozetSayi, { color: o.sayi ? Brand[o.ton] : Brand.textMuted }]} maxFontSizeMultiplier={1.2}>
                      {o.sayi}
                    </Text>
                    <Text style={styles.ozetEtiket} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                      {o.etiket}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {digerleri.length ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Sıradaki buluşmalar" onTumu={() => router.navigate('/etkinlikler')} testID="ana-tum-etkinlikler" />
              <View style={styles.liste}>
                {digerleri.map((e) => (
                  <DigerSatir key={e.id} e={e} me={me} now={now} />
                ))}
              </View>
            </View>
          ) : null}

          {sonBulusmalar.length ? (
            <View style={styles.bolum}>
              <BolumBasligi
                baslik="Son buluşmalar"
                onTumu={() =>
                  router.navigate({
                    pathname: '/etkinlikler',
                    params: { sekme: 'gecmis' },
                  })
                }
                testID="ana-tum-gecmis"
              />
              <View style={styles.liste}>
                {sonBulusmalar.map((e) => (
                  <GecmisSatir key={e.id} e={e} now={now} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}
      {eventsStatus === 'loading' ? <AnaSayfaIskelet /> : null}
    </Screen>
  );
}

/** "Son buluşmalar" satırı: 3D ikon, başlık, "3 gün önce · 4 kişi geldi". */
function GecmisSatir({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const geldi = e.invitees.filter((p) => p.attended === true).length;
  const alt = [`${gecenSure(e.startsAt, now)} önce`, geldi ? `${geldi} kişi geldi` : e.location?.name].filter(Boolean).join(' · ');
  return (
    <Kart testID={`ana-gecmis-${e.id}`} etiket={`${e.title}, ${alt}`} onPress={() => open(e)} dolgu={Bosluk.b14}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={48} />
        <View style={styles.esnek}>
          <Text style={styles.satirBaslik} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Text style={styles.satirAlt} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {alt}
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={Brand.textMuted} strokeWidth={2.4} />
      </View>
    </Kart>
  );
}

/** "Sıradaki buluşmalar" satırı (Tasarım 45): 3D ikon, başlık, "Gün · saat · durum", sağda ok. */
function DigerSatir({ e, me, now }: { e: KimGeliyoEvent; me: string | undefined; now: number }) {
  const durum = etkinlikDurumu(e, me);
  const alt = [gunSaat(e.startsAt, now), durum.t === 'Geliyorum' ? 'Geliyorsun' : durum.t].join(' · ');
  return (
    <Kart testID={`ana-siradaki-${e.id}`} etiket={`${e.title}, ${alt}`} onPress={() => open(e)} dolgu={Bosluk.b14}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.esnek}>
          <Text style={styles.satirBaslik} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Text style={styles.satirAlt} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {alt}
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={Brand.text} strokeWidth={2.4} />
      </View>
    </Kart>
  );
}

/** Yaklaşan etkinlik kartı (Tasarım 45): gradyan kenar, nane hap, 3D ikon, başlık, gün · saat · yer, geri sayım, gelenler ve ok. */
function OdakKarti({ e, me, now, onYanit }: { e: KimGeliyoEvent; me: string | undefined; now: number; onYanit: (r: 'going' | 'notGoing') => void }) {
  const davet = e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going';
  const sahip = (e.owner.full_name || e.owner.username || '').split(' ')[0];
  const going = e.invitees.filter((p) => p.rsvp === 'going');
  const adlar = going.map((p) => p.full_name || p.username || '?');
  const meta = [gunSaat(e.startsAt, now), e.location?.name].filter(Boolean).join(' · ');
  return (
    <GradyanKenarKart testID="ana-odak-karti" dolgu={Bosluk.b20}>
      <Pressable onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={`${e.title}, ${meta}`}>
        <View style={styles.odakUst}>
          <Hap etiket={davet ? `Davet · ${sahip}` : 'Yaklaşan etkinlik'} ton={davet ? 'seftali' : 'nane'} tur="cerceve" nokta style={styles.hapKisit} />
          <EtkinlikIkonu reason={e.reason} boyut={92} />
        </View>
        <Text style={styles.odakBaslik} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {e.title}
        </Text>
        <Text style={styles.meta} numberOfLines={2} maxFontSizeMultiplier={1.25}>
          {meta}
        </Text>
        <Text style={styles.kalan}>Başlamasına kalan</Text>
        <GradyanYazi boyut={44}>{geriSayim(Date.parse(e.startsAt), now)}</GradyanYazi>
      </Pressable>
      <View style={styles.gelenler}>
        {adlar.length ? <AvatarDizisi adlar={adlar} en={5} boyut={34} /> : null}
        <Text style={styles.gelenSayi} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {e.counts.going ? `${e.counts.going} kişi geliyor` : 'Henüz gelen yok'}
        </Text>
        <OkDugme
          onPress={() => {
            dokunus('hafif');
            open(e);
          }} etiket={`${e.title} etkinliğini aç`} />
      </View>
      {davet ? (
        <View style={styles.dugmeler}>
          <CizgiDugme etiket="Gelemem" yukseklik={52} renk={Brand.pembe} testID="ana-gelemem" onPress={() => onYanit('notGoing')} style={styles.yarim} />
          <GradyanDugme etiket="Geliyorum" yukseklik={52} ikon="check" testID="ana-geliyorum" onPress={() => onYanit('going')} style={styles.yarim} />
        </View>
      ) : null}
    </GradyanKenarKart>
  );
}

/** Kartın sağ altındaki yuvarlak ok düğmesi: sade lavanta (gradyan kartın kenarında ve geri sayımda kalır). */
function OkDugme({ onPress, etiket }: { onPress: () => void; etiket: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiket} testID="ana-odak-ac" style={({ pressed }) => [styles.ok, pressed && styles.basili]}>
      <Icon name="chevron-right" size={24} color={Brand.koyuYazi} strokeWidth={2.8} />
    </Pressable>
  );
}

/** Başlamış etkinlik (yoklama ya da parola bekleyen): gradyan kenarlı CANLI kart. */
function CanliKart({ e, now, metin, dugme, ikon, testID }: { e: KimGeliyoEvent; now: number; metin: string; dugme: string; ikon: 'bell-ring' | 'lock'; testID?: string }) {
  return (
    <Kart testID={testID} dolgu={Bosluk.b18} style={styles.canli}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.esnek}>
          <Hap etiket={`CANLI · ${gecenSure(e.startsAt, now)} önce başladı`} ton="pembe" nokta style={styles.hapKisit} />
          <Text style={[styles.satirBaslik, styles.ust6]} numberOfLines={2}>
            {e.title} başladı
          </Text>
        </View>
      </View>
      <Text style={[styles.satirAlt, styles.ust12]}>{metin}</Text>
      <GradyanDugme etiket={dugme} ikon={ikon} yukseklik={52} onPress={() => open(e)} style={styles.ust12} />
    </Kart>
  );
}

const styles = StyleSheet.create({
  akis: { gap: Bosluk.b14 },
  esnek: { flex: 1, minWidth: 0 },
  odakUst: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Bosluk.b12 },
  hapKisit: { flexShrink: 1, maxWidth: '100%' },
  odakBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 34, letterSpacing: -0.5, color: Brand.text, marginTop: Bosluk.b12 },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.kart + 1, lineHeight: 23, color: Brand.textMuted, marginTop: Bosluk.b8 },
  kalan: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin + 1, color: Brand.textMuted, marginTop: Bosluk.b14 },
  gelenler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  gelenSayi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  ok: {
    width: TOUCH_MIN + Bosluk.b4,
    height: TOUCH_MIN + Bosluk.b4,
    borderRadius: Kose.tam,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.lavanta,
  },
  basili: { opacity: 0.85 },
  canli: { borderColor: Brand.pembe },
  ozetSatir: { flexDirection: 'row', gap: Bosluk.b10 },
  ozetKutu: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Bosluk.b14,
    paddingHorizontal: Bosluk.b12,
    borderRadius: Kose.k20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  ozetSayi: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 34, letterSpacing: -0.5 },
  ozetEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 18, color: Brand.textMuted, marginTop: Bosluk.b2 },
  bolum: { marginTop: -Bosluk.b10 },
  dugmeler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b16 },
  yarim: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  liste: { gap: Bosluk.b10 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  bosSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  satirBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, letterSpacing: -0.2, color: Brand.text },
  adimBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, lineHeight: 22, color: Brand.text },
  satirAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.textMuted, marginTop: Bosluk.b2 },
  ust6: { marginTop: Bosluk.b6 },
  ust12: { marginTop: Bosluk.b12 },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
});
