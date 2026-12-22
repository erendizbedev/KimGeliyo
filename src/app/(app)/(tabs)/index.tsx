import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BildirimIzniKarti } from '@/components/kimgeliyo/bildirim-izni-karti';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { etkinligiAc as open, etkinlikDurumu, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { AnaSayfaIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { KisiAvatar } from '@/components/profil/sevdigim-profil';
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
  OkIsareti,
  SayfaBasligi,
} from '@/components/sevdigim';
import { dokunus } from '@/lib/dokunus';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { YAZI_CARPANI } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { formatShortDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { notificationEventId, notificationText, timeAgo, type AppNotification } from '@/lib/people-service';
import { selamMetni } from '@/lib/selamlama';
import { haftaBasi } from '@/lib/zaman-secici';
import { Bosluk, Kose } from '@/constants/olcu';

const GUN_MS = 86400e3;
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iki = (n: number) => String(n).padStart(2, '0');

/** "Bugün · 19:10", "Yarın · 10:00", bir hafta içinde "Cumartesi · 10:00", sonra "24 Ara · 10:00". */
function gunSaat(iso: string, now: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const saat = `${iki(d.getHours())}:${iki(d.getMinutes())}`;
  const bugun = new Date(now);
  const kacGun = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()).getTime()) / GUN_MS);
  const gun =
    kacGun === 0
      ? 'Bugün'
      : kacGun === 1
        ? 'Yarın'
        : d.getTime() - now < 6 * GUN_MS
          ? GUNLER[d.getDay()]
          : formatShortDate(iso).split(' · ')[0].split(' ').slice(1).join(' ');
  return `${gun} · ${saat}`;
}

