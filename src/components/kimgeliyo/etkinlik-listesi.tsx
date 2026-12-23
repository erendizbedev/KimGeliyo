import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { BolumBasligi, CizgiDugme, EtkinlikIkonu, GradyanDugme, GradyanKenarKart, Hap as DurumHap, Kart, SegmentHap } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useArtimliListe } from '@/hooks/use-artimli-liste';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { dokunus } from '@/lib/dokunus';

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

/** Yanıttan sonra düğmelerin yeniden dokunulabilir olması için geçen süre. */
export const YANIT_KILIDI_MS = 600;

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

  /**
   * Yanıt gidene dek (ve hemen ardından) ikinci dokunuş sayılmaz: yanıtlanan davetin yerine aynı noktaya SONRAKİ davet
   * gelir, çift dokunuş onu da yanıtlardı.
   */
  const yanitGidiyor = useRef(false);
  /** Davete hızlı yanıt: etkinlik ekranındaki aynı istek ve aynı sesler. */
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    if (yanitGidiyor.current) return;
    yanitGidiyor.current = true;
    setRsvpErr('');
    respond(e.id, rsvp)
      .then(() => {
        dokunus(rsvp === 'going' ? 'geliyorum' : 'gelemem');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setRsvpErr(errorToMessage(err, 'Kaydedilemedi.'));
        dokunus('olmadi');
      })
      .finally(() => setTimeout(() => (yanitGidiyor.current = false), YANIT_KILIDI_MS));
  };

  const q = arama.trim().toLocaleLowerCase('tr');
  const uyar = (e: KimGeliyoEvent) => !q || `${e.title} ${e.location?.name ?? ''}`.toLocaleLowerCase('tr').includes(q);
  const liste = (tab === 'siradaki' ? gelecek : tab === 'davetler' ? invites : past).filter(uyar);
  const gorunen = useArtimliListe(liste);
  const canli = tab === 'siradaki' ? canliListe.filter(uyar).slice(0, 1) : [];
  // Yaklaşan listesi kısaysa ekranın altı boş kalmasın: gerçek geçmişten son iki etkinlik.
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
    tab === 'siradaki' ? `Bu hafta · ${buHafta} etkinlik` : tab === 'davetler' ? `${invites.length} davet yanıt bekliyor` : `${past.length} geçmiş etkinlik`;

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
          <BolumBasligi baslik="Son etkinlikler" tumu="Geçmiş" onTumu={() => setTab('gecmis')} testID="etkinlik-son-gecmis" />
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
    dokunus('olustur');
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
        aciklama="Bir arkadaşın seni bir etkinliğe çağırınca davet burada görünür."
        eylemler={<CizgiDugme etiket="Arkadaş bul" ikon="user-plus" onPress={() => router.navigate('/arkadaslar')} testID="etkinlik-arkadas-bul" />}
      />
    );
  if (sekme === 'gecmis')
    return (
      <BosDurumKarti
        testID="etkinlik-bos-gecmis"
        ikon="calendar-days"
        ton="nane"
        baslik="Henüz geçmiş etkinliğin yok"
        aciklama="Katıldığın ve düzenlediğin etkinlikler bitince burada ve profilinde durur."
        eylemler={<CizgiDugme etiket="Etkinlik oluştur" ikon="plus" onPress={yeni} testID="etkinlik-gecmis-olustur" />}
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

/** Kartın saat / kişi satırı: küçük ikon + yazı (bütün etkinlik kartlarında aynı). */
function Bilgi({ ikon, renk, children }: { ikon: IconName; renk: string; children: ReactNode }) {
  return (
    <View style={styles.bilgi}>
      <Icon name={ikon} size={Ikon.kucuk * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />
      <Text style={styles.bilgiYazi} numberOfLines={2} maxFontSizeMultiplier={1.25}>
        {children}
      </Text>
    </View>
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
  const kisiYazi = gecmis && e.closedAt ? `${geldi} kişi geldi` : sayi ? `${sayi} kişi geliyor` : 'Yanıtlar bekleniyor';
  const hayir = myInvite(e, me)?.rsvp === 'notGoing';
  const ic = (
    <>
      <View style={styles.kartSatir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.kartOrta}>
          <Text style={styles.kartBaslik} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Bilgi ikon="clock" renk={Brand.lavanta}>
            {kartTarihi(e.startsAt)}
          </Bilgi>
          <View style={styles.altSatir}>
            <Bilgi ikon="users" renk={Brand.nane}>
              {kisiYazi}
            </Bilgi>
            <DurumHap etiket={durum.t} ton={durum.ton} tur="cerceve" ikon={durum.ikon} style={styles.hapSag} />
          </View>
        </View>
      </View>
      {onYanit ? (
        <View style={styles.yanitlar}>
          <CizgiDugme
            etiket="Gelemem"
            yukseklik={52}
            testID={`etkinlik-gelmiyorum-${e.id}`}
            renk={Brand.pembe}
            onPress={() => {
              if (!hayir) onYanit('notGoing');
            }}
            style={styles.buyuyen}
          />
          <GradyanDugme etiket="Geliyorum" yukseklik={52} ikon="check" testID={`etkinlik-geliyorum-${e.id}`} onPress={() => onYanit('going')} style={styles.buyuyen} />
        </View>
      ) : null}
    </>
  );
  const etiket = `${e.title}, ${kartTarihi(e.startsAt)}, ${durum.t}`;
  return one ? (
    <GradyanKenarKart testID={testID} etiket={etiket} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b14}>
      {ic}
    </GradyanKenarKart>
  ) : (
    <Kart testID={testID} etiket={etiket} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b14}>
      {ic}
    </Kart>
  );
}

/** Başlamış, açık etkinlik: aynı ölçüde, gradyan kenarlı CANLI kart; parolası beklenen davetliye "Parolayı gir". */
function CanliKart({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const g = gelenler(e);
  const geldi = g.filter((p) => p.attended === true).length;
  const parola = needsParola(e, now);
  return (
    <GradyanKenarKart testID={parola ? 'parola-gir-karti' : `etkinlik-satir-${e.id}`} etiket={`${e.title}, canlı`} onPress={() => etkinligiAc(e)} dolgu={Bosluk.b14}>
      <View style={styles.kartSatir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.kartOrta}>
          <Text style={styles.kartBaslik} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Bilgi ikon="clock" renk={Brand.lavanta}>
            {gecenSure(e.startsAt, now)} önce başladı
          </Bilgi>
          <View style={styles.altSatir}>
            <Bilgi ikon="users" renk={Brand.nane}>
              {!g.length ? 'Henüz gelen yok' : geldi ? `${geldi} geldi · ${g.length - geldi} bekleniyor` : `${g.length} kişi bekleniyor`}
            </Bilgi>
            <DurumHap etiket="Canlı" ton="pembe" tur="cerceve" nokta style={styles.hapSag} />
          </View>
        </View>
      </View>
      {parola ? <GradyanDugme etiket="Parolayı gir" ikon="lock" yukseklik={52} onPress={() => etkinligiAc(e)} style={styles.ust12} /> : null}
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
  ozet: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b14, marginLeft: Bosluk.b4 },
  liste: { gap: Bosluk.b10, marginTop: Bosluk.b10 },
  liste0: { gap: Bosluk.b10 },
  ozetYok: { height: Bosluk.b4 },
  kartSatir: { flexDirection: 'row', gap: Bosluk.b14 },
  kartOrta: { flex: 1, minWidth: 0, gap: Bosluk.b4 },
  kartBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, letterSpacing: -0.2, color: Brand.text },
  // Kişi yazısı ile durum hapı sığmazsa hap alt satıra iner; yazı kesilmez.
  bilgi: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, flexShrink: 1 },
  bilgiYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  altSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, flexWrap: 'wrap', rowGap: Bosluk.b6 },
  hapSag: { alignSelf: 'center', marginLeft: 'auto' },
  // Büyük yazıda sığmayan öğe alt satıra geçer (yazı kesilmez).
  yanitlar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  buyuyen: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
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
