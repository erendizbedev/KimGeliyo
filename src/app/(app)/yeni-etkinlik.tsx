import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { CardPicker } from '@/components/kimgeliyo/card-picker';
import { DateTimePicker } from '@/components/kimgeliyo/date-time-picker';
import { FriendPicker } from '@/components/kimgeliyo/friend-picker';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { FORM_YAZI_SINIRI, TextRow } from '@/components/kimgeliyo/form-row';
import { LocationSheet } from '@/components/kimgeliyo/location-sheet';
import { PremiumLockSheet, type LockTopic } from '@/components/kimgeliyo/premium-lock';
import { EtkinlikParolaSecimi } from '@/components/kimgeliyo/parola';
import { KapakSecici } from '@/components/kimgeliyo/etkinlik-kapak';
import { ReasonPicker } from '@/components/kimgeliyo/reason-picker';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import {
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  Hap,
  IkonKutu,
  Kart,
  Satir,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { pickCover, prepareCover } from '@/lib/avatar';
import { formatEventDate, formatTrDay } from '@/lib/date-utils';
import { isPerkEnabled, isReasonLocked } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { EVENT_ERROR_MESSAGES, MAX_TITLE, validateEvent, type EventFieldError, type EventLocation } from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { goBackOrHome } from '@/lib/navigation';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** bulusma_olustu (0,21 s) bitince davet_gitti başlasın. */
const DAVET_SES_GECIKME_MS = 300;

/** Tasarım 48 tür ızgarası (sekiz tür); geri kalanı "Tümü" ile açılır. */
const TURLER = ['kahvalti', 'dogum-gunu', 'hali-saha', 'sinema', 'konser', 'aksam-yemegi', 'kahve', 'parti'];
/** Izgarada kısa etiket (tasarımdaki gibi). */
const TUR_ETIKET: Record<string, string> = {
  kahvalti: 'Kahvaltı',
  'dogum-gunu': 'Doğum Günü',
  'hali-saha': 'Halı Saha',
  sinema: 'Sinema',
  konser: 'Konser',
  'aksam-yemegi': 'Yemek',
  kahve: 'Kahve',
  parti: 'Parti',
};
/** Saat penceresindeki hazır saatler; başka saat takvimden seçilir. */
const SAATLER = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const KISA_GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const UZUN_AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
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

type SheetName = 'reason' | 'people' | 'when' | 'where' | 'card' | 'gun' | 'saat' | 'ekstra' | null;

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
  // Arkadaşlar'daki "Davet et" bu formu ?davetli=<id> ile açar: kişi baştan seçili gelir.
  const { davetli } = useLocalSearchParams<{ davetli?: string }>();
  const [inviteeIds, setInviteeIds] = useState<string[]>(() => (typeof davetli === 'string' && davetli ? [davetli] : []));
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [parolaAcik, setParolaAcik] = useState(false);
  const [parola, setParola] = useState('');
  const [kapak, setKapak] = useState<string | null>(null);
  const [kapakHazir, setKapakHazir] = useState(false);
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

  async function kapakSec() {
    if (kapakHazir) return;
    try {
      const asset = await pickCover();
      if (!asset) return;
      setKapakHazir(true);
      setKapak(await prepareCover(asset));
      setSaveError('');
    } catch (e) {
      setSaveError(errorToMessage(e, 'Görsel eklenemedi. Başka bir görsel dene.'));
    } finally {
      setKapakHazir(false);
    }
  }

  async function onSave() {
    if (saving) return;
    if (limitReached) {
      setLock({ kind: 'limit' });
      return;
    }
    const input = { reason: reason ?? '', title, startsAt: startsAt ?? '', inviteeIds, location, details, notes, inviteCardId: cardId, parola: parolaAcik ? parola : null, coverImage: kapak };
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
    return `${KISA_GUN[d.getDay()]}, ${d.getDate()} ${UZUN_AY[d.getMonth()]}`;
  };
  const saatYazi = ozelZaman ? formatEventDate(ozelZaman).split(' · ')[1] : saat !== null ? `${String(saat).padStart(2, '0')}:00` : null;
  const tarihYazi = ozelZaman ? kisaGun(Date.parse(ozelZaman)) : gun !== null ? kisaGun(gun) : null;
  const ekstraDolu = [details.trim() || notes.trim() ? 'not' : '', card ? 'davet kartı' : '', parolaAcik ? 'parola' : ''].filter(Boolean);
  const zamanHata = error === 'startsAt' || error === 'past';
  // Adım çubuğu: tür, zaman, davetliler (zorunlu üç adım).
  const adimAdi = !reason ? 'Tür ve bilgiler' : !startsAt ? 'Tarih ve yer' : !inviteeIds.length ? 'Davetliler' : 'Hazır';
  const turler = reason && !TURLER.includes(reason) ? [...TURLER.slice(0, -1), reason] : TURLER;

  const hakCipi = quota.isPremium ? (
    // metin Doktor onayı bekliyor
    <View accessibilityLabel="Premium, her türden ayda 5 etkinlik">
      <Hap etiket="Premium · türde ayda 5" ton="lavanta" ikon="crown" />
    </View>
  ) : quota.limit !== null ? (
    <Pressable
      testID="aylik-hak"
      onPress={() => setLock({ kind: 'limit' })}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        limitReached
          ? `Bu ayki buluşma hakkın doldu. Yeni hakkın ${quota.resetsAt ? `${formatTrDay(quota.resetsAt)} tarihinde` : "ayın 1'inde"} gelir.`
          : `Bu ay ${quota.remaining} buluşma hakkın kaldı. Ücretsiz planda ayda ${quota.limit} buluşma.`
      }>
      <Hap etiket={limitReached ? 'Hak doldu' : `${quota.remaining} hak kaldı`} ton={limitReached ? 'pembe' : 'lavanta'} ikon={limitReached ? 'lock' : 'calendar-days'} />
    </Pressable>
  ) : null;

  const sagOk = <Icon name="chevron-right" size={20} color={Brand.lavanta} strokeWidth={2.4} />;

  return (
    <Screen header={<AppHeader right={<YuvarlakIkonDugme ikon="x" etiket="Kapat" testID="olustur-kapat" onPress={() => goBackOrHome(router)} />} />}>
      {/* Tasarım 48: başlık, üç adımlı çubuk, tür ızgarası, bilgi satırları, "Davet gönder". */}
      <Text style={styles.baslik} maxFontSizeMultiplier={1.15} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        Etkinlik Oluştur
      </Text>
      <View style={styles.adimlar} accessible accessibilityLabel={`Zorunlu adımlar: 3 adımdan ${doneCount} tanesi tamam`}>
        {[0, 1, 2].map((i) => (
          <AdimCubugu key={i} dolu={i < doneCount} />
        ))}
      </View>
      <Text style={styles.adimYazi} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
        Adım {Math.min(doneCount + 1, 3)} / 3 · {adimAdi}
      </Text>
      {hakCipi ? <View style={styles.hakSatir}>{hakCipi}</View> : null}
      <View style={styles.kapakAlan}>
        <KapakSecici uri={kapak} yukleniyor={kapakHazir} onSec={kapakSec} onKaldir={() => setKapak(null)} />
      </View>

      <BolumBasligi baslik="Etkinlik türü" tumu={reason && !TURLER.includes(reason) ? 'Değiştir' : 'Tümü'} onTumu={() => setSheet('reason')} testID="sebep-tumu" />
      <View style={[styles.turler, error === 'reason' && styles.hataCerceve]}>
        {turler.map((key) => {
          const rr = findReason(key);
          if (!rr) return null;
          const secili = reason === key;
          const kilitli = isReasonLocked(key, premium.isPremium);
          const etiket = TUR_ETIKET[key] ?? rr.label;
          const ic = (
            <View style={styles.turIc}>
              <View style={kilitli ? { opacity: 0.55 } : undefined}>
                <EtkinlikIkonu reason={key} boyut={40} />
              </View>
              <Text style={styles.turYazi} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {etiket}
              </Text>
              {secili ? (
                <View style={styles.tik}>
                  <View>
                    <Icon name="check" size={14} strokeWidth={3.2} color={Brand.koyuYazi} />
                  </View>
                </View>
              ) : kilitli ? (
                <Icon name="lock" size={16} color={Brand.textMuted} />
              ) : null}
            </View>
          );
          const ortak = {
            testID: `hizli-sebep-${key}`,
            etiket: kilitli ? `${rr.label}, Premium'a özel` : secili ? `${rr.label}, seçili` : rr.label,
            onPress: () => (kilitli ? setLock({ kind: 'reason', reason: key }) : setReason(key)),
            dolgu: Bosluk.b8,
          };
          return (
            <View key={key} style={styles.turHucre}>
              {/* Seçili tür sade lavanta kenar (gradyan yalnız "Davet gönder" ana eyleminde). */}
              <Kart {...ortak} style={[styles.turKart, secili && styles.turSecili]}>
                {ic}
              </Kart>
            </View>
          );
        })}
      </View>

      <View style={styles.satirlar}>
        <Kart dolgu={Bosluk.b12} style={error === 'title' && styles.hataCerceve}>
          <Satir sol={<AaKutu />}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Etkinlik adı
            </Text>
            <TextInput
              testID="etkinlik-baslik"
              value={title}
              onChangeText={setTitle}
              placeholder={r ? `Örn. ${r.label}` : 'Örn. Cumartesi Kahvaltısı'}
              placeholderTextColor={Brand.textFaint}
              maxLength={MAX_TITLE}
              accessibilityLabel="Etkinlik adı"
              selectionColor={Brand.nane}
              cursorColor={Brand.nane}
              maxFontSizeMultiplier={FORM_YAZI_SINIRI}
              style={styles.input}
            />
          </Satir>
        </Kart>

        <View style={styles.ikili}>
          <Kart dolgu={Bosluk.b12} style={[styles.yarim, zamanHata && styles.hataCerceve]} onPress={() => setSheet('gun')} testID="tarih-sec" etiket={`Tarih: ${tarihYazi ?? 'seç'}`}>
            <Satir sol={<IkonKutu ikon="calendar-days" ton="seftali" boyut={40} />} sag={sagOk}>
              <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                Tarih
              </Text>
              <Text style={[styles.alanDegerKucuk, !tarihYazi && styles.bos]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {tarihYazi ?? 'Seç'}
              </Text>
            </Satir>
          </Kart>
          <Kart dolgu={Bosluk.b12} style={[styles.yarim, zamanHata && styles.hataCerceve]} onPress={() => setSheet('saat')} testID="saat-sec" etiket={`Saat: ${saatYazi ?? 'seç'}`}>
            <Satir sol={<IkonKutu ikon="clock" ton="nane" boyut={40} />} sag={sagOk}>
              <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                Saat
              </Text>
              <Text style={[styles.alanDeger, !saatYazi && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {saatYazi ?? 'Seç'}
              </Text>
            </Satir>
          </Kart>
        </View>

        <Kart
          dolgu={Bosluk.b12}
          onPress={() => setSheet('where')}
          testID="konum-sec"
          etiket={`Yer: ${location ? [location.name, location.address].filter(Boolean).join(' · ') : 'Ekle'}`}>
          <Satir sol={<IkonKutu ikon="map-pin" ton="pembe" boyut={40} />} sag={sagOk}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Yer
            </Text>
            <Text style={[styles.alanDeger, !location && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              {location ? [location.name, location.address].filter(Boolean).join(', ') : 'Ekle'}
            </Text>
          </Satir>
        </Kart>

        <Kart
          dolgu={Bosluk.b12}
          onPress={() => setSheet('people')}
          testID="davetli-sec"
          style={error === 'invitees' && styles.hataCerceve}
          etiket={picked.length ? `${picked.length} kişi davetli. Değiştir` : 'Kimler gelsin? Kişi seç'}>
          <Satir
            sol={<IkonKutu ikon="users" ton="mavi" boyut={40} />}
            sag={
              <Pressable testID="kisi-bul-ac" onPress={() => router.push('/kisi-bul')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Kişi bul" style={styles.kisiBul}>
                <Hap etiket="Kişi bul" ton="lavanta" ikon="plus" />
              </Pressable>
            }>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              Davetliler
            </Text>
            {listStatus === 'error' ? (
              <Text style={styles.alanAlt} numberOfLines={1}>
                Yüklenemedi.{' '}
                <Text style={styles.link} onPress={() => void refreshFollow()} accessibilityRole="button" accessibilityLabel={`${listError} Takip ettiklerin yüklenemedi. Tekrar dene`}>
                  Tekrar dene
                </Text>
              </Text>
            ) : listStatus === 'ready' && !followingPeople.length ? (
              <Text style={styles.alanAlt} numberOfLines={2} testID="davet-bos">
                Önce kişi bul, takip et
              </Text>
            ) : (
              <Text style={[styles.alanDeger, !picked.length && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
                {picked.length ? `${picked.length} kişi` : 'Kişi seç'}
              </Text>
            )}
          </Satir>
        </Kart>

        <Kart
          dolgu={Bosluk.b12}
          onPress={() => setSheet('ekstra')}
          testID="istege-bagli"
          style={error === 'parola' && styles.hataCerceve}
          etiket={`Detay, not, davet kartı. İsteğe bağlı${ekstraDolu.length ? `: ${ekstraDolu.join(', ')} eklendi` : ''}`}>
          <Satir sol={<IkonKutu ikon="notebook-pen" ton="lavanta" boyut={40} />} sag={sagOk}>
            <Text style={styles.alanEtiket} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              İsteğe bağlı
            </Text>
            <Text style={[styles.alanDeger, !ekstraDolu.length && styles.bos]} numberOfLines={1} maxFontSizeMultiplier={FORM_YAZI_SINIRI}>
              {ekstraDolu.length ? `${ekstraDolu.join(', ')} eklendi` : 'Detay, not, davet kartı'}
            </Text>
          </Satir>
        </Kart>
      </View>

      {(error && error !== 'parola') || saveError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" numberOfLines={2}>
          {saveError || EVENT_ERROR_MESSAGES[error!]}
        </Text>
      ) : error === 'parola' ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" numberOfLines={2}>
          {EVENT_ERROR_MESSAGES.parola}
        </Text>
      ) : null}
      <GradyanDugme
        testID="etkinlik-gonder"
        etiket={limitReached ? "Bu ayın hakkı doldu · Premium'a bak" : saving ? 'Kaydediliyor…' : 'Davet gönder'}
        onPress={onSave}
        yukleniyor={saving}
        ikon={limitReached ? undefined : 'send'}
        style={styles.gonder}
      />
      <SiteYazisi />

      <Sheet visible={sheet === 'gun'} title="Hangi gün?" onClose={close}>
        <View style={styles.saatler}>
          {gunler.map((g, i) => (
            <Cip
              key={g.etiket}
              etiket={i === 2 ? kisaGun(g.gun) : g.etiket}
              a11y={g.etiket}
              secili={!ozelZaman && gun === g.gun}
              onPress={() => {
                setOzelZaman(null);
                setGun(g.gun);
                setSheet(saat === null ? 'saat' : null);
              }}
            />
          ))}
        </View>
        <View style={{ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 }}>
          <CizgiDugme yukseklik={48} etiket="Takvimden seç" ikon="calendar-days" ikonRengi={Brand.lavanta} testID="takvimden-sec" onPress={() => setSheet('when')} />
        </View>
      </Sheet>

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
          <CizgiDugme yukseklik={48} etiket="Takvimden gün ve saat seç" ikon="calendar-days" ikonRengi={Brand.lavanta} onPress={() => setSheet('when')} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'ekstra'} title="İsteğe bağlı" tall onClose={close} footer={<SheetButton label="Tamam" onPress={close} />}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b10, paddingBottom: Bosluk.b12 }} keyboardShouldPersistTaps="handled">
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
      <FriendPicker
        visible={sheet === 'people'}
        friends={followingPeople}
        value={inviteeIds}
        onDone={setInviteeIds}
        onClose={close}
        baslik={title.trim() || r?.label}
        reason={reason}
      />
      <DateTimePicker visible={sheet === 'when'} value={startsAt} onDone={setOzelZaman} onClose={close} />
      <LocationSheet visible={sheet === 'where'} value={location} onDone={setLocation} onClose={close} />
    </Screen>
  );
}

/** Adım çubuğu parçası: tamamlanan adım düz lavanta, kalan koyu gri. */
function AdimCubugu({ dolu }: { dolu: boolean }) {
  return <View style={[styles.adim, dolu && styles.adimDolu]} />;
}

/** "Aa" ikon kutusu (Etkinlik adı satırı). */
function AaKutu() {
  return (
    <View style={styles.aa}>
      <Text style={styles.aaYazi} allowFontScaling={false}>
        Aa
      </Text>
    </View>
  );
}

function Cip({ etiket, secili, onPress, a11y, testID }: { etiket: string; secili: boolean; onPress: () => void; a11y?: string; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? etiket}
      accessibilityState={{ selected: secili }}
      style={({ pressed }) => [styles.cip, secili && styles.cipSecili, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.cipYazi, secili && { color: Brand.lavanta }]} maxFontSizeMultiplier={FORM_YAZI_SINIRI} numberOfLines={1}>
        {etiket}
      </Text>
    </Pressable>
  );
}

function MenuSatir({ ikon, etiket, deger, kilitli, onPress }: { ikon: IconName; etiket: string; deger: string; kilitli?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${etiket}: ${deger}`} style={({ pressed }) => [styles.menuSatir, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <IkonKutu ikon={ikon} ton="seftali" boyut={36} />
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
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 44, letterSpacing: -0.6, color: Brand.text, marginTop: Bosluk.b4 },
  adimlar: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b12 },
  adim: { flex: 1, height: 6, borderRadius: 3, backgroundColor: Brand.line, overflow: 'hidden' },
  hakSatir: { flexDirection: 'row', marginTop: Bosluk.b8 },
  kapakAlan: { marginTop: Bosluk.b12, marginBottom: Bosluk.b4 },
  adimYazi: { marginTop: Bosluk.b10, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart + 1, color: Brand.textMuted },
  turler: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Bosluk.b4, rowGap: Bosluk.b8, borderRadius: Kose.k24 },
  turHucre: { width: '50%', paddingHorizontal: Bosluk.b4 },
  turKart: { minHeight: 53 },
  turSecili: { borderColor: Brand.lavanta, borderWidth: 2 },
  adimDolu: { backgroundColor: Brand.lavanta },
  turIc: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  turYazi: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, color: Brand.text },
  tik: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.nane, alignItems: 'center', justifyContent: 'center' },
  hataCerceve: { borderColor: Brand.pembe, borderWidth: 1.5 },
  satirlar: { gap: Bosluk.b10, marginTop: Bosluk.b16 },
  ikili: { flexDirection: 'row', gap: Bosluk.b10 },
  yarim: { flex: 1, minWidth: 0 },
  aa: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.lavantaZemin, alignItems: 'center', justifyContent: 'center' },
  aaYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, color: Brand.lavanta },
  alanEtiket: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, color: Brand.textMuted },
  alanDeger: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  alanDegerKucuk: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  alanAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  bos: { color: Brand.textFaint, fontFamily: BrandFonts.bodyMedium },
  input: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text, paddingVertical: 0, minHeight: 28 },
  kisiBul: { minHeight: 53, justifyContent: 'center' },
  link: { fontFamily: BrandFonts.bodySemiBold, color: Brand.lavanta },
  gonder: { marginTop: Bosluk.b18 },
  saatler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8, paddingHorizontal: Bosluk.b20 },
  cip: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: 53, paddingHorizontal: Bosluk.b12, borderRadius: Kose.tam, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black },
  cipSecili: { borderColor: Brand.lavanta, backgroundColor: Brand.lavantaZemin },
  cipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.pembe, marginTop: Bosluk.b12 },
  menu: { borderRadius: Kose.k16, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  menuSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56, paddingHorizontal: Bosluk.b14 },
  menuEtiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  menuDeger: { flex: 1, textAlign: 'right', fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textFaint },
});
