import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { BolumBasligi, CizgiDugme, EtkinlikIkonu, GradyanDugme, GradyanKenarKart, Hap as DurumHap, HarfAvatar, Kart, SegmentHap } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useArtimliListe } from '@/hooks/use-artimli-liste';
import { formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { gecenSure, gelenAdlari } from '@/lib/etkinlik-gruplari';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';

export type EtkinlikSekmesi = 'siradaki' | 'davetler' | 'gecmis';

export const etkinligiAc = (e: KimGeliyoEvent) => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } });

/**
 * Ana sayfa ve Etkinlikler ekranının ortak kümeleri.
 * upcoming: düzenlediğim ve "Katılıyorum" dediğim gelecek buluşmalar; invites: yanıtımı bekleyen gelecek davetler;
 * live: başlamış, kapatılmayı bekleyen (yoklama) buluşmalar; siradaki: live + upcoming; past: yeniden eskiye.
 */
export function etkinlikKumeleri(events: readonly KimGeliyoEvent[], me: string | undefined, now: number) {
  const basladi = (e: KimGeliyoEvent) => Date.parse(e.startsAt) <= now;
  const future = events.filter((e) => !basladi(e));
  const upcoming = future.filter((e) => e.myRole === 'owner' || myInvite(e, me)?.rsvp === 'going');
  const invites = future.filter((e) => e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going');
  const live = events.filter((e) => basladi(e) && e.permissions.canClose);
  const past = events.filter(basladi).reverse();
  return { upcoming, invites, live, past, siradaki: [...live, ...upcoming] };
}

/** Kart tarihi: "Per, 24 Ara · 21:00" (Tasarım 46). */
export const kartTarihi = (iso: string) => formatShortDate(iso).replace(' ', ', ');

/** Durum hapı (Tasarım 46): Geliyorum nane, Belki/yanıt bekliyor şeftali, gelmiyorum pembe, düzenleyen lavanta. */
export function etkinlikDurumu(e: KimGeliyoEvent, me: string | undefined, gecmis?: boolean): { t: string; ton: PastelTon; ikon?: 'check' } {
  if (gecmis) return e.closedAt ? { t: 'Kapandı', ton: 'lavanta' } : { t: 'Yoklama bekliyor', ton: 'seftali' };
  if (e.myRole === 'owner') return { t: 'Düzenliyorsun', ton: 'lavanta' };
  const rsvp = myInvite(e, me)?.rsvp;
  if (rsvp === 'going') return { t: 'Geliyorum', ton: 'nane', ikon: 'check' };
  if (rsvp === 'notGoing') return { t: 'Gelmiyorum', ton: 'pembe' };
  return { t: 'Yanıt bekliyor', ton: 'seftali' };
}

const gelenler = (e: KimGeliyoEvent) => e.invitees.filter((p) => p.rsvp === 'going');

/** Etkinlikler ekranı (Tasarım 46): Yaklaşan / Davetler / Geçmiş segmenti, özet satırı ve etkinlik kartları. */
export function EtkinlikSekmeleri({
  events,
  me,
  now,
  respond,
  refreshEvents,
  arama = '',
  ilkSekme = 'siradaki',
  onAramaTemizle,
}: {
  events: readonly KimGeliyoEvent[];
  me: string | undefined;
  now: number;
  respond: (eventId: string, rsvp: 'going' | 'notGoing') => Promise<unknown>;
  refreshEvents: () => unknown;
  /** Başlıkta ya da yerde geçen yazıya göre süzer (üstteki arama düğmesi). */
  arama?: string;
  /** Açılışta seçili sekme (ör. Ana sayfadan "Geçmiş"). */
  ilkSekme?: EtkinlikSekmesi;
  /** Boş arama sonucunda "Aramayı temizle". */
  onAramaTemizle?: () => void;
}) {
  const { upcoming, invites, live, past } = etkinlikKumeleri(events, me, now);
  // Başlamış, parolasını girmem beklenen davetler de Yaklaşan'da CANLI kart olarak durur.
  const canliListe = [...live, ...events.filter((e) => needsParola(e, now) && !live.includes(e))];
  // Yaklaşan: gelecekteki bütün buluşmalar (yanıt bekleyen davetler de durum hapıyla).
  const gelecek = [...upcoming, ...invites].sort((x, y) => Date.parse(x.startsAt) - Date.parse(y.startsAt));
  const [tab, setTab] = useState<EtkinlikSekmesi>(ilkSekme);
  const [rsvpErr, setRsvpErr] = useState('');

  /** Davete hızlı yanıt: etkinlik ekranındaki aynı istek ve aynı sesler. */
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    setRsvpErr('');
    respond(e.id, rsvp)
      .then(() => {
        sesCal(rsvp === 'going' ? 'isaret_geliyor' : 'isaret_gelmiyor');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setRsvpErr(errorToMessage(err, 'Kaydedilemedi.'));
        sesCal('hata');
      });
  };

  const q = arama.trim().toLocaleLowerCase('tr');
  const uyar = (e: KimGeliyoEvent) => !q || `${e.title} ${e.location?.name ?? ''}`.toLocaleLowerCase('tr').includes(q);
  const liste = (tab === 'siradaki' ? gelecek : tab === 'davetler' ? invites : past).filter(uyar);
  const gorunen = useArtimliListe(liste);
  const canli = tab === 'siradaki' ? canliListe.filter(uyar).slice(0, 1) : [];
  // Yaklaşan listesi kısaysa ekranın altı boş kalmasın: gerçek geçmişten son iki buluşma.
  // Davetler kısaysa: yanıtladığım (gelecek) davetler, yanıtımı değiştirebileyim diye.
  const yanitladiklarim =
    tab === 'davetler' && !q && invites.length < 3
      ? events
          .filter((e) => e.myRole === 'invitee' && Date.parse(e.startsAt) > now && myInvite(e, me)?.rsvp !== 'pending' && !invites.includes(e))
          .sort((x, y) => Date.parse(x.startsAt) - Date.parse(y.startsAt))
          .slice(0, 3)
      : [];
  const sonBulusmalar = tab === 'siradaki' && !q && liste.length + canli.length < 3 ? past.filter((e) => e.closedAt).slice(0, 2) : [];
  const haftaSonu = now + 7 * 86400e3;
  const buHafta = gelecek.filter((e) => Date.parse(e.startsAt) < haftaSonu).length;
  const ozet =
    tab === 'siradaki' ? `Bu hafta · ${buHafta} etkinlik` : tab === 'davetler' ? `${invites.length} davet yanıt bekliyor` : `${past.length} geçmiş buluşma`;

  return (
    <>
      <View testID="etkinlik-sekmeler">
        <SegmentHap
          secili={tab}
          onSec={(k) => setTab(k as EtkinlikSekmesi)}
          secenekler={[
            { anahtar: 'siradaki', etiket: 'Yaklaşan', testID: 'etkinlik-sekme-siradaki' },
            { anahtar: 'davetler', etiket: 'Davetler', nokta: invites.length > 0, testID: 'etkinlik-sekme-davetler' },
            { anahtar: 'gecmis', etiket: 'Geçmiş', testID: 'etkinlik-sekme-gecmis' },
          ]}
        />
      </View>
      {liste.length || canli.length ? (
        <Text style={styles.ozet} maxFontSizeMultiplier={1.3}>
          {ozet}
        </Text>
      ) : (
        <View style={styles.ozetYok} />
      )}

      <View style={styles.liste}>
        {canli.map((e) => (
          <CanliKart key={e.id} e={e} now={now} />
        ))}
        {gorunen.map((e, i) => (
          <EtkinlikKarti
            key={e.id}
            e={e}
            me={me}
            gecmis={tab === 'gecmis'}
            one={tab === 'siradaki' && i === 0 && !canli.length}
            testID={tab === 'siradaki' ? `etkinlik-satir-${e.id}` : tab === 'davetler' ? `etkinlik-davet-${e.id}` : `etkinlik-gecmis-${e.id}`}
            onYanit={tab === 'davetler' ? (r) => yanitla(e, r) : undefined}
          />
        ))}
        {!liste.length && !canli.length ? <BosSekme sekme={tab} arama={!!q} onAramaTemizle={onAramaTemizle} /> : null}
      </View>
      {yanitladiklarim.length ? (
        <View>
          <BolumBasligi baslik="Yanıtladığın davetler" />
          <View style={styles.liste0}>
            {yanitladiklarim.map((e) => (
              <EtkinlikKarti key={e.id} e={e} me={me} testID={`etkinlik-yanitlanan-${e.id}`} />
            ))}
          </View>
        </View>
      ) : null}
      {sonBulusmalar.length ? (
        <View>
          <BolumBasligi baslik="Son buluşmalar" tumu="Geçmiş" onTumu={() => setTab('gecmis')} testID="etkinlik-son-gecmis" />
          <View style={styles.liste0}>
            {sonBulusmalar.map((e) => (
              <EtkinlikKarti key={e.id} e={e} me={me} gecmis testID={`etkinlik-son-${e.id}`} />
            ))}
          </View>
        </View>
      ) : null}
      {rsvpErr ? <Text style={styles.err}>{rsvpErr}</Text> : null}
    </>
  );
}

