import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BolumSatiri } from '@/components/ana-sayfa/ortak';
import { AppHeader, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { CardPicker } from '@/components/kimgeliyo/card-picker';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { Icon, iconForReason } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { FORM_YAZI_SINIRI, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { PremiumLockSheet, type LockTopic } from '@/components/kimgeliyo/premium-lock';
import { EtkinlikParolaSecimi } from '@/components/kimgeliyo/parola';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { formatEventDate, formatShortDate, formatTrDay } from '@/lib/date-utils';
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

/** Izgarada hazır duran sebepler (Tasarım 19); geri kalanı "Tümü" ile açılır. */
const HIZLI_SEBEPLER = ['hali-saha', 'kahve', 'dogum-gunu', 'mangal', 'parti', 'piknik', 'gaming', 'diger'];
const SAATLER = [19, 20, 21];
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

type SheetName = 'reason' | 'people' | 'when' | 'where' | 'card' | null;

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
  const [detayAcik, setDetayAcik] = useState(false);
  const [simdi] = useState(() => Date.now());

  const r = findReason(reason);
  const gunler = hizliGunler(simdi);
  // Hızlı çiplerden (gün + saat) ya da takvimden (ozelZaman) gelen zaman.
  const startsAt = ozelZaman ?? (gun !== null && saat !== null ? zamanBirlestir(gun, saat) : null);
  // Seçili sebep hızlı listede yoksa ilk kutuya gelir (her zaman görünür kalsın).
  const hizliSebepler = reason && !HIZLI_SEBEPLER.includes(reason) ? [reason, ...HIZLI_SEBEPLER.slice(0, -1)] : HIZLI_SEBEPLER;
  const close = () => setSheet(null);
  const picked = inviteeIds.map((id) => followingPeople.find((p) => p.id === id)).filter((p) => !!p);
  // Seçilenler önde, sonra diğer takip ettiklerin.
  const siraliKisiler = [...picked, ...followingPeople.filter((p) => !inviteeIds.includes(p.id))];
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
  // Odak kartındaki özet (Tasarım 308): "Paz 20 Ara · 20:00" -> gün ve saat kutuları.
  const [ozetGun, ozetSaat] = startsAt ? formatShortDate(startsAt).split(' · ') : ['—', '—'];

  /** Sebep değişince o sebebe ait olmayan kart seçimi düşer. */
  function setReason(key: string) {
    setReasonState(key);
    if (cardId && findCard(cardId)?.reasonKey !== key) setCardId(null);
    // Premium'da sebebin özel kartı hazır gelir; istenirse değiştirilir ya da kaldırılır.
    if (premium.isPremium && isPerkEnabled('inviteCards') && findCard(cardId)?.reasonKey !== key) setCardId(cardsForReason(key)[0]?.id ?? null);
  }

  function kisiSec(id: string) {
    setInviteeIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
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

  return (
    <Screen
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b10 }}>
          <View style={styles.progress} accessibilityLabel={`Zorunlu adımlar: 3 adımdan ${doneCount} tanesi tamam`}>
            <View style={styles.bars}>
              {steps.map((ok, i) => (
                <View key={i} style={[styles.bar, ok && styles.barOn]} />
              ))}
            </View>
            <Text style={styles.progressText} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
              {doneCount === 3 ? 'Hazır, gönderebilirsin' : `${doneCount}/3 · sebep, kişiler, tarih`}
            </Text>
          </View>
          <PrimaryButton
            label={limitReached ? "Bu ayın hakkı doldu · Premium'a bak" : saving ? 'Kaydediliyor…' : 'Kimler geliyor, gönder'}
            onPress={onSave}
            disabled={saving}
          />
        </View>
      }>
      {/* Tasarım 314: kompakt sarı odak kartı (tek satır başlık + küçük kutular); başlık girişi hemen altında. */}
      <View testID="yeni-odak-karti" style={styles.odak}>
        <Text style={styles.odakEtiket} maxFontSizeMultiplier={1.15} numberOfLines={1}>
          {r ? `YENİ BULUŞMA · ${r.label.toLocaleUpperCase('tr')}` : 'YENİ BULUŞMA'}
        </Text>
        <Text style={styles.odakBaslik} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          {title.trim() || r?.label || 'Kim geliyor?'}
        </Text>
        <View style={styles.odakKutular}>
          {([
            [inviteeIds.length, 'kişi'],
            [ozetGun, 'gün'],
            [ozetSaat, 'saat'],
          ] as const).map(([deger, ad]) => (
            <View key={ad} style={styles.odakKutu}>
              <Text style={styles.odakDeger} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {deger}
              </Text>
              <Text style={styles.odakAd} maxFontSizeMultiplier={1.1} numberOfLines={1}>
                {ad}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <TextRow
        testID="etkinlik-baslik"
        icon="type"
        label="Başlık (isteğe bağlı)"
        value={title}
        onChangeText={setTitle}
        placeholder={r ? `Örn. ${r.label}` : 'Örn. Cumartesi halı saha'}
        maxLength={MAX_TITLE}
      />

      {limitReached && !quota.isPremium && quota.limit !== null ? (
        <View testID="aylik-hak" style={[styles.quota, limitReached && styles.quotaFull]} accessibilityLiveRegion="polite">
          <Icon name={limitReached ? 'lock' : 'calendar-days'} size={20} color={limitReached ? Brand.black : Brand.yellow} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.quotaTitle, limitReached && { color: Brand.black }]}>
              {limitReached ? 'Bu ayki buluşma hakkın doldu' : `Bu ay ${quota.remaining} buluşma hakkın kaldı`}
            </Text>
            <Text style={[styles.quotaText, limitReached && { color: Brand.black }]}>
              Ücretsiz planda ayda {quota.limit} buluşma. Yeni hakkın {quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : 'ayın 1\'inde'} gelir. Katılmak hep ücretsiz.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Tasarım 19: üç numaralı adım (sebep ızgarası, kişi yuvarlakları, tarih/saat çipleri) + isteğe bağlı menü. */}
      <AdimBaslik
        n={1}
        tamam={!!reason}
        baslik="Ne için buluşuyoruz?"
        sag="Tümü"
        hata={error === 'reason'}
        onPress={() => setSheet('reason')}
      />
      <View style={styles.izgara}>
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
              style={({ pressed }) => [styles.kutu, secili && styles.kutuSecili, pressed && { opacity: 0.8 }]}>
              <Icon name={iconForReason(key)} size={24} color={kilitli ? Brand.textMuted : Brand.yellow} />
              <Text style={[styles.kutuYazi, secili && { color: Brand.text }]} numberOfLines={2} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {rr.label}
              </Text>
              {secili ? (
                <View style={styles.kutuIsaret}>
                  <Icon name="check" size={12} strokeWidth={3} color={Brand.yellow} />
                </View>
              ) : kilitli ? (
                <View style={styles.kutuIsaret}>
                  <Icon name="lock" size={12} color={Brand.textMuted} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <AdimBaslik
        n={2}
        tamam={inviteeIds.length > 0}
        baslik="Kimler gelsin?"
        sag={inviteeIds.length ? `${inviteeIds.length} seçili` : 'Tümü'}
        hata={error === 'invitees'}
        onPress={() => setSheet('people')}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kisiler} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.push('/kisi-bul')} accessibilityRole="button" accessibilityLabel="Kişi bul" style={styles.kisi}>
          <View style={[styles.kisiYuvarlak, styles.kisiEkle]}>
            <Icon name="plus" size={22} color={Brand.yellow} />
          </View>
          <Text style={styles.kisiAd} numberOfLines={1}>Kişi bul</Text>
        </Pressable>
        {siraliKisiler.map((f) => {
          const secili = inviteeIds.includes(f.id);
          return (
            <Pressable
              key={f.id}
              onPress={() => kisiSec(f.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: secili }}
              accessibilityLabel={f.full_name}
              style={styles.kisi}>
              <View style={[styles.kisiYuvarlak, secili && styles.kisiSecili]}>
                <UyeAvatar person={f} size={50} />
                {secili ? (
                  <View style={styles.kisiTik}>
                    <Icon name="check" size={11} strokeWidth={3} color={Brand.black} />
                  </View>
                ) : null}
              </View>
              <Text style={[styles.kisiAd, secili && { color: Brand.text }]} numberOfLines={1}>
                {f.full_name.split(' ')[0]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {listStatus === 'error' ? (
        <Text style={styles.hint}>
          {listError} Takip ettiklerin yüklenemedi.{' '}
          <Text style={styles.link} onPress={() => void refreshFollow()} accessibilityRole="button">
            Tekrar dene
          </Text>
        </Text>
      ) : listStatus === 'ready' && !followingPeople.length ? (
        <View style={styles.hintBox} testID="davet-bos">
          <Text style={styles.hint}>
            Henüz kimseyi takip etmiyorsun. Arkadaşlarını kullanıcı adıyla bul, takip isteği gönder; kabul edenleri davet edebilirsin.
          </Text>
          <Pressable onPress={() => router.push('/kisi-bul')} accessibilityRole="button" style={({ pressed }) => [styles.findBtn, pressed && { opacity: 0.75 }]}>
            <Icon name="search" size={16} color={Brand.black} />
            <Text style={styles.findText}>Kişi bul</Text>
          </Pressable>
        </View>
      ) : null}

      <AdimBaslik n={3} tamam={!!startsAt} baslik="Ne zaman?" hata={error === 'startsAt' || error === 'past'} />
      <View style={styles.cipler}>
        {gunler.map((g) => (
          <Cip key={g.etiket} etiket={g.etiket} secili={!ozelZaman && gun === g.gun} onPress={() => { setOzelZaman(null); setGun(g.gun); }} />
        ))}
        <Cip
          etiket={ozelZaman ? formatEventDate(ozelZaman) : 'Tarih seç'}
          ikon="calendar-days"
          secili={!!ozelZaman}
          onPress={() => setSheet('when')}
        />
      </View>
      <View style={[styles.cipler, { marginTop: Bosluk.b8 }]}>
        {SAATLER.map((h) => (
          <Cip key={h} etiket={`${h}:00`} secili={!ozelZaman && saat === h} onPress={() => { setOzelZaman(null); setSaat(h); }} />
        ))}
        <Cip etiket="Saat" ikon="clock" secili={false} onPress={() => setSheet('when')} />
      </View>

      <BolumSatiri baslik="İsteğe bağlı" tumu={false} style={styles.bolum} />
      <View style={styles.menu}>
        <MenuSatir
          ikon="map-pin"
          etiket="Konum"
          deger={location ? [location.name, location.address].filter(Boolean).join(' · ') : 'Ekle'}
          onPress={() => setSheet('where')}
        />
        <MenuSatir
          ikon="align-left"
          etiket="Detay ve notlar"
          deger={details.trim() || notes.trim() ? 'Eklendi' : 'Ekle'}
          acik={detayAcik}
          onPress={() => setDetayAcik((a) => !a)}>
        {detayAcik ? (
          <View style={[styles.menuIci, { gap: Bosluk.b10 }]}>
            <TextRow icon="align-left" label="Detay" value={details} onChangeText={setDetails} placeholder="Ne yapacağız, ne getirelim?" multiline maxLength={500} />
            <TextRow icon="notebook-pen" label="Notlar" value={notes} onChangeText={setNotes} placeholder="Kendine ya da davetlilere not" multiline maxLength={500} />
          </View>
        ) : null}
        </MenuSatir>
        {cards.length ? (
          <MenuSatir ikon="ticket" etiket="Davet kartı" deger={card?.name ?? `${cards.length} özel kart`} onPress={() => setSheet('card')} />
        ) : lockedCards.length ? (
          <MenuSatir ikon="ticket" etiket="Davet kartı" deger="Premium" kilitli onPress={() => setLock({ kind: 'card', reason: reason ?? '' })} />
        ) : null}
      </View>

      {!limitReached && !quota.isPremium && quota.limit !== null ? (
        <View testID="aylik-hak" style={[styles.quota, limitReached && styles.quotaFull]} accessibilityLiveRegion="polite">
          <Icon name={limitReached ? 'lock' : 'calendar-days'} size={20} color={limitReached ? Brand.black : Brand.yellow} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.quotaTitle, limitReached && { color: Brand.black }]}>
              {limitReached ? 'Bu ayki buluşma hakkın doldu' : `Bu ay ${quota.remaining} buluşma hakkın kaldı`}
            </Text>
            <Text style={[styles.quotaText, limitReached && { color: Brand.black }]}>
              Ücretsiz planda ayda {quota.limit} buluşma. Yeni hakkın {quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : 'ayın 1\'inde'} gelir. Katılmak hep ücretsiz.
            </Text>
          </View>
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

      {(error && error !== 'parola') || saveError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {saveError || EVENT_ERROR_MESSAGES[error!]}
        </Text>
      ) : null}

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

function AdimBaslik({ n, baslik, sag, tamam, hata, onPress }: { n: number; baslik: string; sag?: string; tamam: boolean; hata?: boolean; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : 'header'} style={styles.adim}>
      <View style={[styles.adimNo, !tamam && styles.adimNoBos, hata && { borderColor: Brand.danger }]}>
        <Text style={[styles.adimNoYazi, !tamam && { color: Brand.textMuted }]}>{n}</Text>
      </View>
      <Text style={[styles.adimBaslik, hata && { color: Brand.danger }]} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {baslik}
      </Text>
      {sag ? (
        <Text style={styles.adimSag} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
          {sag} ›
        </Text>
      ) : null}
    </Pressable>
  );
}

function Cip({ etiket, secili, ikon, onPress }: { etiket: string; secili: boolean; ikon?: IconName; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: secili }} style={({ pressed }) => [styles.cip, secili && styles.cipSecili, pressed && { opacity: 0.8 }]}>
      {ikon ? <Icon name={ikon} size={15} color={secili ? Brand.black : Brand.yellow} /> : null}
      <Text style={[styles.cipYazi, secili && { color: Brand.black }]} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {etiket}
      </Text>
    </Pressable>
  );
}

function MenuSatir({
  ikon,
  etiket,
  deger,
  acik,
  kilitli,
  onPress,
  children,
}: {
  ikon: IconName;
  etiket: string;
  deger: string;
  acik?: boolean;
  kilitli?: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  // Tasarım 308: her isteğe bağlı satır 300 dilinde ayrı kart; açılan alan kartın içinde.
  return (
    <View style={styles.menuKart}>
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
      <Icon name={acik ? 'chevron-down' : 'chevron-right'} size={20} color={Brand.textMuted} />
    </Pressable>
    {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // Tasarım 308 (Fambo, 18 Ara 2026): sarı odak kartı, Anton adım başlıkları, 300 satır kartları; 8 px düzen.
  // Tasarım 314: ilk ekranda adımlar görünsün diye kompakt odak kartı.
  odak: { marginTop: Bosluk.b8, marginBottom: Bosluk.b8, paddingHorizontal: Bosluk.b16, paddingVertical: Bosluk.b14, borderRadius: Kose.k24, backgroundColor: Brand.yellow },
  odakEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, letterSpacing: 1, color: Brand.black },
  odakBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.black, marginTop: Bosluk.b2 },
  odakKutular: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  odakKutu: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: Bosluk.b4, minHeight: 40, borderRadius: Kose.k12, borderWidth: 2, borderColor: Brand.black, paddingVertical: Bosluk.b6, paddingHorizontal: Bosluk.b4 },
  odakDeger: { flexShrink: 1, fontFamily: BrandFonts.display, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.black },
  odakAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Brand.black },
  progress: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  bars: { flexDirection: 'row', gap: Bosluk.b4 },
  bar: { width: 18, height: 4, borderRadius: Kose.k4, backgroundColor: Brand.line },
  barOn: { backgroundColor: Brand.yellow },
  progressText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  faces: { flexDirection: 'row', alignItems: 'center', marginTop: Bosluk.b8 },
  face: { borderRadius: Kose.k16, borderWidth: 2, borderColor: Brand.surface },
  more: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow, marginLeft: Bosluk.b6 },
  adim: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b16, marginBottom: Bosluk.b8, minHeight: 32 },
  adimNo: { width: 32, height: 32, borderRadius: Kose.k16, backgroundColor: Brand.yellow, borderWidth: 1.5, borderColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  adimNoBos: { backgroundColor: Brand.surfaceRaised, borderColor: Brand.line },
  adimNoYazi: { fontFamily: BrandFonts.display, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.black },
  adimBaslik: { flex: 1, fontFamily: BrandFonts.display, fontSize: Yazi.altBaslik, lineHeight: YaziSatir.altBaslik, letterSpacing: 0.3, color: Brand.text },
  adimSag: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  kutu: { width: '23%', flexGrow: 1, minHeight: 60, borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b4, paddingHorizontal: Bosluk.b4, paddingVertical: Bosluk.b6 },
  kutuSecili: { borderColor: Brand.yellow, backgroundColor: Brand.yellowSoft },
  kutuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Brand.textMuted, textAlign: 'center' },
  kutuIsaret: { position: 'absolute', top: 5, right: 6 },
  kisiler: { gap: Bosluk.b12, paddingVertical: Bosluk.b4, paddingHorizontal: Bosluk.b4 },
  kisi: { width: 58, alignItems: 'center', gap: Bosluk.b6 },
  kisiYuvarlak: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  kisiEkle: { borderColor: Brand.yellow, borderStyle: 'dashed', backgroundColor: Brand.surfaceRaised },
  kisiSecili: { borderColor: Brand.yellow },
  kisiTik: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: Brand.yellow, borderWidth: 2, borderColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
  kisiAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted, maxWidth: 58 },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  cip: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, minHeight: 44, paddingHorizontal: Bosluk.b14, borderRadius: Kose.tam, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface },
  cipSecili: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  cipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.text },
  bolum: { marginTop: Bosluk.b24, marginBottom: 0 },
  menu: { marginBottom: Bosluk.b8 },
  menuKart: { marginTop: Bosluk.b8, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  menuSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 64, padding: Bosluk.b12 },
  menuIkon: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  menuEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, color: Brand.text },
  menuDeger: { flex: 1, textAlign: 'right', fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textFaint },
  menuIci: { paddingHorizontal: Bosluk.b12, paddingBottom: Bosluk.b12 },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, color: Brand.danger, marginTop: Bosluk.b14 },
  hintBox: { gap: Bosluk.b8, padding: Bosluk.b12, borderRadius: Kose.k12, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted },
  link: { fontFamily: BrandFonts.bodySemiBold, color: Brand.yellow },
  findBtn: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.yellow },
  findText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.black },
  quota: {
    flexDirection: 'row',
    gap: Bosluk.b12,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
    borderRadius: Kose.k16,
    padding: Bosluk.b12,
    marginBottom: Bosluk.b8,
  },
  quotaFull: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  quotaTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.text },
  quotaText: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
});
