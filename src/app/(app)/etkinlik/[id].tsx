import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { EventComments, Reactions } from '@/components/kimgeliyo/event-comments';
import { StoryCard } from '@/components/kimgeliyo/event-extras';
import { EtkinlikKapak } from '@/components/kimgeliyo/etkinlik-kapak';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { InviteCard } from '@/components/kimgeliyo/invite-card';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ParolaGirKarti } from '@/components/kimgeliyo/parola';
import { openPerson } from '@/components/kimgeliyo/person';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { ShareSheet, useNotice } from '@/components/kimgeliyo/share-sheet';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { TehlikeDugme } from '@/components/sevdigim/dugme';
import { confirmAction } from '@/components/takip/onay';
import {
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  HarfAvatar,
  IkonKutu,
  Kart,
  Satir,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { countdownParts, formatEventDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { cardShareText, findCard } from '@/lib/invite-cards';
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
import { sesCal, type SesAdi } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** event: ekranın sunucudan okuduğu hâli (liste okunamasa da etkinlik açık kalır). */
type Load = { id: string; status: 'loading' | 'ready' | 'missing' | 'error'; error: string; event?: KimGeliyoEvent };

export default function EventDetailScreen() {
  const { id, yeni } = useLocalSearchParams<{ id: string; yeni?: string }>();
  const { profile, session } = useAuth();
  const { events, loadEvent, respond, setAttendance, deleteEvent, closeEvent, addComment, deleteComment, toggleReaction, submitParola } = useKimGeliyo();
  const now = useNow();
  const [excuseOpen, setExcuseOpen] = useState(false);
  const [excuse, setExcuse] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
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
        ) : (
          <Body>{current.status === 'loading' ? 'Yükleniyor…' : 'Bu etkinlik bulunamadı. Silinmiş olabilir.'}</Body>
        )}
        <SiteYazisi />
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
  const closeLabel = !going.length ? 'Etkinliği kapat' : absent ? `Etkinliği kapat · ${absent} kişi gelmedi` : 'Herkes geldi · Etkinliği kapat';
  const supportCount = REACTION_KINDS.reduce((n, k) => n + ev.reactions[k].count, 0);
  const cardText = {
    guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: organizer,
    title: ev.title,
    when: formatEventDate(ev.startsAt),
    place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
  };

  /** İşlem başarılı olunca `ses` çalar; hata olursa hata sesi ve mesaj. */
  const fail = (e: unknown) => {
    setErr(errorToMessage(e, 'Kaydedilemedi.'));
    sesCal('hata');
  };
  const run = (p: Promise<void>, ses?: SesAdi) => {
    setErr('');
    p.then(() => {
      if (ses) sesCal(ses);
    }).catch(fail);
  };

  const waiting = people.filter((p) => p.rsvp === 'pending');
  const [cdD, cdH, cdM] = countdownParts(Date.parse(ev.startsAt), now);
  const sayacYazi = Number(cdD) > 0 ? `${Number(cdD)} gün ${Number(cdH)} saat` : `${Number(cdH)} saat ${Number(cdM)} dk`;
  const shareMessage = [card ? cardShareText(card, cardText) : '', inviteMessage(ev, organizer, formatEventDate(ev.startsAt), etkinlikBaglantisi(ev.id))]
    .filter(Boolean)
    .join('\n\n');
  // Tasarım 47: katılımcı kartında ilk üç kişi (önce gelenler, sonra bekleyenler, sonra gelemeyenler).
  const sirali = [...going, ...waiting, ...notGoing];
  const ozetSayilar = [`${going.length} geliyor`, waiting.length ? `${waiting.length} bekliyor` : '', notGoing.length ? `${notGoing.length} gelemiyor` : ''].filter(Boolean).join(' · ');
  const yanitVerebilir = !isOwner && !!mine && perms.canRsvp;
  // Tasarım 47 sırası: "Cumartesi 26 Aralık · 10:00".
  const [gunAy = '', saatYazi = ''] = formatEventDate(ev.startsAt).split(' · ');
  const gunParca = gunAy.split(' ');
  const zamanYazi = gunParca.length === 3 ? `${gunParca[2]} ${gunParca[0]} ${gunParca[1]} · ${saatYazi}` : formatEventDate(ev.startsAt);
  const katilimci = (p: Invitee) => {
    const ad = p.id === me ? 'Sen' : p.full_name;
    const hap: { etiket: string; ton: PastelTon } =
      p.rsvp === 'going'
        ? { etiket: started && p.attended === false ? 'Gelmedi' : 'Geliyor', ton: started && p.attended === false ? 'pembe' : 'nane' }
        : p.rsvp === 'notGoing'
          ? { etiket: 'Gelemiyor', ton: 'pembe' }
          : { etiket: 'Bekliyor', ton: 'seftali' };
    return (
      <Pressable
        key={p.id}
        onPress={() => (isOwner ? setPickFor(p.id) : openPerson(p.id))}
        accessibilityRole="button"
        accessibilityLabel={`${ad}, ${hap.etiket}`}
        style={({ pressed }) => [styles.kisiSatir, pressed && { opacity: 0.8 }]}>
        <HarfAvatar ad={p.full_name} boyut={36} />
        <Text style={styles.kisiAd} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {ad}
        </Text>
        <Hap etiket={hap.etiket} ton={hap.ton} tur="dolu" style={styles.hapOrta} />
      </Pressable>
    );
  };

  return (
    <Screen
      header={<AppHeader right={<YuvarlakIkonDugme ikon="share-2" etiket="Paylaş" testID="etkinlik-paylas" onPress={() => setShareOpen(true)} />} />}>
      {/* 9.15 (Tasarım 360): üstte kapak; görsel yoksa KimGeliyo? logosu. */}
      <View style={{ marginBottom: Bosluk.b12 }}>
        <EtkinlikKapak uri={ev.coverImage} />
      </View>
      {/* Tasarım 47: gradyan kenarlı üst kart (ikon + geri sayım, başlık, zaman, yer). */}
      <GradyanKenarKart>
        <View style={styles.ustSatir}>
          <EtkinlikIkonu reason={ev.reason} boyut={72} />
          <View style={{ flex: 1, minWidth: 0 }}>
            {!started ? (
              <View accessible accessibilityLabel={`Başlamasına ${Number(cdD)} gün ${Number(cdH)} saat ${Number(cdM)} dakika`}>
                <Text style={styles.kalanEtiket} maxFontSizeMultiplier={1.2}>
                  Başlamasına kalan
                </Text>
                <GradyanYazi boyut={28}>{sayacYazi}</GradyanYazi>
              </View>
            ) : (
              <Text style={styles.done} accessibilityLiveRegion="polite">
                {closed
                  ? 'Etkinlik kapandı. Puanlar işlendi.'
                  : isOwner
                    ? 'Etkinlik başladı. Kim geldi? Gelmeyenleri işaretle, sonra kapat.'
                    : 'Etkinlik başladı. Yoklamayı düzenleyen alacak.'}
              </Text>
            )}
          </View>
        </View>
        <Text style={styles.title} numberOfLines={3} maxFontSizeMultiplier={1.15} accessibilityRole="header">
          {ev.title}
        </Text>
        <View style={styles.bilgiler}>
          <View style={styles.bilgiSatir}>
            <IkonKutu ikon="clock" ton="lavanta" boyut={40} />
            <Text style={styles.bilgiYazi} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {zamanYazi}
            </Text>
          </View>
          {ev.location ? (
            <Pressable onPress={() => Linking.openURL(mapsUrl(ev.location!))} accessibilityRole="link" accessibilityLabel={`Konum: ${[ev.location.name, ev.location.address].filter(Boolean).join(', ')}. Haritada aç`} style={styles.bilgiSatir}>
              <IkonKutu ikon="map-pin" ton="seftali" boyut={40} />
              <Text style={styles.bilgiYazi} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {[ev.location.name, ev.location.address].filter(Boolean).join(', ')}
              </Text>
            </Pressable>
          ) : null}
          {!isOwner ? (
            <Pressable onPress={() => openPerson(ev.owner.id)} accessibilityRole="button" accessibilityLabel={`Düzenleyen: ${ev.owner.full_name}. Profili aç`} style={styles.bilgiSatir}>
              <IkonKutu ikon="user" ton="nane" boyut={40} />
              <Text style={styles.bilgiYazi} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                Düzenleyen {ev.owner.full_name.split(' ')[0]} ›
              </Text>
            </Pressable>
          ) : ev.hasParola ? (
            <View style={styles.bilgiSatir}>
              <IkonKutu ikon="lock" ton="nane" boyut={40} />
              <Text style={styles.bilgiYazi}>Parola açık</Text>
            </View>
          ) : null}
        </View>
      </GradyanKenarKart>

      {/* Yanıt: Geliyorum / Gelemem (veride "belki" yok). */}
      {!isOwner && mine ? (
        <View testID="benim-yanitim" style={styles.yanitlar}>
          {yanitVerebilir ? (
            <>
              <YanitDugmesi
                etiket="Geliyorum"
                ikon="check"
                ton="nane"
                secili={mine.rsvp === 'going'}
                testID="yanit-katiliyorum"
                onPress={() => {
                  if (mine.rsvp !== 'going') run(respond(ev.id, 'going'), 'isaret_geliyor');
                }}
              />
              <YanitDugmesi
                etiket="Gelemem"
                ikon="x"
                ton="pembe"
                secili={mine.rsvp === 'notGoing'}
                testID="yanit-katilamiyorum"
                onPress={() => {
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
            </Kart>
          )}
        </View>
      ) : null}
      {!isOwner && mine?.rsvp === 'notGoing' && mine.excuse ? (
        <Text style={styles.mazeret} numberOfLines={2}>
          Mazeretin: {mine.excuse}
        </Text>
      ) : null}

      {/* Tek öne çıkan kart üstteki; katılımcılar düz kart (Madde 3). */}
      <Kart style={{ marginTop: Bosluk.b14 }} dolgu={Bosluk.b16}>
        <View style={styles.kimBaslik}>
          <Text style={styles.kimBaslikYazi} accessibilityRole="header">
            Katılımcılar
          </Text>
          <Pressable
            onPress={() => setPeopleOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Tüm katılımcılar, ${people.length} kişi`}
            testID="davetliler-tumu"
            hitSlop={10}
            style={styles.tumu}>
            <Text style={styles.tumuYazi}>Tümü ({people.length})</Text>
          </Pressable>
        </View>
        <Text style={styles.ozet} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {ozetSayilar}
        </Text>
        {isOwner ? (
          <View style={styles.davetGitti}>
            <Icon name="check" size={14} strokeWidth={3} color={yeni ? Brand.nane : Brand.textMuted} />
            <Text style={[styles.ozet, { marginTop: 0 }, yeni ? { color: Brand.nane } : null]} accessibilityLiveRegion="polite">
              {people.length} kişiye davet gitti
            </Text>
          </View>
        ) : null}
        <View style={styles.kisiler}>{sirali.slice(0, 3).map(katilimci)}</View>
      </Kart>

      {!isOwner && mine && (needsParola(ev, now) || (ev.hasParola && ev.myParolaOk && !closed)) ? (
        <ParolaGirKarti
          tamam={ev.myParolaOk}
          onGonder={async (p) => {
            await submitParola(ev.id, p);
            sesCal('isaret_geliyor');
          }}
        />
      ) : null}

      <View style={styles.satirlar}>
        <Kart dolgu={Bosluk.b12} onPress={() => setPanel('detay')} testID="etkinlik-detay-ac" etiket="Detay ve destek">
          <Satir sol={<IkonKutu ikon="sparkles" ton="lavanta" boyut={40} />} sag={<Icon name="chevron-right" size={20} color={Brand.textMuted} />}>
            <Text style={styles.satirYazi} numberOfLines={1}>
              {ev.details || 'Detay ve destek'}
            </Text>
          </Satir>
        </Kart>
        {card && cardGuest ? (
          <Kart dolgu={Bosluk.b12} onPress={() => setPanel('kart')} etiket="Davet kartı">
            <Satir sol={<IkonKutu ikon="ticket" ton="seftali" boyut={40} />} sag={<Icon name="chevron-right" size={20} color={Brand.textMuted} />}>
              <Text style={styles.satirYazi}>Davet kartı</Text>
            </Satir>
          </Kart>
        ) : null}
        {closed ? (
          <Kart dolgu={Bosluk.b12} onPress={() => setPanel('yorum')} etiket={`Yorumlar ${ev.comments.length}`}>
            <Satir sol={<IkonKutu ikon="message-circle" ton="nane" boyut={40} />} sag={<Icon name="chevron-right" size={20} color={Brand.textMuted} />}>
              <Text style={styles.satirYazi}>Yorumlar · {ev.comments.length}</Text>
            </Satir>
          </Kart>
        ) : null}
      </View>

      {err ? <Text style={styles.err}>{err}</Text> : null}
      <View style={styles.altEylem}>
        {isOwner && perms.canClose ? (
          <GradyanDugme etiket={closeLabel} onPress={() => setConfirmClose(true)} ikon="circle-check" />
        ) : isOwner && !closed ? (
          <CizgiDugme
            etiket="Arkadaşını davet et"
            ikon="plus"
            ikonRengi={Brand.nane}
            testID="arkadas-davet-paylas"
            onPress={() => setShareOpen(true)}
          />
        ) : null}
      </View>
      <SiteYazisi />
      {notice.node}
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
                  <UyeAvatar person={p} size={64} />
                  <StatusDot rsvp={p.rsvp} />
                </View>
                <Text style={styles.cellName} numberOfLines={1}>
                  {p.id === me ? 'Sen' : p.full_name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.gridNote}>
            {isOwner ? (perms.canMarkAttendance ? 'Kişiye dokun: yanıtını gör, geldi/gelmedi işaretle' : 'Kişiye dokun, yanıtını gör') : 'Kişiye dokun, profilini aç'}
          </Text>
        </ScrollView>
      </Sheet>

      <Sheet visible={panel === 'detay'} title="Detay" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16, gap: Bosluk.b8 }}>
          {ev.details ? (
            <>
              <Label>Detay</Label>
              <Body>{ev.details}</Body>
            </>
          ) : null}
          {ev.notes ? (
            <>
              <Label>Notlar</Label>
              <Body>{ev.notes}</Body>
            </>
          ) : null}
          {!closed ? <StoryCard reason={ev.reason} seed={me + ev.id} /> : null}
          <H2>Destekle</H2>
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
                setPanel(null);
                setConfirmDelete(true);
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

      <Sheet visible={panel === 'yorum' && closed} title="Yorumlar" tall onClose={() => setPanel(null)}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b16 }} keyboardShouldPersistTaps="handled">
          <EventComments
            ev={ev}
            me={me}
            myName={myName}
            onReact={(k, cid) => toggleReaction(ev.id, k, cid)}
            onComment={(t) => addComment(ev.id, t)}
            onDelete={async (cid) => {
              // Geri alınamaz: yorum onaysız silinmez.
              if (await confirmAction('Yorum silinsin mi?', 'Yorumun ve tepkileri kalıcı olarak silinecek.', 'Sil')) await deleteComment(ev.id, cid);
            }}
            onError={fail}
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={!!pick && isOwner} title={pick?.full_name ?? ''} onClose={() => setPickFor(null)}>
        {pick ? (
          <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
            <Body style={{ fontSize: Yazi.metin }}>Yanıtı: {answerLabel(pick)}</Body>
            {pick.rsvp === 'notGoing' && pick.excuse ? <Body style={{ fontSize: Yazi.metin }}>Mazeret: {pick.excuse}</Body> : null}
            {started && pick.rsvp === 'going' ? <Body style={{ fontSize: Yazi.metin }}>{attendanceText(pick, closed, ev.reason)}</Body> : null}
            {perms.canMarkAttendance && pick.rsvp === 'going' ? (
              <View style={styles.chips}>
                <Chip
                  label="Geldi"
                  on={pick.attended === true}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === true ? null : true));
                    setPickFor(null);
                  }}
                />
                <Chip
                  label="Gelmedi"
                  danger
                  on={pick.attended === false}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === false ? null : false));
                    setPickFor(null);
                  }}
                />
              </View>
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="Profili aç"
                onPress={() => {
                  setPickFor(null);
                  openPerson(pick.id);
                }}
              />
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={excuseOpen}
        title="Mazeretin ne?"
        onClose={() => setExcuseOpen(false)}
        footer={
          <SheetButton
            label="Katılamıyorum de"
            onPress={() => {
              run(respond(ev.id, 'notGoing', excuse), 'isaret_gelmiyor');
              setExcuseOpen(false);
            }}
          />
        }>
        <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
          <Body style={{ fontSize: Yazi.metin }}>Mazeret isteğe bağlı; yalnızca düzenleyen görür.</Body>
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
                .then(() => {
                  // Puan işlendi: gelmeyen varsa düşüş, hepsi geldiyse artış sesi (etkinlik_kapandi yalnızca bildirimdir).
                  if (going.length) sesCal(absent ? 'puan_dustu' : 'puan_artti');
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          {absent ? `${absent} kişi gelmedi, ${going.length - absent} kişi geldi.` : going.length ? `${going.length} kişinin hepsi geldi.` : 'Gelen yok.'} Yoklama kesinleşir ve geri alınamaz. Sonra katılanlar yorum yapıp beğenebilir.
        </Body>
      </Sheet>

      <Sheet
        visible={confirmDelete}
        title="Silinsin mi?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <SheetButton
            danger
            label="Evet, sil"
            onPress={() => {
              setConfirmDelete(false);
              deleteEvent(ev.id)
                .then(() => {
                  router.replace('/');
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          &quot;{ev.title}&quot;, yanıtları ve yorumlarıyla birlikte silinecek.{closed ? '' : ' Davetlilere iptal bildirimi gider.'}
        </Body>
      </Sheet>
    </Screen>
  );
}

function myAnswerTitle(i: Invitee, closed: boolean) {
  if (closed && i.rsvp === 'going') return i.attended === false ? 'Yoklamada gelmedin olarak işaretlendin' : 'Katıldın';
  if (i.rsvp === 'going') return 'Yanıtın: Katılıyorum';
  if (i.rsvp === 'notGoing') return 'Yanıtın: Katılamıyorum';
  return closed ? 'Yanıt vermedin' : 'Davet edildin';
}

function answerLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'Katılıyorum' : a.rsvp === 'notGoing' ? 'Katılamıyorum' : 'Henüz yanıt vermedi';
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar ❤️ 👍 👀 ile destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: ❤️ 👍 👀`;
}

function attendanceText(a: Attendee, closed: boolean, reason: string) {
  // Puan yalnız Profil'de görünür (Fambo, 18 Ara 2026); burada yalnız durum yazar.
  if (a.attended === true) return 'Geldi';
  if (a.attended === false) return 'Gelmedi';
  return closed ? 'Geldi' : 'İşaretlenmezse geldi sayılır';
}



function rsvpLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'geliyor' : a.rsvp === 'notGoing' ? 'gelmiyor' : 'bekleniyor';
}

const GRAY = Brand.seftali;
const CORAL = Brand.pembe;

function RsvpBar({ counts }: { counts: { going: number; notGoing: number; pending: number } }) {
  const total = counts.going + counts.notGoing + counts.pending;
  return (
    <View style={{ marginTop: Bosluk.b22 }}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {total ? (
          <>
            <View style={{ flex: counts.going, backgroundColor: Brand.nane }} />
            <View style={{ flex: counts.notGoing, backgroundColor: CORAL }} />
            <View style={{ flex: counts.pending, backgroundColor: GRAY }} />
          </>
        ) : null}
      </View>
      <Text style={styles.barText}>
        {counts.going} geliyor · {counts.notGoing} gelmiyor · {counts.pending} bekleniyor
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


/** Tasarım 47 yanıt düğmesi: ikon üstte, yazı altta. Seçili: düz ton dolgu (gradyan yalnız ana eylemde); değilse tonlu çerçeve. */
function YanitDugmesi({ etiket, ikon, ton, secili, onPress, testID }: { etiket: string; ikon: IconName; ton: PastelTon; secili: boolean; onPress: () => void; testID?: string }) {
  const t = PASTEL_TON[ton];
  const ic = (
    <>
      <Icon name={ikon} size={22} strokeWidth={2.8} color={secili ? Brand.koyuYazi : t.renk} />
      <Text style={[styles.yanitEtiket, { color: secili ? Brand.koyuYazi : t.renk }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {etiket}
      </Text>
    </>
  );
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ selected: secili }}
      style={({ pressed }) => [styles.yanitDugme, secili ? [styles.yanitSecili, { backgroundColor: t.renk, borderColor: t.renk }] : { borderColor: t.renk }, pressed && { opacity: 0.85 }]}>
      <View style={styles.yanitIc}>{ic}</View>
    </Pressable>
  );
}

function Chip({ label, on, danger, onPress, testID }: { label: string; on?: boolean; danger?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && (danger ? styles.chipDanger : styles.chipOn)]}>
      <Text style={[styles.chipText, on && { color: Brand.koyuYazi }]}>{label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  ustSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16 },
  kalanEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac + 2, lineHeight: 36, letterSpacing: -0.6, color: Brand.text, marginTop: Bosluk.b14 },
  bilgiler: { marginTop: Bosluk.b12, gap: Bosluk.b8 },
  bilgiSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 53 },
  bilgiYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum, color: Brand.text },
  done: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 22, color: Brand.lavanta },
  yanitlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  yanitDugme: { flex: 1, minHeight: 64, borderRadius: Kose.k20, borderWidth: 1.5, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b2, paddingVertical: Bosluk.b8, overflow: 'hidden' },
  yanitSecili: { borderWidth: 1.5 },
  yanitIc: { alignItems: 'center', gap: Bosluk.b2 },
  yanitEtiket: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum },
  yanitYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  mazeret: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  kimBaslik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kimBaslikYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, color: Brand.text, letterSpacing: -0.3 },
  tumu: { minHeight: 53, justifyContent: 'center', paddingLeft: Bosluk.b12 },
  tumuYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, color: Brand.lavanta },
  ozet: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  davetGitti: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b4 },
  kisiler: { marginTop: Bosluk.b8 },
  kisiSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 53, paddingVertical: Bosluk.b2 },
  hapOrta: { alignSelf: 'center' },
  kisiAd: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum, color: Brand.text },
  satirlar: { gap: Bosluk.b10, marginTop: Bosluk.b14 },
  satirYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart + 1, color: Brand.text },
  altEylem: { marginTop: Bosluk.b14 },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: Brand.surfaceRaised },
  barText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Bosluk.b16, rowGap: Bosluk.b14 },
  cell: { width: '33.333%', alignItems: 'center', minHeight: 44, gap: Bosluk.b6 },
  avWrap: { width: 64, height: 64 },
  dot: { position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.black },
  dotQ: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text, lineHeight: 14 },
  cellName: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, maxWidth: '90%' },
  gridNote: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12, opacity: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  // 53 × ARAYUZ_OLCEGI (0.9) = 48dp: Android en küçük dokunma alanı.
  chip: { minHeight: 53, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.lavanta },
  chipDanger: { backgroundColor: Brand.pembe },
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