/** Sekmeye göre yol gösteren boş ekran (Madde 1): ikon + açıklama + eylem. */
function BosSekme({ sekme, arama, onAramaTemizle }: { sekme: EtkinlikSekmesi; arama: boolean; onAramaTemizle?: () => void }) {
  const yeni = () => {
    sesCal('etkinlik_olustur');
    router.push('/yeni-etkinlik');
  };
  if (arama)
    return (
      <BosDurumKarti
        testID="etkinlik-bos-arama"
        ikon="search"
        baslik="Aramana uyan etkinlik yok"
        aciklama="Başka bir kelime dene ya da yer adıyla ara."
        eylemler={onAramaTemizle ? <CizgiDugme etiket="Aramayı temizle" ikon="x" onPress={onAramaTemizle} testID="etkinlik-arama-temizle" /> : undefined}
      />
    );
  if (sekme === 'davetler')
    return (
      <BosDurumKarti
        testID="etkinlik-bos-davetler"
        ikon="ticket"
        ton="seftali"
        baslik="Şimdilik yeni davet yok"
        aciklama="Takip ettiğin biri seni bir buluşmaya çağırınca davet burada görünür."
        eylemler={<CizgiDugme etiket="Arkadaş bul" ikon="user-plus" onPress={() => router.navigate('/arkadaslar')} testID="etkinlik-arkadas-bul" />}
      />
    );
  if (sekme === 'gecmis')
    return (
      <BosDurumKarti
        testID="etkinlik-bos-gecmis"
        ikon="calendar-days"
        ton="nane"
        baslik="Henüz geçmiş buluşman yok"
        aciklama="Katıldığın ve düzenlediğin buluşmalar bittikten sonra burada ve profilinde durur."
      />
    );
  return (
    <BosDurumKarti
      testID="etkinlik-bos-yaklasan"
      ikon="party-popper"
      baslik="Yaklaşan etkinliğin yok"
      aciklama="Bir sebep seç, arkadaşlarını çağır. Kimlerin geldiğini buradan izlersin."
      eylemler={<GradyanDugme etiket="Etkinlik oluştur" ikon="plus" onPress={yeni} testID="etkinlik-bos-olustur" />}
    />
  );
}

