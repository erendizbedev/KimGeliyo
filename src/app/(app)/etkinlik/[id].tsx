import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { EventComments, Reactions, YorumYaz } from '@/components/kimgeliyo/event-comments';
import { StoryCard } from '@/components/kimgeliyo/event-extras';
import { EtkinlikKapak } from '@/components/kimgeliyo/etkinlik-kapak';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { InviteCard } from '@/components/kimgeliyo/invite-card';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ParolaGirKarti } from '@/components/kimgeliyo/parola';
import { openPerson } from '@/components/kimgeliyo/person';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { ShareSheet, useNotice } from '@/components/kimgeliyo/share-sheet';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { TehlikeDugme } from '@/components/sevdigim/dugme';
import { confirmAction } from '@/components/takip/onay';
import {
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  HarfAvatar,
  IkonKutu,
  Kart,
  OkIsareti,
  Satir,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { countdownParts, formatEventDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { reasonPoints } from '@/lib/event-points';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import {
  eventToShow,
  inviteMessage,
  mapsUrl,
  MAX_EXCUSE,
  myInvite,
  needsParola,
  REACTION_KINDS,
  type Attendee,
  type Invitee,
  type KimGeliyoEvent,
} from '@/lib/kimgeliyo-service';
import { etkinlikBaglantisi } from '@/lib/paylasim-baglantisi';
import { dokunus, type Dokunus } from '@/lib/dokunus';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';

/** event: ekranın sunucudan okuduğu hâli (liste okunamasa da etkinlik açık kalır). */
type Load = { id: string; status: 'loading' | 'ready' | 'missing' | 'error'; error: string; event?: KimGeliyoEvent };

export default function EventDetailScreen() {
  const { id, yeni, gorselHata } = useLocalSearchParams<{ id: string; yeni?: string; gorselHata?: string }>();
  const { profile, session } = useAuth();
  const { events, loadEvent, respond, setAttendance, deleteEvent, closeEvent, addComment, deleteComment, toggleReaction, submitParola } = useKimGeliyo();
  const now = useNow();
  const [excuseOpen, setExcuseOpen] = useState(false);
  const [excuse, setExcuse] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [err, setErr] = useState('');
  const [cardFor, setCardFor] = useState<string | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [load, setLoad] = useState<Load>({ id: '', status: 'loading', error: '' });
  // Yeni-1 (tasarım 11): kaydırma yok; davetli ızgarası, detay/destek, davet kartı ve yorumlar alttan açılan pencerelerde.
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [panel, setPanel] = useState<'detay' | 'kart' | 'yorum' | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const notice = useNotice();

  // Ekran her açıldığında etkinlik sunucudan okunur (yanıtlar, yoklama, yorumlar güncel gelsin).
  const reload = useCallback(async () => {
    if (!id) return;
    setLoad((l) => ({ id, status: l.id === id && l.status === 'ready' ? 'ready' : 'loading', error: '', event: l.id === id ? l.event : undefined }));
    try {
      const event = await loadEvent(id);
      setLoad({ id, status: 'ready', error: '', event });
    } catch (e) {
      const missing = (e as { code?: string }).code === 'event_not_found';
      setLoad({ id, status: missing ? 'missing' : 'error', error: missing ? '' : errorToMessage(e, 'Etkinlik yüklenemedi.') });
    }
  }, [id, loadEvent]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const current = load.id === id ? load : { id, status: 'loading' as const, error: '' };
  const ev = current.status === 'ready' ? eventToShow(events, id, current.event) : undefined;

  if (!ev) {
    return (
      <Screen header={<AppHeader />}>
        {current.status === 'error' ? (
          <LoadError message={current.error} onRetry={reload} testID="etkinlik-hata" />
        ) : current.status === 'loading' ? (
          <ListeIskelet tur="kart" adet={3} etiket="Etkinlik yükleniyor" testID="etkinlik-iskelet" />
        ) : (
          <BosDurumKarti
            testID="etkinlik-yok"
            ikon="calendar-days"
            baslik="Bu etkinlik artık yok"
            aciklama="Düzenleyen silmiş olabilir. Diğer etkinliklerine buradan dönebilirsin."
            eylemler={<GradyanDugme etiket="Etkinliklere dön" testID="etkinliklere-don" onPress={() => router.replace('/etkinlikler')} />}
          />
        )}
      </Screen>
    );
  }

  const isOwner = ev.myRole === 'owner';
  const myName = profile?.full_name || profile?.username || '';
  const organizer = isOwner ? myName : ev.owner.full_name;
  const started = Date.parse(ev.startsAt) <= now;
  const closed = !!ev.closedAt;
  const me = session?.userId ?? '';
  const perms = ev.permissions;
  const mine = myInvite(ev, me);
  const people = ev.invitees;
  const going = people.filter((p) => p.rsvp === 'going');
  const notGoing = people.filter((p) => p.rsvp === 'notGoing');
  const pick = people.find((p) => p.id === pickFor);
  const absent = going.filter((p) => p.attended === false).length;
  const card = findCard(ev.inviteCardId);
  // Sahip her davetlinin kartına bakabilir; davetli kendi kartını görür.
  const cardGuest: Pick<Invitee, 'full_name'> | undefined = isOwner ? (people.find((p) => p.id === cardFor) ?? people[0]) : { full_name: myName };
  // Yoklama özeti: "Etkinliği kapat" düğmesinin ne işleyeceği düğmeye basmadan önce okunur.
  const yoklamaOzeti = !going.length
    ? 'Gelen yok. Etkinliği kapatabilirsin.'
    : absent
      ? `Kapatınca ${going.length - absent} kişi geldi, ${absent} kişi gelmedi sayılır.`
      : 'Gelmeyen varsa adına dokunup işaretle. İşaretlemediklerin geldi sayılır.';
  const supportCount = REACTION_KINDS.reduce((n, k) => n + ev.reactions[k].count, 0);
  const cardText = {
    guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: organizer,
    title: ev.title,
    when: formatEventDate(ev.startsAt),
    place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
  };

  /** İşlem başarılı olunca `an` dokunuşu (ses/titreşim); hata olursa "olmadı" ve mesaj. */
  const fail = (e: unknown) => {
    setErr(errorToMessage(e, 'Kaydedilemedi.'));
    dokunus('olmadi');
  };
  const run = (p: Promise<void>, an?: Dokunus) => {
    setErr('');
    p.then(() => {
      if (an) dokunus(an);
    }).catch(fail);
  };
  const haritadaAc = () => {
    if (!ev.location) return;
    Linking.openURL(mapsUrl(ev.location)).catch(() => notice.show('Harita açılamadı'));
  };
  /** Geri alınamaz: etkinlik onaysız silinmez. */
  const sil = async () => {
    setPanel(null);
    const metin = `"${ev.title}", yanıtları ve yorumlarıyla birlikte silinecek.${closed ? '' : ' Davetlilere iptal bildirimi gider.'}`;
    if (!(await confirmAction('Etkinlik silinsin mi?', metin, 'Sil'))) return;
    setErr('');
    try {
      await deleteEvent(ev.id);
      dokunus('uyari');
      router.replace('/');
    } catch (e) {
      fail(e);
    }
  };

  const waiting = people.filter((p) => p.rsvp === 'pending');
  const [cdD, cdH, cdM] = countdownParts(Date.parse(ev.startsAt), now);
  const sayacYazi = Number(cdD) > 0 ? `${Number(cdD)} gün ${Number(cdH)} saat` : `${Number(cdH)} saat ${Number(cdM)} dk`;
  const shareMessage = inviteMessage(ev, organizer, formatEventDate(ev.startsAt), etkinlikBaglantisi(ev.id));
  // Tasarım 47: katılımcı kartında ilk üç kişi (önce gelenler, sonra bekleyenler, sonra gelemeyenler).
  const sirali = [...going, ...waiting, ...notGoing];
  const ozetSayilar = [`${going.length} geliyor`, waiting.length ? `${waiting.length} bekliyor` : '', notGoing.length ? `${notGoing.length} gelemiyor` : ''].filter(Boolean).join(' · ');
  const parolaKarti = !isOwner && !!mine && (needsParola(ev, now) || (ev.hasParola && ev.myParolaOk && !closed));
  const yanitVerebilir = !isOwner && !!mine && perms.canRsvp;
  // Tasarım 47 sırası: "Cumartesi 26 Aralık · 10:00".
  const [gunAy = '', saatYazi = ''] = formatEventDate(ev.startsAt).split(' · ');
  const gunParca = gunAy.split(' ');
  const zamanYazi = gunParca.length === 3 ? `${gunParca[2]} ${gunParca[0]} ${gunParca[1]} · ${saatYazi}` : formatEventDate(ev.startsAt);
  const katilimci = (p: Invitee) => {
    const ad = p.id === me ? 'Sen' : p.full_name;
    const hap: { etiket: string; ton: PastelTon } =
      p.rsvp === 'going'
        ? started && p.attended === false
          ? { etiket: 'Gelmedi', ton: 'pembe' }
          : { etiket: closed || (started && p.attended === true) ? 'Geldi' : 'Geliyor', ton: 'nane' }
        : p.rsvp === 'notGoing'
          ? { etiket: 'Gelemiyor', ton: 'pembe' }
          : { etiket: 'Bekliyor', ton: 'seftali' };
    return (
      <Pressable
        key={p.id}
        onPress={() => (isOwner ? setPickFor(p.id) : openPerson(p.id))}
        hitSlop={{ top: 2, bottom: 2 }}
        accessibilityRole="button"
        accessibilityLabel={`${ad}, ${hap.etiket}`}
        style={({ pressed }) => [styles.kisiSatir, pressed && { opacity: 0.8 }]}>
        <HarfAvatar ad={p.full_name} boyut={36} />
        <Text style={styles.kisiAd} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {ad}
        </Text>
        <Hap etiket={hap.etiket} ton={hap.ton} tur="dolu" style={styles.hapOrta} />
      </Pressable>
    );
  };

  return (
    <Screen
      header={<AppHeader right={<YuvarlakIkonDugme ikon="share-2" etiket="Paylaş" testID="etkinlik-paylas" onPress={() => setShareOpen(true)} />} />}>
      {/* Tasarım 360: kapak (etkinlik görseli, yoksa logo). */}
      <EtkinlikKapak url={ev.imageUrl} />
      {/* Tasarım 47: gradyan kenarlı üst kart (ikon + geri sayım, başlık, zaman, yer). */}
      <GradyanKenarKart dolgu={Bosluk.b14}>
        <View style={styles.ustSatir}>
          <EtkinlikIkonu reason={ev.reason} boyut={64} />
          {!started ? (
            <View style={styles.ustYazi} accessible accessibilityLabel={`Başlamasına ${Number(cdD)} gün ${Number(cdH)} saat ${Number(cdM)} dakika`}>
              <Text style={styles.kalanEtiket} maxFontSizeMultiplier={1.2}>
                Başlamasına kalan
              </Text>
              <GradyanYazi boyut={Yazi.sayfa + 2}>{sayacYazi}</GradyanYazi>
            </View>
          ) : (
            <View style={styles.ustYazi} accessibilityLiveRegion="polite">
              <Text style={styles.kalanEtiket} maxFontSizeMultiplier={1.2}>
                {closed ? 'Etkinlik bitti' : `${gecenSure(ev.startsAt, now)} önce başladı`}
              </Text>
              <GradyanYazi boyut={Yazi.sayfa + 2}>{closed ? `${going.length - absent} kişi geldi` : isOwner ? 'Kim geldi?' : 'Şu an canlı'}</GradyanYazi>
            </View>
          )}
        </View>
        <Text style={styles.title} numberOfLines={3} maxFontSizeMultiplier={1.15} accessibilityRole="header">
          {ev.title}
        </Text>
        <View style={styles.bilgiler}>
          <BilgiSatiri ikon="clock" ton="lavanta" yazi={zamanYazi} />
          {ev.location ? (
            <BilgiSatiri
              ikon="map-pin"
              ton="seftali"
              yazi={ev.location.name || ev.location.address}
              alt={ev.location.name ? ev.location.address : ''}
              rol="link"
              etiket={`Konum: ${[ev.location.name, ev.location.address].filter(Boolean).join(', ')}. Haritada aç`}
              testID="etkinlik-konum"
              onPress={haritadaAc}
            />
          ) : null}
          {!isOwner ? (
            <BilgiSatiri
              ikon="user"
              ton="nane"
              yazi={ev.owner.full_name}
              alt="Düzenleyen"
              rol="button"
              etiket={`Düzenleyen: ${ev.owner.full_name}. Profili aç`}
              testID="etkinlik-duzenleyen"
              onPress={() => openPerson(ev.owner.id)}
            />
          ) : ev.hasParola ? (
            <BilgiSatiri ikon="lock" ton="nane" yazi="Başlayınca parola sorulur" />
          ) : null}
        </View>
        {/* Türünün puanı (event-points.ts, sunucuyla aynı kural); kapanınca gerçek puan sosyal puanda görünür. */}
        {!closed ? (
          <Text style={styles.puan} testID="etkinlik-puani" accessibilityLabel={`Etkinlik puanı artı ${reasonPoints(ev.reason)}`} maxFontSizeMultiplier={1.2}>
            Etkinlik puanı <Text style={styles.puanSayi}>+{reasonPoints(ev.reason)}</Text>
          </Text>
        ) : null}
      </GradyanKenarKart>
      {/* Kısa bildirim (bağlantı kopyalandı, harita açılamadı) üst kartın altında belirir. */}
      <View>{notice.node}</View>

      {/* Yanıt: Geliyorum / Gelemem (veride "belki" yok). */}
      {yanitVerebilir && mine?.rsvp === 'pending' ? <Text style={styles.soru}>Geliyor musun?</Text> : null}
      {!isOwner && mine && (yanitVerebilir || !parolaKarti) ? (
        <View testID="benim-yanitim" style={[styles.yanitlar, yanitVerebilir && mine.rsvp === 'pending' && styles.yanitlarSoru]}>
          {yanitVerebilir ? (
            <>
              <YanitDugmesi
                etiket="Geliyorum"
                ikon="check"
                ton="nane"
                ana={mine.rsvp === 'pending'}
                secili={mine.rsvp === 'going'}
                testID="yanit-katiliyorum"
                onPress={() => {
                  if (mine.rsvp !== 'going') run(respond(ev.id, 'going'), 'geliyorum');
                }}
              />
              <YanitDugmesi
                etiket="Gelemem"
                ikon="x"
                ton="pembe"
                secili={mine.rsvp === 'notGoing'}
                testID="yanit-katilamiyorum"
                onPress={() => {
                  dokunus('hafif');
                  setExcuse(mine.excuse ?? '');
                  setExcuseOpen(true);
                }}
              />
            </>
          ) : (
            <Kart style={{ flex: 1 }} dolgu={Bosluk.b14}>
              <Text style={styles.yanitYazi} numberOfLines={2}>
                {myAnswerTitle(mine, closed)}
              </Text>
              {!closed && mine.rsvp === 'going' ? <Text style={styles.ozet}>Yoklamayı düzenleyen alacak.</Text> : null}
            </Kart>
          )}
        </View>
      ) : null}
      {!isOwner && mine?.rsvp === 'notGoing' && mine.excuse ? (
        <Text style={styles.mazeret} numberOfLines={2}>
          Mazeretin: {mine.excuse}
        </Text>
      ) : null}

      {/* Sahibin ana eylemi, davetlinin yanıt düğmeleriyle aynı yerde. */}
      {isOwner && !started ? (
        <GradyanDugme etiket="Arkadaşını davet et" ikon="plus" yukseklik={52} testID="arkadas-davet-paylas" onPress={() => setShareOpen(true)} style={styles.aralik} />
      ) : null}

      {parolaKarti ? (
        <ParolaGirKarti
          tamam={ev.myParolaOk}
          onGonder={async (p) => {
            await submitParola(ev.id, p);
            dokunus('geliyorum');
          }}
        />
      ) : null}

      {/* Tek öne çıkan kart üstteki; katılımcılar düz kart (Madde 3). */}
      <Kart style={styles.aralik} dolgu={Bosluk.b14}>
        <View style={styles.kimBaslik}>
          <Text style={styles.kimBaslikYazi} accessibilityRole="header">
            Katılımcılar
          </Text>
          <Pressable
            onPress={() => setPeopleOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Tüm katılımcılar, ${people.length} kişi`}
            testID="davetliler-tumu"
            hitSlop={14}
            style={styles.tumu}>
            <Text style={styles.tumuYazi} maxFontSizeMultiplier={1.2}>
              Tümü ({people.length})
            </Text>
          </Pressable>
        </View>
        <Text style={styles.ozet} maxFontSizeMultiplier={1.2}>
          {ozetSayilar}
        </Text>
        {isOwner && yeni ? (
          <View style={styles.davetGitti}>
            <Icon name="check" size={Ikon.kucuk * ETKIN_OLCEK} strokeWidth={3} color={Brand.nane} />
            <Text style={[styles.ozet, { color: Brand.nane }]} accessibilityLiveRegion="polite">
              {people.length} kişiye davet gitti
            </Text>
          </View>
        ) : null}
        {isOwner && gorselHata && !ev.imageUrl ? (
          <Text style={styles.err} accessibilityLiveRegion="polite" testID="gorsel-yuklenemedi">
            Etkinlik oluştu ama görsel yüklenemedi.
          </Text>
        ) : null}
        <View style={styles.kisiler}>{sirali.slice(0, 3).map(katilimci)}</View>
        {isOwner && perms.canClose ? (
          <View style={styles.yoklama}>
            <Text style={styles.ozet} accessibilityLiveRegion="polite">
              {yoklamaOzeti}
            </Text>
          </View>
        ) : null}
      </Kart>
      {isOwner && perms.canClose ? (
        <GradyanDugme etiket="Etkinliği kapat" yukseklik={52} onPress={() => setConfirmClose(true)} ikon="circle-check" testID="etkinlik-kapat" style={styles.aralik} />
      ) : null}
      {err ? <Text style={styles.err}>{err}</Text> : null}

      <View style={styles.satirlar}>
        <Kart dolgu={Bosluk.b12} onPress={() => setPanel('detay')} testID="etkinlik-detay-ac" etiket="Detay ve destek">
          <Satir sol={<IkonKutu ikon="sparkles" ton="lavanta" boyut={44} />} sag={<OkIsareti />}>
            <Text style={styles.satirYazi} maxFontSizeMultiplier={1.25}>
              Detay ve destek
            </Text>
            {ev.details ? (
              <Text style={styles.ozet} numberOfLines={2} maxFontSizeMultiplier={1.25}>
                {ev.details}
              </Text>
            ) : null}
          </Satir>
        </Kart>
        {card && cardGuest ? (
          <Kart dolgu={Bosluk.b12} onPress={() => setPanel('kart')} etiket="Davet kartı">
            <Satir sol={<IkonKutu ikon="ticket" ton="seftali" boyut={44} />} sag={<OkIsareti />}>
              <Text style={styles.satirYazi} maxFontSizeMultiplier={1.25}>
                Davet kartı
              </Text>
            </Satir>
          </Kart>
        ) : null}
        {closed ? (
          <Kart dolgu={Bosluk.b12} onPress={() => setPanel('yorum')} etiket={`Yorumlar ${ev.comments.length}`}>
            <Satir sol={<IkonKutu ikon="message-circle" ton="nane" boyut={44} />} sag={<OkIsareti />}>
              <Text style={styles.satirYazi} maxFontSizeMultiplier={1.25}>
                Yorumlar · {ev.comments.length}
              </Text>
            </Satir>
          </Kart>
        ) : null}
      </View>

      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} message={shareMessage} onNotice={notice.show} />

      <Sheet visible={peopleOpen} title="Kim geliyor?" tall onClose={() => setPeopleOpen(false)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }}>
          <RsvpBar counts={ev.counts} />
          <View style={styles.grid}>
            {people.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  setPeopleOpen(false);
                  if (isOwner) setPickFor(p.id);
                  else openPerson(p.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${p.full_name.split(' ')[0]}, ${rsvpLabel(p)}`}
                style={styles.cell}>
                <View style={styles.avWrap}>
                  <UyeAvatar person={p} size={64 * ETKIN_OLCEK} />
                  <StatusDot rsvp={p.rsvp} />
                </View>
                <Text style={styles.cellName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>
                  {p.id === me ? 'Sen' : p.full_name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.gridNote}>
            {isOwner ? (perms.canMarkAttendance ? 'Kişiye dokun: yanıtını gör, geldi ya da gelmedi işaretle.' : 'Kişiye dokun, yanıtını gör.') : 'Kişiye dokun, profilini aç.'}
          </Text>
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'detay'} title="Detay ve destek" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }}>
          {ev.details ? (
            <>
              <BolumBasligi baslik="Neler olacak?" />
              <Body>{ev.details}</Body>
            </>
          ) : null}
          {ev.notes ? (
            <>
              <BolumBasligi baslik="Notlar" />
              <Body>{ev.notes}</Body>
            </>
          ) : null}
          {!closed ? <StoryCard reason={ev.reason} seed={me + ev.id} /> : null}
          <BolumBasligi baslik="Destekle" />
          <Body style={{ fontSize: Yazi.metin, lineHeight: 20 }}>{supportText(supportCount, REACTION_KINDS.length)}</Body>
          <Reactions summary={ev.reactions} big showUsers={isOwner} disabled={!perms.canSupport} onPress={(k) => run(toggleReaction(ev.id, k))} />
          {isOwner && closed ? <ShareBar message={shareMessage} /> : null}
          {perms.canDelete ? (
            // Tehlikeli işlem: küçük, sade (pembe yazı + ince kenar); "Silinsin mi?" onayı olmadan silinmez.
            <TehlikeDugme
              etiket="Etkinliği sil"
              testID="etkinlik-sil"
              erisimEtiketi="Etkinliği sil. Onay sorulur"
              onPress={() => {
                dokunus('uyari');
                void sil();
              }}
              ikon="trash-2"
              style={{ marginTop: Bosluk.b20 }}
            />
          ) : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'kart' && !!card && !!cardGuest} title="Davet kartı" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }}>
          {isOwner ? (
            <>
              <Body style={{ fontSize: Yazi.metin, lineHeight: 20, marginBottom: Bosluk.b10 }}>Her davetliye kendi adıyla gider. Kimin kartını görmek istersin?</Body>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Bosluk.b8, paddingBottom: Bosluk.b12 }}>
                {people.map((p) => (
                  <Chip key={p.id} label={p.full_name.split(' ')[0]} on={p === cardGuest} onPress={() => setCardFor(p.id)} />
                ))}
              </ScrollView>
            </>
          ) : null}
          {card && cardGuest ? <InviteCard template={card} text={cardText} /> : null}
        </ScrollView>
      </Sheet>

      <Sheet
        visible={panel === 'yorum' && closed}
        title={ev.comments.length ? `Yorumlar (${ev.comments.length})` : 'Yorumlar'}
        tall
        onClose={() => setPanel(null)}
        footer={
          perms.canComment ? (
            <>
              {err ? <Text style={styles.hataUst}>{err}</Text> : null}
              <YorumYaz onComment={(t) => addComment(ev.id, t)} onError={fail} />
            </>
          ) : undefined
        }>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }} keyboardShouldPersistTaps="handled">
          <EventComments
            ev={ev}
            me={me}
            myName={myName}
            onReact={(k, cid) => toggleReaction(ev.id, k, cid)}
            onDelete={async (cid) => {
              // Geri alınamaz: yorum onaysız silinmez.
              if (await confirmAction('Yorum silinsin mi?', 'Yorumun ve tepkileri kalıcı olarak silinecek.', 'Sil')) await deleteComment(ev.id, cid);
            }}
            onError={fail}
          />
          {err && !perms.canComment ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={!!pick && isOwner} title={pick?.full_name ?? ''} onClose={() => setPickFor(null)}>
        {pick ? (
          <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
            <Body>{answerLabel(pick)}</Body>
            {pick.rsvp === 'notGoing' && pick.excuse ? <Body>Mazereti: {pick.excuse}</Body> : null}
            {started && pick.rsvp === 'going' ? <Body>{attendanceText(pick, closed)}</Body> : null}
            {perms.canMarkAttendance && pick.rsvp === 'going' ? (
              <View style={styles.chips}>
                <YanitDugmesi
                  etiket="Geldi"
                  ikon="check"
                  ton="nane"
                  secili={pick.attended === true}
                  onPress={() => {
                    dokunus('hafif');
                    run(setAttendance(ev.id, pick.id, pick.attended === true ? null : true));
                    setPickFor(null);
                  }}
                />
                <YanitDugmesi
                  etiket="Gelmedi"
                  ikon="x"
                  ton="pembe"
                  secili={pick.attended === false}
                  onPress={() => {
                    dokunus('hafif');
                    run(setAttendance(ev.id, pick.id, pick.attended === false ? null : false));
                    setPickFor(null);
                  }}
                />
              </View>
            ) : null}
            <CizgiDugme
              etiket="Profili aç"
              ikon="user"
              yukseklik={52}
              onPress={() => {
                setPickFor(null);
                openPerson(pick.id);
              }}
            />
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={excuseOpen}
        title="Mazeretin ne?"
        onClose={() => setExcuseOpen(false)}
        footer={
          <SheetButton
            label="Gelemiyorum de"
            onPress={() => {
              run(respond(ev.id, 'notGoing', excuse), 'gelemem');
              setExcuseOpen(false);
            }}
          />
        }>
        <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
          <Body>İstersen yaz; yalnızca düzenleyen görür.</Body>
          <TextInput
            value={excuse}
            onChangeText={setExcuse}
            placeholder="Örn. O gün şehir dışındayım"
            placeholderTextColor={Brand.textMuted}
            style={styles.input}
            maxLength={MAX_EXCUSE}
            accessibilityLabel="Mazeret"
          />
        </View>
      </Sheet>

      <Sheet
        visible={confirmClose}
        title="Etkinlik kapansın mı?"
        onClose={() => setConfirmClose(false)}
        footer={
          <SheetButton
            label="Evet, kapat"
            onPress={() => {
              setConfirmClose(false);
              setErr('');
              closeEvent(ev.id)
                .then(() => dokunus('oldu'))
                .catch(fail);
            }}
          />
        }>
        <View style={styles.pencereIc}>
          <Body>
            {absent ? `${absent} kişi gelmedi, ${going.length - absent} kişi geldi.` : going.length ? `${going.length} kişinin hepsi geldi.` : 'Gelen yok.'} Yoklama kesinleşir ve geri alınamaz. Sonra katılanlar yorum yapıp beğenebilir.
          </Body>
        </View>
      </Sheet>
    </Screen>
  );
}

function myAnswerTitle(i: Invitee, closed: boolean) {
  if (closed && i.rsvp === 'going') return i.attended === false ? 'Yoklamada gelmedin olarak işaretlendin' : 'Katıldın';
  if (i.rsvp === 'going') return 'Yanıtın: Geliyorum';
  if (i.rsvp === 'notGoing') return 'Yanıtın: Gelemiyorum';
  return closed ? 'Yanıt vermedin' : 'Davet edildin';
}

function answerLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'Geliyorum dedi.' : a.rsvp === 'notGoing' ? 'Gelemiyorum dedi.' : 'Henüz yanıt vermedi.';
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar ❤️ 👍 👀 ile destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: ❤️ 👍 👀`;
}

function attendanceText(a: Attendee, closed: boolean) {
  // Puan yalnız Profil'de görünür (Fambo, 18 Ara 2026); burada yalnız durum yazar.
  if (a.attended === true) return 'Yoklama: geldi.';
  if (a.attended === false) return 'Yoklama: gelmedi.';
  return closed ? 'Yoklama: geldi.' : 'İşaretlemezsen geldi sayılır.';
}


function rsvpLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'geliyor' : a.rsvp === 'notGoing' ? 'gelemiyor' : 'bekliyor';
}

const GRAY = Brand.seftali;
const CORAL = Brand.pembe;

function RsvpBar({ counts }: { counts: { going: number; notGoing: number; pending: number } }) {
  const total = counts.going + counts.notGoing + counts.pending;
  return (
    <View style={{ marginTop: Bosluk.b8 }}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {total ? (
          <>
            <View style={{ flex: counts.going, backgroundColor: Brand.nane }} />
            <View style={{ flex: counts.pending, backgroundColor: GRAY }} />
            <View style={{ flex: counts.notGoing, backgroundColor: CORAL }} />
          </>
        ) : null}
      </View>
      <Text style={styles.barText}>
        {counts.going} geliyor · {counts.pending} bekliyor · {counts.notGoing} gelemiyor
      </Text>
    </View>
  );
}

function StatusDot({ rsvp }: { rsvp: Attendee['rsvp'] }) {
  const bg = rsvp === 'going' ? Brand.nane : rsvp === 'notGoing' ? CORAL : GRAY;
  return (
    <View style={[styles.dot, { backgroundColor: bg }]}>
      {rsvp === 'going' ? (
        <Icon name="check" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : rsvp === 'notGoing' ? (
        <Icon name="x" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : (
        <Text style={[styles.dotQ, { color: Brand.koyuYazi }]}>?</Text>
      )}
    </View>
  );
}

/** Üst kartın bilgi satırı: ikon kutusu + yazı (+ soluk alt satır). Basılabiliyorsa sağda ok. */
function BilgiSatiri({
  ikon,
  ton,
  yazi,
  alt,
  onPress,
  rol,
  etiket,
  testID,
}: {
  ikon: IconName;
  ton: PastelTon;
  yazi: string;
  alt?: string;
  onPress?: () => void;
  rol?: 'button' | 'link';
  etiket?: string;
  testID?: string;
}) {
  const ic = (
    <>
      <IkonKutu ikon={ikon} ton={ton} boyut={38} />
      <View style={styles.bilgiYazilar}>
        <Text style={styles.bilgiYazi} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {yazi}
        </Text>
        {alt ? (
          <Text style={styles.ozet} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {alt}
          </Text>
        ) : null}
      </View>
    </>
  );
  if (!onPress) return <View style={styles.bilgiSatir}>{ic}</View>;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 2 }}
      accessibilityRole={rol}
      accessibilityLabel={etiket}
      style={({ pressed }) => [styles.bilgiSatir, styles.bilgiBasilir, pressed && { opacity: 0.8 }]}>
      {ic}
      <OkIsareti />
    </Pressable>
  );
}

/**
 * Tasarım 47 yanıt düğmesi. `ana`: henüz yanıt yokken öne çıkan gradyan düğme (Geliyorum).
 * Seçili: düz ton dolgu; değilse tonlu çerçeve. Böylece verilen yanıt ile öneri karışmaz.
 */
function YanitDugmesi({
  etiket,
  ikon,
  ton,
  secili,
  ana,
  onPress,
  testID,
}: {
  etiket: string;
  ikon: IconName;
  ton: PastelTon;
  secili: boolean;
  ana?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  if (ana) return <GradyanDugme etiket={etiket} ikon={ikon} yukseklik={52} onPress={onPress} testID={testID} style={styles.yarim} />;
  const t = PASTEL_TON[ton];
  const renk = secili ? Brand.koyuYazi : t.renk;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ selected: secili }}
      style={({ pressed }) => [styles.yanitDugme, { height: Math.max(TOUCH_MIN, 52 * ETKIN_OLCEK), borderColor: t.renk }, secili && { backgroundColor: t.renk }, pressed && { opacity: 0.85 }]}>
      <Icon name={ikon} size={Ikon.orta * ETKIN_OLCEK} strokeWidth={2.6} color={renk} />
      <Text style={[styles.yanitEtiket, { color: renk }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3}>
        {etiket}
      </Text>
    </Pressable>
  );
}

function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: Brand.koyuYazi }]}>{label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  aralik: { marginTop: Bosluk.b10 },
  ustSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  ustYazi: { flex: 1, minWidth: 0 },
  puan: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b10 },
  puanSayi: { fontFamily: BrandFonts.bold, color: Brand.nane },
  kalanEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa + 2, lineHeight: 30, letterSpacing: -0.5, color: Brand.text, marginTop: Bosluk.b10 },
  bilgiler: { marginTop: Bosluk.b8, gap: Bosluk.b6 },
  bilgiSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  bilgiBasilir: { minHeight: 48 },
  bilgiYazilar: { flex: 1, minWidth: 0 },
  bilgiYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text },
  soru: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text, marginTop: Bosluk.b12, marginLeft: Bosluk.b4 },
  yanitlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  yanitlarSoru: { marginTop: Bosluk.b8 },
  yarim: { flex: 1 },
  yanitDugme: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b8,
    paddingHorizontal: Bosluk.b12,
    borderRadius: Kose.tam,
    borderWidth: 1.5,
    backgroundColor: Brand.surface,
  },
  yanitEtiket: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, letterSpacing: -0.2 },
  yanitYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text },
  mazeret: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b6, marginLeft: Bosluk.b4 },
  kimBaslik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b10 },
  kimBaslikYazi: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text, letterSpacing: -0.3 },
  tumu: { justifyContent: 'center', paddingLeft: Bosluk.b12 },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, lineHeight: 24, color: Brand.lavanta },
  ozet: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  davetGitti: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6 },
  kisiler: { marginTop: Bosluk.b4 },
  yoklama: { marginTop: Bosluk.b8, paddingTop: Bosluk.b10, borderTopWidth: 1, borderTopColor: Brand.line },
  kisiSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 48 },
  hapOrta: { alignSelf: 'center' },
  kisiAd: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, lineHeight: 20, color: Brand.text },
  satirlar: { gap: Bosluk.b10, marginTop: Bosluk.b10 },
  satirYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  hataUst: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginBottom: Bosluk.b8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: Brand.surfaceRaised },
  barText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Bosluk.b16, rowGap: Bosluk.b14 },
  cell: { width: '33.333%', alignItems: 'center', minHeight: 44, gap: Bosluk.b6 },
  avWrap: { width: 64, height: 64 },
  dot: { position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.black },
  dotQ: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text, lineHeight: 14 },
  cellName: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, maxWidth: '90%' },
  gridNote: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12 },
  pencereIc: { paddingHorizontal: SAYFA_KENAR },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  // 53 × ARAYUZ_OLCEGI (0.9) = 48dp: Android en küçük dokunma alanı.
  chip: { minHeight: 53, minWidth: 56, paddingHorizontal: Bosluk.b16, borderRadius: Kose.tam, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.lavanta },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  input: {
    height: 52,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.line,
    paddingHorizontal: Bosluk.b14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
  },
});