/** Geri sayım (Tasarım 45): "2 gün 4 saat", 1 günden az "4 saat 12 dk", 1 saatten az "12 dk". */
function geriSayim(target: number, now: number): string {
  const ms = Math.max(0, target - now);
  const g = Math.floor(ms / GUN_MS);
  const h = Math.floor((ms % GUN_MS) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  if (g) return h ? `${g} gün ${h} saat` : `${g} gün`;
  if (h) return m ? `${h} saat ${m} dk` : `${h} saat`;
  return `${m} dk`;
}

/** Hiç etkinlik yokken kısa yol gösterici (uygulamanın gerçek akışı). */
const ADIMLAR: readonly { ikon: IconName; ton: PastelTon; baslik: string; alt: string }[] = [
  { ikon: 'calendar-days', ton: 'lavanta', baslik: 'Etkinlik oluştur', alt: 'Sebep, gün, saat ve yer seç.' },
  { ikon: 'send', ton: 'seftali', baslik: 'Davet et', alt: 'Takip ettiklerini çağır ya da linki paylaş.' },
  { ikon: 'users', ton: 'nane', baslik: 'Kim geliyor gör', alt: 'Yanıtlar ve geri sayım burada görünür.' },
];

/** "Arkadaşlarından haberler"e giren hareketler (davet, takip isteği ve iptal Bildirimler'de kalır). */
const HABER_TURLERI: readonly string[] = ['event_rsvp', 'event_comment', 'event_reaction', 'follow_accepted'];
/** Bundan eski hareket haber sayılmaz. */
const HABER_OMRU_MS = 14 * GUN_MS;
const HABER_AD_SINIRI = 26;

/** Haber satırının metni: çok uzun etkinlik adı kelime sınırında kısalır ki cümlenin sonu (katılıyor, yorum yazdı) kesilmesin. */
function haberMetni(n: AppNotification): string {
  const ad = n.event?.title?.trim() ?? '';
  if (!n.event || ad.length <= HABER_AD_SINIRI) return notificationText(n) ?? '';
  const kisa = ad.slice(0, HABER_AD_SINIRI).replace(/\s+\S*$/, '');
  return notificationText({ ...n, event: { ...n.event, title: `${kisa}…` } }) ?? '';
}

/** Yeni etkinlik: alt menüdeki + ile aynı ses ve sayfa. */
function yeniEtkinlik() {
  dokunus('olustur');
  router.push('/yeni-etkinlik');
}

/**
 * Ana sayfa (Sevdiğim Tasarım 45; iyileştirme Madde 1, 3, 6, 9): saate göre selam + ad (Tasarım 355–358), bu haftaki davet sayısı,
 * tek öne çıkan gradyan kenarlı "Yaklaşan etkinlik" kartı (3D ikon, geri sayım, gelenler), gerçek veriden
 * tek satırlık 7 gün özeti, "Sıradaki etkinlikler", "Arkadaşlarından haberler" ve "Son etkinlikler".
 * Hiç etkinlik yoksa yol gösteren boş ekran.
 * Canlı/parola kartları en üstte. Üst çubuk: logo + zil + menü (Profil alt menüde, ayrı avatar düğmesi yok).
 */
export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const { notifications, refreshNotifications, markNotificationRead } = useFollow();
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
  // Önümüzdeki 7 günün özeti (gerçek sayılar, 0 olanlar yazılmaz). Tek etkinlik varsa öne çıkan kart zaten onu anlatır.
  const ozet: { sayi: number; etiket: string; ton: PastelTon }[] = [
    { sayi: invites.filter(yediGunde).length, etiket: 'davet', ton: 'seftali' as const },
    { sayi: upcoming.filter((e) => e.myRole !== 'owner' && yediGunde(e)).length, etiket: 'katılım', ton: 'nane' as const },
    { sayi: upcoming.filter((e) => e.myRole === 'owner' && yediGunde(e)).length, etiket: 'düzenlediğin', ton: 'lavanta' as const },
  ].filter((o) => o.sayi > 0);
  const ozetVar = ozet.reduce((t, o) => t + o.sayi, 0) > 1;
  const hicYok = !events.length;
  // Arkadaş hareketleri: zaten yüklü bildirimlerden en yeni iki (yeni istek yok).
  const haberler = notifications
    .filter((n) => HABER_TURLERI.includes(n.type) && n.user?.id !== me && now - n.created_at < HABER_OMRU_MS && !!notificationText(n))
    .sort((a, b) => b.created_at - a.created_at)
    .slice(0, 2);
  // Son etkinlikler: kapanmış geçmiş etkinlikler (en yeni iki; haber varsa sayfa uzamasın diye bir, gerisi "Tümü"nde).
  const sonEtkinlikler = past.filter((e) => e.closedAt).slice(0, haberler.length ? 1 : 2);
  // Ekranda tek gradyan ana düğme: başlamış etkinlik varsa o, yoksa öne çıkan kart.
  const canliVar = toClose.length + parolaBekleyen.length > 0;
  const altYazi =
    eventsStatus === 'error'
      ? undefined
      : eventsStatus !== 'ready'
        ? ' '
        : buHaftaDavet
          ? `Bu hafta ${buHaftaDavet} davetin var`
          : hicYok
            ? 'İlk etkinliğini kurmaya hazır mısın?'
            : 'Bu hafta yeni davetin yok';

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

  /** Habere dokununca: okundu say, etkinliği aç; etkinliği yoksa Bildirimler. */
  const haberiAc = (n: AppNotification) => {
    const id = notificationEventId(n);
    if (!id) return router.push('/bildirimler');
    void markNotificationRead(n.id);
    router.push({ pathname: '/etkinlik/[id]', params: { id } });
  };

  return (
    <Screen onRefresh={refreshEvents} header={<AppHeader back={false} />}>
      <SayfaBasligi tekSatir baslik={selamMetni(firstName, new Date(now))} alt={altYazi} />

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <View style={styles.akis}>
          {toClose.map((e, i) => (
            <CanliKart key={e.id} ana={i === 0} e={e} now={now} metin="Kim geldi? Katılımı işaretle, etkinliği kapat." dugme="Yoklamayı başlat" ikon="bell-ring" />
          ))}
          {parolaBekleyen.map((e, i) => (
            <CanliKart key={`parola-${e.id}`} ana={i === 0 && !toClose.length} testID="parola-gir-karti" e={e} now={now} metin="Etkinlik başladı. Düzenleyenin verdiği parolayı gir." dugme="Parolayı gir" ikon="lock" />
          ))}

          {odak ? (
            <OdakKarti e={odak} me={me} now={now} ana={!canliVar} onYanit={(r) => yanitla(odak, r)} />
          ) : hicYok ? (
            <BosDurumKarti
              testID="ana-bos"
              ikon="party-popper"
              baslik="Henüz etkinliğin yok"
              aciklama="Bir sebep seç, takip ettiklerini davet et. Gelenler ve geri sayım burada görünür."
              eylemler={
                <>
                  <GradyanDugme etiket="Etkinlik oluştur" ikon="plus" testID="ana-yeni-etkinlik" onPress={yeniEtkinlik} />
                  <CizgiDugme etiket="Arkadaş bul" ikon="user-plus" testID="ana-arkadas-bul" onPress={() => router.navigate('/arkadaslar')} />
                </>
              }
            />
          ) : (
            <SiradaNeVar son={sonEtkinlikler[0]} ana={!canliVar} />
          )}
          {rsvpErr ? (
            <Text style={styles.hata} accessibilityLiveRegion="polite">
              {rsvpErr}
            </Text>
          ) : null}

          <BildirimIzniKarti events={events} />

          {ozetVar ? (
            <View
              testID="ana-ozet"
              style={styles.ozet}
              accessible
              accessibilityLabel={`Önümüzdeki 7 gün: ${ozet.map((o) => `${o.sayi} ${o.etiket}`).join(', ')}`}>
              <Text style={styles.ozetYazi} maxFontSizeMultiplier={1.2}>
                7 gün içinde
              </Text>
              {ozet.map((o) => (
                <Text key={o.etiket} style={styles.ozetYazi} maxFontSizeMultiplier={1.2}>
                  <Text style={[styles.ozetSayi, { color: Brand[o.ton] }]}>{o.sayi}</Text> {o.etiket}
                </Text>
              ))}
            </View>
          ) : null}

          {hicYok ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Nasıl işler?" />
              <Kart dolgu={Bosluk.b14}>
                {ADIMLAR.map((a, i) => (
                  <View key={a.baslik} style={[styles.satir, i > 0 && styles.ust8]} accessible accessibilityLabel={`${i + 1}. adım: ${a.baslik}. ${a.alt}`}>
                    <IkonKutu ikon={a.ikon} ton={a.ton} boyut={44} />
                    <View style={styles.esnek}>
                      <Text style={styles.satirBaslik} maxFontSizeMultiplier={1.25}>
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

          {digerleri.length ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Sıradaki etkinlikler" onTumu={() => router.navigate('/etkinlikler')} testID="ana-tum-etkinlikler" />
              <View style={styles.liste}>
                {digerleri.map((e) => (
                  <DigerSatir key={e.id} e={e} me={me} now={now} />
                ))}
              </View>
            </View>
          ) : null}

          {haberler.length ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Arkadaşlarından haberler" onTumu={() => router.push('/bildirimler')} testID="ana-tum-haberler" />
              <Kart dolgu={Bosluk.b14} testID="ana-haberler">
                {haberler.map((n, i) => (
                  <HaberSatiri key={n.id} n={n} now={now} ilk={i === 0} onPress={() => haberiAc(n)} />
                ))}
              </Kart>
            </View>
          ) : null}

          {sonEtkinlikler.length ? (
            <View style={styles.bolum}>
              <BolumBasligi
                baslik="Son etkinlikler"
                onTumu={() =>
                  router.navigate({
                    pathname: '/etkinlikler',
                    params: { sekme: 'gecmis' },
                  })
                }
                testID="ana-tum-gecmis"
              />
              <View style={styles.liste}>
                {sonEtkinlikler.map((e) => (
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

/** "Son etkinlikler" satırı: 3D ikon, başlık, "3 gün önce · 4 kişi geldi". */
function GecmisSatir({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const geldi = e.invitees.filter((p) => p.attended === true).length;
  const alt = [`${gecenSure(e.startsAt, now)} önce`, geldi ? `${geldi} kişi geldi` : e.location?.name].filter(Boolean).join(' · ');
  return (
    <Kart testID={`ana-gecmis-${e.id}`} etiket={`${e.title}, ${alt}`} onPress={() => open(e)} dolgu={Bosluk.b14}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={48} />
        <View style={styles.esnek}>
          <Text style={styles.satirBaslik} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Text style={styles.satirAlt} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {alt}
          </Text>
        </View>
        <OkIsareti />
      </View>
    </Kart>
  );
}

/** "Sıradaki etkinlikler" satırı (Tasarım 45): 3D ikon, başlık, "Gün · saat · durum", sağda ok. */
function DigerSatir({ e, me, now }: { e: KimGeliyoEvent; me: string | undefined; now: number }) {
  const durum = etkinlikDurumu(e, me);
  const alt = [gunSaat(e.startsAt, now), durum.t === 'Geliyorum' ? 'Geliyorsun' : durum.t].join(' · ');
  return (
    <Kart testID={`ana-siradaki-${e.id}`} etiket={`${e.title}, ${alt}`} onPress={() => open(e)} dolgu={Bosluk.b14}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={48} />
        <View style={styles.esnek}>
          <Text style={styles.satirBaslik} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Text style={styles.satirAlt} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {alt}
          </Text>
        </View>
        <OkIsareti />
      </View>
    </Kart>
  );
}

/** Arkadaş hareketi satırı: avatar, "Elif Yılmaz "Kahve" etkinliğine katılıyor", "9 sa önce", ok. */
function HaberSatiri({ n, now, ilk, onPress }: { n: AppNotification; now: number; ilk: boolean; onPress: () => void }) {
  const zaman = timeAgo(n.created_at, now);
  return (
    <Pressable
      testID={`ana-haber-${n.id}`}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={`${notificationText(n) ?? ''}. ${zaman}`}
      style={({ pressed }) => [styles.satir, !ilk && styles.haberAyrac, pressed && styles.basili]}>
      <KisiAvatar ad={n.user?.full_name ?? '?'} url={n.user?.avatar_url} boyut={48} />
      <View style={styles.esnek}>
        <Text style={styles.haberMetin} numberOfLines={4} maxFontSizeMultiplier={1.25}>
          {haberMetni(n)}
        </Text>
        <Text style={styles.haberZaman} maxFontSizeMultiplier={1.25}>
          {zaman}
        </Text>
      </View>
      <OkIsareti />
    </Pressable>
  );
}

/** Yaklaşan etkinlik yokken sıcak bir sonraki adım: son etkinliğin gerçek sonucu ve "Etkinlik oluştur". */
function SiradaNeVar({ son, ana }: { son: KimGeliyoEvent | undefined; ana: boolean }) {
  const geldi = son?.invitees.filter((p) => p.attended === true).length ?? 0;
  const Dugme = ana ? GradyanDugme : CizgiDugme;
  return (
    <Kart testID="ana-sirada-ne-var" dolgu={Bosluk.b18}>
      <View style={styles.satir}>
        <IkonKutu ikon="party-popper" ton="lavanta" boyut={56} />
        <View style={styles.esnek}>
          <Text style={styles.siradaBaslik} accessibilityRole="header" maxFontSizeMultiplier={1.25}>
            Sıradaki planı sen kur
          </Text>
          <Text style={styles.satirAlt} maxFontSizeMultiplier={1.25}>
            {son && geldi ? `Son etkinlikte ${geldi} kişi bir aradaydı. Yenisi için bir sebep seç, herkesi çağır.` : 'Bir sebep seç, gününü belirle, arkadaşlarını çağır.'}
          </Text>
        </View>
      </View>
      <Dugme etiket="Etkinlik oluştur" ikon="plus" testID="ana-yeni-etkinlik" onPress={yeniEtkinlik} style={styles.ust12} />
    </Kart>
  );
}

/** Yaklaşan etkinlik kartı (Tasarım 45): gradyan kenar, nane hap, 3D ikon, başlık, gün · saat · yer, geri sayım, gelenler ve ok. */
function OdakKarti({ e, me, now, ana, onYanit }: { e: KimGeliyoEvent; me: string | undefined; now: number; ana: boolean; onYanit: (r: 'going' | 'notGoing') => void }) {
  const davet = e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going';
  const sahip = (e.owner.full_name || e.owner.username || '').split(' ')[0];
  const going = e.invitees.filter((p) => p.rsvp === 'going');
  const adlar = going.map((p) => p.full_name || p.username || '?');
  // Dar ekranda ya da büyük yazıda daha az avatar: "6 kişi geliyor" tek satırda kalsın.
  const { width, fontScale } = useWindowDimensions();
  const genislik = width / (Math.min(fontScale, 1.2) * YAZI_CARPANI);
  const enAvatar = genislik >= 340 ? 4 : genislik >= 270 ? 3 : 2;
  const meta = [gunSaat(e.startsAt, now), e.location?.name].filter(Boolean).join(' · ');
  return (
    <GradyanKenarKart testID="ana-odak-karti" dolgu={Bosluk.b18}>
      <Pressable onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={`${e.title}, ${meta}`}>
        <View style={styles.odakUst}>
          <View style={styles.odakSol}>
            <Hap etiket={davet ? `Davet · ${sahip}` : 'Yaklaşan etkinlik'} ton={davet ? 'seftali' : 'nane'} tur="cerceve" nokta style={styles.hapKisit} />
            <Text style={styles.odakBaslik} numberOfLines={2} maxFontSizeMultiplier={1.15}>
              {e.title}
            </Text>
          </View>
          <EtkinlikIkonu reason={e.reason} boyut={84} />
        </View>
        <Text style={styles.meta} numberOfLines={2} maxFontSizeMultiplier={1.25}>
          {meta}
        </Text>
        <Text style={styles.kalan} maxFontSizeMultiplier={1.25}>Başlamasına kalan</Text>
        <GradyanYazi boyut={Yazi.sayfaBaslik + 6}>{geriSayim(Date.parse(e.startsAt), now)}</GradyanYazi>
      </Pressable>
      <View style={styles.gelenler}>
        {adlar.length ? <AvatarDizisi adlar={adlar} en={enAvatar} boyut={34} /> : null}
        <Text style={styles.gelenSayi} numberOfLines={2} maxFontSizeMultiplier={1.2}>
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
          {ana ? (
            <GradyanDugme etiket="Geliyorum" yukseklik={52} ikon="check" testID="ana-geliyorum" onPress={() => onYanit('going')} style={styles.yarim} />
          ) : (
            <CizgiDugme etiket="Geliyorum" yukseklik={52} ikon="check" renk={Brand.nane} testID="ana-geliyorum" onPress={() => onYanit('going')} style={styles.yarim} />
          )}
        </View>
      ) : null}
    </GradyanKenarKart>
  );
}

/** Kartın sağ altındaki yuvarlak ok düğmesi: sade lavanta (gradyan kartın kenarında ve geri sayımda kalır). */
function OkDugme({ onPress, etiket }: { onPress: () => void; etiket: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiket} testID="ana-odak-ac" hitSlop={4} style={({ pressed }) => [styles.ok, pressed && styles.basili]}>
      <OkIsareti renk={Brand.koyuYazi} />
    </Pressable>
  );
}

/** Başlamış etkinlik (yoklama ya da parola bekleyen): gradyan kenarlı CANLI kart. */
function CanliKart({
  e,
  now,
  metin,
  dugme,
  ikon,
  ana,
  testID,
}: {
  e: KimGeliyoEvent;
  now: number;
  metin: string;
  dugme: string;
  ikon: 'bell-ring' | 'lock';
  /** Ekrandaki tek gradyan düğme bu kartta mı? */
  ana: boolean;
  testID?: string;
}) {
  const Dugme = ana ? GradyanDugme : CizgiDugme;
  return (
    <Kart testID={testID} dolgu={Bosluk.b16} style={styles.canli}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={48} />
        <View style={styles.esnek}>
          <Hap etiket={`CANLI · ${gecenSure(e.startsAt, now)} önce`} ton="pembe" nokta style={styles.hapKisit} />
          <Text style={[styles.satirBaslik, styles.ust6]} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title} başladı
          </Text>
        </View>
      </View>
      <Text style={[styles.satirAlt, styles.ust10]} maxFontSizeMultiplier={1.25}>
        {metin}
      </Text>
      <Dugme etiket={dugme} ikon={ikon} yukseklik={52} onPress={() => open(e)} style={styles.ust12} />
    </Kart>
  );
}

const styles = StyleSheet.create({
  akis: { gap: Bosluk.b10 },
  esnek: { flex: 1, minWidth: 0 },
  odakUst: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Bosluk.b12 },
  odakSol: { flex: 1, minWidth: 0, gap: Bosluk.b8 },
  hapKisit: { flexShrink: 1, maxWidth: '100%' },
  odakBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa + 3, lineHeight: 30, letterSpacing: -0.4, color: Brand.text },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted, marginTop: Bosluk.b8 },
  kalan: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 18, color: Brand.textMuted, marginTop: Bosluk.b10 },
  gelenler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b6 },
  gelenSayi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.text },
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
  ozet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Bosluk.b8,
    rowGap: Bosluk.b4,
    paddingVertical: Bosluk.b10,
    paddingHorizontal: Bosluk.b14,
    borderRadius: Kose.k20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  ozetYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  ozetSayi: { fontFamily: BrandFonts.bold },
  bolum: { marginTop: -Bosluk.b10 },
  dugmeler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  yarim: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  liste: { gap: Bosluk.b10 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  satirBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, letterSpacing: -0.2, color: Brand.text },
  satirAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b2 },
  siradaBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, letterSpacing: -0.3, color: Brand.text },
  haberMetin: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text },
  haberZaman: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, lineHeight: 17, color: Brand.textMuted, marginTop: Bosluk.b2 },
  haberAyrac: { marginTop: Bosluk.b12, paddingTop: Bosluk.b12, borderTopWidth: 1, borderTopColor: Brand.line },
  ust6: { marginTop: Bosluk.b6 },
  ust8: { marginTop: Bosluk.b8 },
  ust10: { marginTop: Bosluk.b10 },
  ust12: { marginTop: Bosluk.b12 },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
});