/** Etkinlik kartı (Tasarım 46): solda 3D ikon; başlık, saat, gelen sayısı ve sağ altta durum hapı. İlk kart gradyan kenarlı. */
function EtkinlikKarti({
  e,
  me,
  gecmis,
  one,
  testID,
  onYanit,
}: {
  e: KimGeliyoEvent;
  me: string | undefined;
  gecmis?: boolean;
  one?: boolean;
  testID?: string;
  onYanit?: (r: 'going' | 'notGoing') => void;
}) {
  const durum = etkinlikDurumu(e, me, gecmis);
  const sayi = gelenler(e).length;
  const geldi = e.invitees.filter((p) => p.attended === true).length;
  const kisiYazi = gecmis && e.closedAt ? `${geldi} kişi geldi` : `${sayi} kişi geliyor`;
  const hayir = myInvite(e, me)?.rsvp === 'notGoing';
  const ic = (
    <>
      <View style={styles.kartSatir}>
        <EtkinlikIkonu reason={e.reason} boyut={64} />
        <View style={styles.kartOrta}>
          <Text style={styles.kartBaslik} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <View style={styles.bilgi}>
            <Icon name="clock" size={18} color={Brand.lavanta} strokeWidth={2.4} />
            <Text style={styles.bilgiYazi} numberOfLines={1} maxFontSizeMultiplier={1.25}>
              {kartTarihi(e.startsAt)}
            </Text>
          </View>
          <View style={styles.altSatir}>
            <View style={[styles.bilgi, styles.buyuyen]}>
              <Icon name="users" size={18} color={Brand.nane} strokeWidth={2.4} />
              <Text style={styles.bilgiYazi} numberOfLines={1} maxFontSizeMultiplier={1.25}>
                {kisiYazi}
              </Text>
            </View>
            <DurumHap etiket={durum.t} ton={durum.ton} tur="cerceve" ikon={durum.ikon} />
          </View>
        </View>
      </View>
      {onYanit ? (
        <View style={styles.yanitlar}>
          <CizgiDugme
            etiket="Gelemem"
            yukseklik={48}
            testID={`etkinlik-gelmiyorum-${e.id}`}
            renk={Brand.pembe}
            onPress={() => {
              if (!hayir) onYanit('notGoing');
            }}
            style={styles.buyuyen}
          />
          <GradyanDugme etiket="Geliyorum" yukseklik={48} ikon="check" testID={`etkinlik-geliyorum-${e.id}`} onPress={() => onYanit('going')} style={styles.buyuyen} />
        </View>
      ) : null}
    </>
  );
  const etiket = `${e.title}, ${kartTarihi(e.startsAt)}, ${durum.t}`;
  return one ? (
    <GradyanKenarKart testID={testID} etiket={etiket} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b16}>
      {ic}
    </GradyanKenarKart>
  ) : (
    <Kart testID={testID} etiket={etiket} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b16}>
      {ic}
    </Kart>
  );
}

