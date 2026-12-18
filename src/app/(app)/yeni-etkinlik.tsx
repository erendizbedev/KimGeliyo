import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { CardPicker } from '@/components/kimgeliyo/card-picker';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { FORM_YAZI_SINIRI, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { PremiumLockSheet, type LockTopic } from '@/components/kimgeliyo/premium-lock';
import { EtkinlikParolaSecimi } from '@/components/kimgeliyo/parola';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { AvatarYigini, IlerlemeHalkasi, KartEtiketi, YeniKart } from '@/components/kimgeliyo/yeni-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { formatEventDate, formatTrDay } from '@/lib/date-utils';
import { isPerkEnabled, isReasonLocked } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { EVENT_ERROR_MESSAGES, MAX_TITLE, validateEvent, type EventFieldError, type EventLocation } from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** bulusma_olustu (0,21 s) bitince davet_gitti başlasın. */
const DAVET_SES_GECIKME_MS = 300;

/** Hazır duran sebepler (yeni-1 tasarım 10); geri kalanı "Tümü" ile açılır. */
const HIZLI_SEBEPLER = ['hali-saha', 'kahve', 'dogum-gunu', 'aksam-yemegi'];
/** Saat penceresindeki hazır saatler; başka saat takvimden seçilir. */
const SAATLER = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const KISA_GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const KISA_AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function gunBasi(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Bugün, Yarın ve (yarından sonraki) ilk Cumartesi; Cumartesi yarına denk gelirse Pazar. */
export function hizliGunler(simdi: number): { etiket: string; gun: number }[] {
  const bugun = gunBasi(simdi);
  const gunEkle = (n: number) => {
    const d = new Date(bugun);
    d.setDate(d.getDate() + n);
    return d.getTime();
  };
  const liste = [
    { etiket: 'Bugün', gun: bugun },
    { etiket: 'Yarın', gun: gunEkle(1) },
  ];
  for (let n = 2; n <= 8; n++) {
    const g = gunEkle(n);
    const hg = new Date(g).getDay();
    if (hg === 6 || hg === 0) {
      liste.push({ etiket: GUN_ADLARI[hg], gun: g });
      break;
    }
  }
  return liste;
}

/** Gün başı + saat -> ISO (yerel saat). */
export function zamanBirlestir(gun: number, saat: number): string {
  const d = new Date(gun);
  d.setHours(saat, 0, 0, 0);
  return d.toISOString();
}

type SheetName = 'reason' | 'people' | 'when' | 'where' | 'card' | 'saat' | 'ekstra' | null;

/** "Kim Geliyo?" — yeni buluşma oluşturma. */
export default function NewEventScreen() {
  const { createEvent, premium, quota, refreshPremium } = useKimGeliyo();
  // Davet edilebilenler: takip ettiğin kişiler (isteğini kabul edenler), sunucudan.
  const { followingPeople, refresh: refreshFollow, listStatus, listError } = useFollow();
  const { profile } = useAuth();
  useFocusEffect(
    useCallback(() => {
      void refreshPremium();
      void refreshFollow();
    }, [refreshPremium, refreshFollow]),
  );
  const [sheet, setSheet] = useState<SheetName>(null);
  const [lock, setLock] = useState<LockTopic | null>(null);
  const [reason, setReasonState] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [inviteeIds, setInviteeIds] = useState<string[]>([]);
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [parolaAcik, setParolaAcik] = useState(false);
  const [parola, setParola] = useState('');
  const [error, setError] = useState<EventFieldError | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [gun, setGun] = useState<number | null>(null);
  const [saat, setSaat] = useState<number | null>(null);
  const [ozelZaman, setOzelZaman] = useState<string | null>(null);
  const [simdi] = useState(() => Date.now());

  const r = findReason(reason);
  const gunler = hizliGunler(simdi);
  // Hızlı çiplerden (gün + saat) ya da takvimden (ozelZaman) gelen zaman.
  const startsAt = ozelZaman ?? (gun !== null && saat !== null ? zamanBirlestir(gun, saat) : null);
  // Seçili sebep hızlı listede yoksa ilk kutuya gelir (her zaman görünür kalsın).
  const hizliSebepler = reason && !HIZLI_SEBEPLER.includes(reason) ? [reason, ...HIZLI_SEBEPLER.slice(0, -1)] : HIZLI_SEBEPLER;
  const close = () => setSheet(null);
  const picked = inviteeIds.map((id) => followingPeople.find((p) => p.id === id)).filter((p) => !!p);
  // Premium davet kartları: yalnızca Premium'da ve kartı olan sebeplerde.
  const cardsOpen = premium.isPremium && isPerkEnabled('inviteCards');
  const cards = cardsOpen ? cardsForReason(reason) : [];
  // Ücretsiz kullanıcı kartı olan bir sebebi seçince kilitli kart satırı görür (sebep kilitlenmez).
  const lockedCards = !cardsOpen && isPerkEnabled('inviteCards') ? cardsForReason(reason) : [];
  const card = findCard(cardId);
  const host = profile?.full_name || profile?.username || '';
  const cardSample = {
    guestName: picked[0]?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: host,
    title: title.trim() || r?.label || '',
    when: startsAt ? formatEventDate(startsAt) : '',
    place: location ? [location.name, location.address].filter(Boolean).join(', ') : '',
  };
  const limitReached = !quota.canCreate;
  // Zorunlu üç adım: sebep, kişiler, tarih. Alt çubukta ilerleme olarak gösterilir.
  const steps = [!!reason, inviteeIds.length > 0, !!startsAt];
  const doneCount = steps.filter(Boolean).length;

  /** Sebep değişince o sebebe ait olmayan kart seçimi düşer. */
  function setReason(key: string) {
    setReasonState(key);
    if (cardId && findCard(cardId)?.reasonKey !== key) setCardId(null);
    // Premium'da sebebin özel kartı hazır gelir; istenirse değiştirilir ya da kaldırılır.
    if (premium.isPremium && isPerkEnabled('inviteCards') && findCard(cardId)?.reasonKey !== key) setCardId(cardsForReason(key)[0]?.id ?? null);
  }

  async function onSave() {
    if (saving) return;
    if (limitReached) {
      setLock({ kind: 'limit' });
      return;
    }
    const input = { reason: reason ?? '', title, startsAt: startsAt ?? '', inviteeIds, location, details, notes, inviteCardId: cardId, parola: parolaAcik ? parola : null };
    const err = validateEvent(input);
    setError(err);
    setSaveError('');
    if (err) {
      sesCal('hata');
      return;
    }
    setSaving(true);
    try {
      const ev = await createEvent(input);
      // Üst üste binmesin: önce buluşma oluştu, kısa aralıkla davet gitti (davetli varsa).
      sesCal('bulusma_olustu');
      if (inviteeIds.length) setTimeout(() => sesCal('davet_gitti'), DAVET_SES_GECIKME_MS);
      router.replace({ pathname: '/etkinlik/[id]', params: { id: ev.id, yeni: '1' } });
    } catch (e) {
      setSaveError(errorToMessage(e, 'Kaydedilemedi.'));
      setSaving(false);
      const code = (e as { code?: string }).code;
      if (code === 'monthly_limit_reached') setLock({ kind: 'limit' });
      else if (code === 'premium_required') setLock({ kind: isReasonLocked(reason, false) ? 'reason' : 'card', reason: reason ?? '' });
      else sesCal('hata');
    }
  }

  const kisaGun = (ms: number) => {
    const d = new Date(ms);
    return `${KISA_GUN[d.getDay()]} ${d.getDate()} ${KISA_AY[d.getMonth()]}`;
  };
  const saatYazi = ozelZaman ? formatEventDate(ozelZaman).split(' · ')[1] : saat !== null ? `${saat}:00` : 'Saat';
  const ozet = [r?.label, picked.length ? `${picked.length} kişi` : null].filter(Boolean).join(' · ') || 'Sebebi seç, kişileri ekle, gerisi kolay.';
  const ekstraDolu = [title.trim() ? 'başlık' : '', details.trim() || notes.trim() ? 'not' : '', card ? 'davet kartı' : '', parolaAcik ? 'parola' : ''].filter(Boolean);
  const ekstraHata = error === 'title' || error === 'parola';

  const hakCipi = quota.isPremium ? (
    <View style={styles.hak} accessibilityLabel="Premium, sınırsız buluşma">
      <Icon name="crown" size={16} color={Brand.yellow} />
      <Text style={styles.hakYazi} numberOfLines={1}>
        Premium · sınırsız
      </Text>
    </View>
  ) : quota.limit !== null ? (
    <Pressable
      testID="aylik-hak"
      onPress={() => setLock({ kind: 'limit' })}
      accessibilityRole="button"
      accessibilityLabel={
        limitReached
          ? `Bu ayki buluşma hakkın doldu. Yeni hakkın ${quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : "ayın 1'inde"} gelir.`
          : `Bu ay ${quota.remaining} buluşma hakkın kaldı. Ücretsiz planda ayda ${quota.limit} buluşma.`
      }
      style={[styles.hak, limitReached && styles.hakDolu]}>
      <Icon name={limitReached ? 'lock' : 'calendar-days'} size={16} color={limitReached ? Brand.black : Brand.yellow} />
      <Text style={[styles.hakYazi, limitReached && { color: Brand.black }]} numberOfLines={1}>
        {limitReached ? 'Hak doldu' : `${quota.remaining} hak kaldı`}
      </Text>
    </Pressable>
  ) : null;

  return (
    <Screen
      sigdir
      header={<AppHeader right={hakCipi} />}
      footer={
        <View style={{ gap: Bosluk.b6 }}>
          {(error && error !== 'parola') || saveError ? (
            <Text style={styles.error} accessibilityLiveRegion="polite" numberOfLines={2}>
              {saveError || EVENT_ERROR_MESSAGES[error!]}
            </Text>
          ) : error === 'parola' ? (
            <Text style={styles.error} accessibilityLiveRegion="polite" numberOfLines={2}>
              {EVENT_ERROR_MESSAGES.parola}
            </Text>
          ) : null}
          <Dugme
            testID="etkinlik-gonder"
            etiket={limitReached ? "Bu ayın hakkı doldu · Premium'a bak" : saving ? 'Kaydediliyor…' : 'Kimler geliyor, gönder'}
            onPress={onSave}
            yukleniyor={saving}
            ikon={limitReached ? null : <Icon name="send" size={20} strokeWidth={2.4} color={Brand.black} />}
          />
          <SiteYazisi />
        </View>
      }>
      {/* Yeni-1 tasarım 10: üç zorunlu adım tek ekranda (sebep, zaman, kişiler); isteğe bağlılar alttan açılan pencerede. */}
      <View style={styles.ust}>
        <View style={{ flex: 1 }}>
          <Text style={styles.baslik} maxFontSizeMultiplier={1.15} accessibilityRole="header" numberOfLines={1}>
            Yeni buluşma
          </Text>
          <Text style={styles.sub} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
            {ozet}
          </Text>
        </View>
        <View accessible accessibilityLabel={`Zorunlu adımlar: 3 adımdan ${doneCount} tanesi tamam`}>
          <IlerlemeHalkasi oran={doneCount / 3} boy={64} kalinlik={6}>
            <Text style={styles.halkaYazi}>{doneCount}/3</Text>
          </IlerlemeHalkasi>
        </View>
      </View>

      <YeniKart style={[styles.kart, error === 'reason' && styles.kartHata]}>
        <KartEtiketi sag={r?.label ?? 'Tümü ›'} onSag={() => setSheet('reason')} sagTestID="sebep-tumu">
          Ne için?
        </KartEtiketi>
        <View style={styles.sebepler}>
          {hizliSebepler.map((key) => {
            const rr = findReason(key);
            if (!rr) return null;
            const secili = reason === key;
            const kilitli = isReasonLocked(key, premium.isPremium);
            return (
              <Pressable
                key={key}
                testID={`hizli-sebep-${key}`}
                accessibilityRole="button"
                accessibilityState={{ selected: secili }}
                accessibilityLabel={kilitli ? `${rr.label}, Premium'a özel` : rr.label}
                onPress={() => (kilitli ? setLock({ kind: 'reason', reason: key }) : setReason(key))}
                style={({ pressed }) => [styles.sebep, secili && styles.sebepSecili, pressed && { opacity: 0.8 }]}>
                <ReasonBadge reason={key} size={44} style={kilitli ? { opacity: 0.55 } : undefined} />
                {kilitli ? (
                  <View style={styles.kilit}>
                    <Icon name="lock" size={11} color={Brand.text} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
          <Pressable onPress={() => setSheet('reason')} accessibilityRole="button" accessibilityLabel="Tüm sebepler" style={({ pressed }) => [styles.sebep, styles.tumu, pressed && { opacity: 0.8 }]}>
            <Text style={styles.tumuYazi} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Tümü
            </Text>
          </Pressable>
        </View>
      </YeniKart>

      <YeniKart style={[styles.kart, (error === 'startsAt' || error === 'past') && styles.kartHata]}>
        <KartEtiketi>Ne zaman?</KartEtiketi>
        <View style={styles.cipler}>
          {gunler.map((g, i) => (
            <Cip
              key={g.etiket}
              etiket={i === 2 ? kisaGun(g.gun) : g.etiket}
              a11y={g.etiket}
              secili={!ozelZaman && gun === g.gun}
              onPress={() => {
                setOzelZaman(null);
                setGun(g.gun);
              }}
            />
          ))}
          <Cip
            etiket={ozelZaman ? kisaGun(Date.parse(ozelZaman)) : undefined}
            a11y={ozelZaman ? formatEventDate(ozelZaman) : 'Tarih seç'}
            ikon="calendar-days"
            testID="tarih-sec"
            secili={!!ozelZaman}
            onPress={() => setSheet('when')}
          />
        </View>
        <View style={[styles.cipler, { marginTop: Bosluk.b10 }]}>
          <Alan ikon="clock" deger={saatYazi} bos={saatYazi === 'Saat'} a11y={`Saat: ${saatYazi}`} testID="saat-sec" onPress={() => setSheet('saat')} style={{ flex: 1 }} />
          <Alan
            ikon="map-pin"
            deger={location ? location.name || location.address || 'Konum' : 'Konum'}
            bos={!location}
            a11y={`Konum: ${location ? [location.name, location.address].filter(Boolean).join(' · ') : 'Ekle'}`}
            testID="konum-sec"
            onPress={() => setSheet('where')}
            style={{ flex: 1.6 }}
          />
        </View>
      </YeniKart>

      <YeniKart style={[styles.kart, styles.kisiKart, error === 'invitees' && styles.kartHata]}>
        <Pressable testID="davetli-sec" onPress={() => setSheet('people')} accessibilityRole="button" accessibilityLabel={picked.length ? `${picked.length} kişi davetli. Değiştir` : 'Kimler gelsin? Kişi seç'} style={styles.kisiSol}>
          {picked.length ? (
            <AvatarYigini kisiler={picked} boy={40} />
          ) : (
            <View style={styles.kisiBos}>
              <Icon name="users" size={20} color={Brand.yellow} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.kisiSayi, !picked.length && { fontSize: Yazi.kart }]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              {picked.length ? `${picked.length} kişi` : 'Davetliler'}
            </Text>
            {listStatus === 'error' ? (
              <Text style={styles.kisiAlt} numberOfLines={1}>
                Yüklenemedi.{' '}
                <Text style={styles.link} onPress={() => void refreshFollow()} accessibilityRole="button" accessibilityLabel={`${listError} Takip ettiklerin yüklenemedi. Tekrar dene`}>
                  Tekrar dene
                </Text>
              </Text>
            ) : listStatus === 'ready' && !followingPeople.length ? (
              <Text style={styles.kisiAlt} numberOfLines={2} testID="davet-bos">
                Önce kişi bul, takip et
              </Text>
            ) : (
              <Text style={styles.kisiAlt} numberOfLines={1}>
                {picked.length ? 'davetli' : 'Kişi seç ›'}
              </Text>
            )}
          </View>
        </Pressable>
        <Dugme
          tur="ikinci"
          yukseklik={48}
          etiket="Kişi bul"
          testID="kisi-bul-ac"
          style={{ paddingHorizontal: Bosluk.b14 }}
          ikon={<Icon name="plus" size={18} strokeWidth={2.4} color={Brand.text} />}
          onPress={() => router.push('/kisi-bul')}
        />
      </YeniKart>

      <Pressable
        onPress={() => setSheet('ekstra')}
        accessibilityRole="button"
        accessibilityLabel={`Başlık, not, davet kartı. İsteğe bağlı${ekstraDolu.length ? `: ${ekstraDolu.join(', ')} eklendi` : ''}`}
        testID="istege-bagli"
        style={({ pressed }) => [styles.ekstra, ekstraHata && { borderColor: Brand.danger }, pressed && { backgroundColor: Brand.surface }]}>
        <Icon name="notebook-pen" size={20} color={Brand.textMuted} />
        <View style={{ flex: 1 }}>
          <Text style={styles.ekstraYazi} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
            {title.trim() || 'Başlık, not, davet kartı'}
          </Text>
          <Text style={styles.ekstraSag} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
            {ekstraDolu.length ? `${ekstraDolu.join(', ')} eklendi` : 'isteğe bağlı'}
          </Text>
        </View>
        <Icon name="chevron-right" size={18} color={Brand.textFaint} />
      </Pressable>

      <Sheet visible={sheet === 'saat'} title="Saat" onClose={close}>
        <View style={styles.saatler}>
          {SAATLER.map((h) => (
            <Cip
              key={h}
              etiket={`${h}:00`}
              secili={!ozelZaman && saat === h}
              onPress={() => {
                setOzelZaman(null);
                setSaat(h);
                close();
              }}
            />
          ))}
        </View>
        <View style={{ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 }}>
          <Dugme tur="ikinci" yukseklik={48} etiket="Takvimden gün ve saat seç" ikon={<Icon name="calendar-days" size={18} color={Brand.text} />} onPress={() => setSheet('when')} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'ekstra'} title="İsteğe bağlı" tall onClose={close} footer={<SheetButton label="Tamam" onPress={close} />}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b10, paddingBottom: Bosluk.b12 }} keyboardShouldPersistTaps="handled">
          <TextRow
            testID="etkinlik-baslik"
            icon="type"
            label="Başlık"
            value={title}
            onChangeText={setTitle}
            placeholder={r ? `Örn. ${r.label}` : 'Örn. Cumartesi halı saha'}
            maxLength={MAX_TITLE}
          />
          <TextRow icon="align-left" label="Detay" value={details} onChangeText={setDetails} placeholder="Ne yapacağız, ne getirelim?" multiline maxLength={500} />
          <TextRow icon="notebook-pen" label="Notlar" value={notes} onChangeText={setNotes} placeholder="Kendine ya da davetlilere not" multiline maxLength={500} />
          {cards.length || lockedCards.length ? (
            <View style={styles.menu}>
              {cards.length ? (
                <MenuSatir ikon="ticket" etiket="Davet kartı" deger={card?.name ?? `${cards.length} özel kart`} onPress={() => setSheet('card')} />
              ) : (
                <MenuSatir ikon="ticket" etiket="Davet kartı" deger="Premium" kilitli onPress={() => setLock({ kind: 'card', reason: reason ?? '' })} />
              )}
            </View>
          ) : null}
          <EtkinlikParolaSecimi
            acik={parolaAcik}
            onToggle={() => {
              setParolaAcik((a) => !a);
              if (error === 'parola') setError(null);
            }}
            parola={parola}
            onParola={(v) => {
              setParola(v);
              if (error === 'parola') setError(null);
            }}
            hata={error === 'parola' ? EVENT_ERROR_MESSAGES.parola : undefined}
          />
        </ScrollView>
      </Sheet>

      <ReasonPicker
        visible={sheet === 'reason'}
        value={reason}
        isPremium={premium.isPremium}
        onSelect={setReason}
        onLocked={(key) => setLock({ kind: 'reason', reason: key })}
        onClose={close}
      />
      <CardPicker visible={sheet === 'card'} reason={reason} value={cardId} sample={cardSample} onSelect={setCardId} onClose={close} />
      <PremiumLockSheet topic={lock} onClose={() => setLock(null)} />
      <FriendPicker visible={sheet === 'people'} friends={followingPeople} value={inviteeIds} onDone={setInviteeIds} onClose={close} />
      <DateTimePicker visible={sheet === 'when'} value={startsAt} onDone={setOzelZaman} onClose={close} />
      <LocationSheet visible={sheet === 'where'} value={location} onDone={setLocation} onClose={close} />
    </Screen>
  );
}

function Cip({ etiket, secili, ikon, onPress, a11y, testID }: { etiket?: string; secili: boolean; ikon?: IconName; onPress: () => void; a11y?: string; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? etiket}
      accessibilityState={{ selected: secili }}
      style={({ pressed }) => [styles.cip, !etiket && styles.cipIkon, secili && styles.cipSecili, pressed && { opacity: 0.8 }]}>
      {ikon ? <Icon name={ikon} size={20} color={secili ? Brand.yellow : Brand.text} /> : null}
      {etiket ? (
        <Text style={[styles.cipYazi, secili && { color: Brand.text }]} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
          {etiket}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Yarım genişlikte dokunulur alan (Saat, Konum). */
function Alan({ ikon, deger, bos, a11y, onPress, style, testID }: { ikon: IconName; deger: string; bos?: boolean; a11y: string; onPress: () => void; style?: object; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [styles.alan, style, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Icon name={ikon} size={20} color={Brand.textMuted} />
      <Text style={[styles.alanYazi, bos && { color: Brand.textMuted }]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
        {deger}
      </Text>
    </Pressable>
  );
}

function MenuSatir({ ikon, etiket, deger, kilitli, onPress }: { ikon: IconName; etiket: string; deger: string; kilitli?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${etiket}: ${deger}`} style={({ pressed }) => [styles.menuSatir, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <View style={styles.menuIkon}>
        <Icon name={ikon} size={17} />
      </View>
      <Text style={styles.menuEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {etiket}
      </Text>
      {kilitli ? <Icon name="lock" size={14} color={Brand.textMuted} /> : null}
      <Text style={styles.menuDeger} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {deger}
      </Text>
      <Icon name="chevron-right" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b8 },
  baslik: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  halkaYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  hak: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, minHeight: 32, paddingHorizontal: Bosluk.b10, borderRadius: Kose.tam, backgroundColor: Brand.premiumSurface, flexShrink: 1 },
  hakDolu: { backgroundColor: Brand.yellow },
  hakYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  kart: { marginTop: Bosluk.b14 },
  kartHata: { borderColor: Brand.danger },
  sebepler: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sebep: { width: 56, height: 56, borderRadius: Kose.k24, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  sebepSecili: { borderColor: Brand.yellow },
  kilit: { position: 'absolute', right: 0, bottom: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  tumu: { borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.black, borderRadius: Kose.k20 },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  cipler: { flexDirection: 'row', gap: Bosluk.b8 },
  cip: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b6, minHeight: 48, paddingHorizontal: Bosluk.b10, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black },
  cipIkon: { flexGrow: 0, width: 48, paddingHorizontal: 0 },
  cipSecili: { borderColor: Brand.yellow, backgroundColor: Brand.surfaceRaised },
  cipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted },
  alan: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 48, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black },
  alanYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  kisiKart: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  kisiSol: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 48 },
  kisiBos: { width: 40, height: 40, borderRadius: Kose.k20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  kisiSayi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  kisiAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  link: { fontFamily: BrandFonts.bodySemiBold, color: Brand.yellow },
  ekstra: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 56, marginTop: Bosluk.b14, paddingVertical: Bosluk.b6, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Brand.line },
  ekstraYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  ekstraSag: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  saatler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8, paddingHorizontal: Bosluk.b20 },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger },
  menu: { borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  menuSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56, paddingHorizontal: Bosluk.b14 },
  menuIkon: { width: 32, height: 32, borderRadius: Kose.k8, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  menuEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  menuDeger: { flex: 1, textAlign: 'right', fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textFaint },
});