/** Başlamış, açık etkinlik: gradyan kenarlı CANLI kart; parolası beklenen davetliye "Parolayı gir". */
function CanliKart({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const g = gelenler(e);
  const adlar = g.map((p) => p.full_name.split(' ')[0]).filter(Boolean);
  const geldi = g.filter((p) => p.attended === true).length;
  const parola = needsParola(e, now);
  return (
    <GradyanKenarKart testID={parola ? 'parola-gir-karti' : `etkinlik-satir-${e.id}`} etiket={`${e.title}, canlı`} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b16}>
      <View style={styles.kartSatir}>
        <EtkinlikIkonu reason={e.reason} boyut={64} />
        <View style={styles.kartOrta}>
          <DurumHap etiket={`CANLI · ${gecenSure(e.startsAt, now)} önce başladı`} ton="pembe" nokta />
          <Text style={styles.kartBaslik} numberOfLines={2}>
            {e.title}
          </Text>
          <Text style={styles.bilgiYazi} numberOfLines={1}>
            {[kartTarihi(e.startsAt), e.location?.name].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.ayrac} />
      <View style={styles.bilgi}>
        {adlar.length ? <HarfAvatar ad={adlar[0]} boyut={28} /> : null}
        <Text style={[styles.bilgiYazi, styles.esnek]} numberOfLines={2}>
          {adlar.length ? gelenAdlari(adlar) : 'Henüz gelen yok'}
          {' · '}
          <Text style={{ color: Brand.nane }}>{geldi} geldi</Text> · {g.length - geldi} bekleniyor
        </Text>
      </View>
      {parola ? (
        <>
          <Text style={[styles.bilgiYazi, styles.ust12]}>Etkinlik başladı. Düzenleyenin verdiği parolayı gir.</Text>
          <GradyanDugme etiket="Parolayı gir" ikon="lock" yukseklik={48} onPress={() => etkinligiAc(e)} style={styles.ust12} />
        </>
      ) : null}
    </GradyanKenarKart>
  );
}

/** Eski küçük durum hapı (Profil zaman akışı kullanır). */
export function Hap({ text, color, bg, icon }: { text: string; color: string; bg: string; icon?: 'check' }) {
  return (
    <View style={[styles.hap, { borderColor: color, backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={14} color={color} strokeWidth={2.6} /> : null}
      <Text style={[styles.hapText, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ozet: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.textMuted, marginTop: Bosluk.b16, marginLeft: Bosluk.b4 },
  liste: { gap: Bosluk.b12, marginTop: Bosluk.b12 },
  liste0: { gap: Bosluk.b12 },
  ozetYok: { height: Bosluk.b4 },
  kartSatir: { flexDirection: 'row', gap: Bosluk.b14 },
  kartOrta: { flex: 1, minWidth: 0, gap: Bosluk.b8 },
  kartBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, lineHeight: 26, letterSpacing: -0.3, color: Brand.text },
  bilgi: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  bilgiYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  altSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, flexWrap: 'wrap', rowGap: Bosluk.b8 },
  esnek: { flex: 1, minWidth: 0 },
  // Büyük yazıda sığmayan öğe alt satıra geçer (yazı kesilmez).
  yanitlar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  buyuyen: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  ayrac: { height: 1, backgroundColor: Brand.line, marginVertical: Bosluk.b12 },
  ust12: { marginTop: Bosluk.b12 },
  err: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  // Eski küçük hap (Profil zaman akışı)
  hap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 24,
    paddingHorizontal: Bosluk.b10,
    borderRadius: Kose.k12,
    borderWidth: 1,
    maxWidth: '62%',
  },
  hapText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk },
});
