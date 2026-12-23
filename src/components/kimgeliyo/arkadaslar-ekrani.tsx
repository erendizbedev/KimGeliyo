import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ArtimliListe } from '@/components/kimgeliyo/artimli-liste';
import { ArkadasDavetBos, ArkadasDavetDugmesi } from '@/components/kimgeliyo/arkadas-davet';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { openPerson } from '@/components/kimgeliyo/person';
import { DugmeIkonu, KisiAvatar } from '@/components/profil/sevdigim-profil';
import { TehlikeDugme } from '@/components/sevdigim/dugme';
import {
  BolumBasligi,
  CizgiDugme,
  GradyanDugme,
  GradyanKenarKart,
  Hap,
  IkonKutu,
  Kart,
  OkIsareti,
  Satir,
  SayfaBasligi,
  SegmentHap,
  YuvarlakIkonDugme,
} from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { ETKIN_OLCEK, YAZI_CARPANI } from '@/lib/arayuz-olcegi';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { goBackOrHome } from '@/lib/navigation';
import { FOLLOW_BUTTON_LABELS, isSearchableQuery, normalizeSearchQuery, SEARCH_MIN_LENGTH, type PersonSummary } from '@/lib/people-service';

/** Kişi kimliği → ikinizin de katıldığı, başlamış etkinlik sayısı (etkinlikler bir kez gezilir). */
function ortakEtkinlikSayilari(events: readonly KimGeliyoEvent[], selfId: string | null, now: number): Map<string, number> {
  const sayi = new Map<string, number>();
  if (!selfId) return sayi;
  for (const e of events) {
    if (Date.parse(e.startsAt) > now) continue;
    const katilan = new Set([e.owner.id, ...e.invitees.filter((i) => i.rsvp === 'going').map((i) => i.id)]);
    if (katilan.has(selfId)) for (const id of katilan) sayi.set(id, (sayi.get(id) ?? 0) + 1);
  }
  return sayi;
}

/** Aramada yazmayı bitirmesi beklenen süre (ms). */
const SEARCH_DEBOUNCE_MS = 400;

type FriendsTab = 'takip' | 'istek';

type SearchState =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; query: string; ids: string[] };

/**
 * Arkadaşlar (Sevdiğim Tasarım 50): başlığın sağındaki aramayla kullanıcı adıyla arama, Arkadaşlar / İstekler hapı,
 * öne çıkan "Yeni arkadaşlık isteği" kartı (Kabul et / Reddet), "Arkadaşların (N)" kişi kartları ("Davet et").
 * Alt menüde dördüncü sekme. `takipciler` (/takipciler): yalnız takipçi listesi (küçük sade "Çıkar", onaylı);
 * istekler ve arkadaş listesi orada tekrar etmez, sekmeye bağlantı verir (Tasarım 332 sonrası karar: sekmede takipçi yok).
 * İçerik uzunsa kayar; son satır alt menünün ve + düğmesinin altında kalmaz (Screen → useListeAltBoslugu).
 * Satır düğmeleri küçük pastel hap, gradyansız (gradyan yalnız öne çıkan istek kartı ve ana eylemde).
 * Tek model: istek gönderirsin, kabul edince o kişi "Arkadaşların" listene girer ve onu etkinliğe davet edebilirsin.
 * Kişi yalnızca kullanıcı adıyla bulunur. Takip bir istektir; karşı taraf kabul edince başlar.
 * Uygulamada kişisel mesaj yoktur.
 * `back`: sekme dışından (ör. yeni etkinlik formu) açıldığında geri oku gösterir.
 */
export function FriendsScreen({ back = false, takipciler = false }: { back?: boolean; /** Profil > Arkadaş: takipçiler ve "Çıkar" görünür. */ takipciler?: boolean }) {
  const { selfId, events } = useKimGeliyo();
  const {
    person,
    serverPerson,
    rememberPeople,
    requests,
    followingPeople,
    followers,
    listStatus,
    listError,
    refresh,
    acceptRequest,
    rejectRequest,
    removeFollower,
  } = useFollow();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState>({ kind: 'idle' });
  const [actionError, setActionError] = useState('');
  // Gelen istekler her zaman üstteki kartta; altta Takip / Takipçi sekmelerinden biri görünür.
  const [tab, setTab] = useState<FriendsTab>('takip');
  const [aramaAcik, setAramaAcik] = useState(false);
  /** Aramada "Tekrar dene": aynı metin yeniden sorulur. */
  const [aramaDeneme, setAramaDeneme] = useState(0);
  /** İsteği az önce kabul edilen kişi: henüz sen eklemediysen "sen de ekle" kartı görünür. */
  const [kabulEdilen, setKabulEdilen] = useState<PersonSummary | null>(null);
  const aramaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const seq = useRef(0);
  const pressFollow = useFollowPress(setActionError);

  // Ekran her açıldığında listeler ve gelen istekler tazelenir.
  useFocusEffect(
    useCallback(() => {
      refresh();
      return () => setKabulEdilen(null);
    }, [refresh]),
  );

  // Yazmayı bırakınca (400 ms) yalnızca kullanıcı adıyla arar; 2 harften kısaysa sormaz.
  useEffect(() => {
    const id = ++seq.current;
    const q = normalizeSearchQuery(query);
    const timer = setTimeout(
      async () => {
        if (!q) return setSearch({ kind: 'idle' });
        if (!isSearchableQuery(q)) return setSearch({ kind: 'short' });
        setSearch({ kind: 'loading' });
        try {
          const users = await peopleService.search(q);
          if (id !== seq.current) return;
          rememberPeople(users);
          setSearch({ kind: 'done', query: q, ids: users.map((u) => u.id) });
        } catch (e) {
          if (id === seq.current) setSearch({ kind: 'error', message: errorToMessage(e, 'Arama yapılamadı. Tekrar dene.') });
        }
      },
      q ? SEARCH_DEBOUNCE_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [query, aramaDeneme, rememberPeople]);

  const [takipMesgul, setTakipMesgul] = useState('');
  async function takipBas(p: PersonSummary) {
    if (takipMesgul) return;
    setTakipMesgul(p.id);
    try {
      await pressFollow(p.id, p.full_name);
    } finally {
      setTakipMesgul('');
    }
  }
  /** Takip hapı: Takip et (lavanta) · İstek gönderildi (şeftali) · Takiptesin (nane). */
  const takipHapi = (p: PersonSummary, testID: string) => {
    if (p.id === selfId) return <Hap etiket="Sen" ton="mavi" />;
    const status = person(p.id)?.status ?? p.follow_status;
    const a11y =
      status === 'following' ? 'Takiptesin. Takibi bırakmak için dokun.' : status === 'requested' ? 'Takip isteği gönderildi. Geri almak için dokun.' : 'Takip et. Takip isteği gönderir.';
    return (
      <SatirHap
        etiket={FOLLOW_BUTTON_LABELS[status]}
        ton={status === 'following' ? 'nane' : status === 'requested' ? 'seftali' : 'lavanta'}
        testID={testID}
        a11y={`${p.full_name}: ${a11y}`}
        kapali={takipMesgul === p.id}
        onPress={() => void takipBas(p)}
      />
    );
  };

  async function answer(r: PersonSummary, accept: boolean) {
    setActionError('');
    try {
      if (accept) {
        await acceptRequest(r.id);
        setKabulEdilen((person(r.id)?.status ?? r.follow_status) === 'none' ? r : null);
      } else await rejectRequest(r.id);
      dokunus(accept ? 'tamam' : 'hafif');
    } catch (e) {
      dokunus('olmadi');
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  async function remove(f: PersonSummary) {
    // Geri alınamaz sosyal işlem: onay penceresi (Vazgeç / Çıkar) olmadan hiçbir şey yapılmaz.
    if (!(await confirmAction(`${f.full_name} takipçilerinden çıkarılsın mı?`, `${f.full_name} artık seni takip etmeyecek.`, 'Çıkar'))) return;
    setActionError('');
    try {
      await removeFollower(f.id);
      dokunus('uyari');
    } catch (e) {
      setActionError(errorToMessage(e, 'Takipçi çıkarılamadı. Tekrar dene.'));
    }
  }

  const listLoading = listStatus === 'loading' || listStatus === 'idle';
  // Hiç takip ve takipçi yoksa (liste yüklendiyse) sekmeler yerine davet ekranı (tasarım 33).
  const kimseYok = listStatus === 'ready' && !followingPeople.length && !followers.length && !requests.length;

  // Kişi başına ortak (ikinizin de olduğu, başlamış) etkinlik sayısı; liste en çok buluşulana göre sıralanır.
  const now = useNow(60_000);
  const bulusmalar = ortakEtkinlikSayilari(events, selfId, now);
  const bulusma = (id: string) => bulusmalar.get(id) ?? 0;
  const arkadaslar = [...followingPeople].sort((x, y) => bulusma(y.id) - bulusma(x.id));
  const araniyor = !!query;
  // Yazma beklemesinde (400 ms) de iskelet görünür; ekran boş kalmaz.
  const aramaBekliyor = araniyor && (search.kind === 'loading' || (search.kind === 'idle' && isSearchableQuery(normalizeSearchQuery(query))));
  const aramaGorunur = back || aramaAcik || araniyor;

  function aramayiAc() {
    setAramaAcik(true);
    setTimeout(() => aramaRef.current?.focus(), 0);
  }
  function aramayiKapat() {
    setQuery('');
    setAramaAcik(false);
  }

  const ara = (
    <YuvarlakIkonDugme
      testID="arkadas-ekle"
      onPress={aramaGorunur ? aramayiKapat : aramayiAc}
      etiket={aramaGorunur ? 'Aramayı kapat' : 'Kişi bul'}
      ikon={aramaGorunur ? 'x' : 'search'}
    />
  );

  const istekKarti = (r: PersonSummary, testID: string) => (
    <GradyanKenarKart key={r.id} testID={testID} dolgu={Bosluk.b12} style={styles.kartArasi}>
      <KisiSatiri person={r} alt={r.username ? `@${r.username}` : 'Arkadaş olmak istiyor'} />
      <View style={styles.yarimlar}>
        <GradyanDugme etiket="Kabul et" ikon={<DugmeIkonu ad="check" />} yukseklik={48} onPress={() => answer(r, true)} testID={`istek-kabul-${r.id}`} style={{ flex: 1 }} />
        <CizgiDugme etiket="Reddet" ikon="x" ikonRengi={Brand.pembe} yukseklik={48} onPress={() => answer(r, false)} testID={`istek-reddet-${r.id}`} style={{ flex: 1 }} />
      </View>
    </GradyanKenarKart>
  );

  return (
    // Sevdiğim Tasarım 50: büyük başlık + arama düğmesi, Arkadaşlar / İstekler hapı, öne çıkan istek kartı, kişi kartları.
    <Screen
      onRefresh={back ? undefined : refresh}
      header={<AppHeader back={back || takipciler} />}
      footer={
        back ? (
          // Formdan açılan Kişi bul; geri dönünce formun durumu korunur.
          <CizgiDugme etiket="Etkinliğe dön" testID="kisi-bul-don" ikon="chevron-left" yukseklik={52} onPress={() => goBackOrHome(router)} />
        ) : undefined
      }>
      {back ? (
        <SayfaBasligi baslik="Kişi bul" alt="İsteğini kabul edince davet listende çıkar." />
      ) : takipciler ? (
        <SayfaBasligi baslik="Takipçilerin" alt="Seni ekleyenler. Etkinliklerine seni davet edebilirler." />
      ) : (
        <SayfaBasligi baslik="Arkadaşlar" sag={ara} />
      )}

      {aramaGorunur ? (
        <>
          <View style={[styles.searchBox, query ? { borderColor: Brand.lavanta } : null]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon name="search" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} strokeWidth={2.2} />
            </View>
            <TextInput
              ref={aramaRef}
              testID="kisi-ara"
              value={query}
              onChangeText={setQuery}
              placeholder="Kullanıcı adıyla ara"
              placeholderTextColor={Brand.textMuted}
              accessibilityLabel="Kullanıcı adıyla ara"
              accessibilityHint="Kişiler yalnızca kullanıcı adıyla bulunur. Takip et dediğinde ona istek gider."
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
              returnKeyType="search"
              maxLength={24}
              autoFocus={!back && aramaAcik}
              style={styles.input}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Aramayı temizle" style={styles.clear}>
                <Icon name="x" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
          {araniyor ? null : (
            <Text style={styles.hint} maxFontSizeMultiplier={1.3}>
              Kişiler yalnızca kullanıcı adıyla bulunur.
            </Text>
          )}
        </>
      ) : null}

      {search.kind === 'short' ? <Text style={styles.hint}>En az {SEARCH_MIN_LENGTH} harf yaz.</Text> : null}
      {aramaBekliyor ? (
        <View style={styles.results}>
          <ListeIskelet adet={3} etiket="Aranıyor" testID="arama-iskelet" />
        </View>
      ) : null}
      {search.kind === 'error' ? (
        <View style={styles.results}>
          <LoadError message={search.message} onRetry={() => setAramaDeneme((n) => n + 1)} testID="arama-hata" />
        </View>
      ) : null}
      {search.kind === 'done' && !search.ids.length ? (
        <View style={styles.results}>
          <BosDurumKarti
            testID="arama-bos"
            ikon="search"
            baslik={`@${search.query} bulunamadı`}
            aciklama="Kullanıcı adını doğru yazdığına bak. Henüz üye değilse davet et, birlikte plan yapın."
            eylemler={<ArkadasDavetDugmesi />}
          />
        </View>
      ) : null}
      {search.kind === 'done' && search.ids.length ? (
        <View style={styles.results} testID="arama-sonuclari">
          {search.ids.slice(0, 10).map((id) => {
            const p = serverPerson(id);
            return p ? (
              <Kart key={id} dolgu={Bosluk.b8} style={styles.kisiKart} testID={`arama-${id}`}>
                <KisiSatiri person={p} alt={p.username ? `@${p.username}` : 'Gizli profil'} sag={takipHapi(p, `arama-takip-${id}`)} />
              </Kart>
            ) : null;
          })}
        </View>
      ) : null}

      <ErrorText>{actionError}</ErrorText>
      {araniyor ? null : back ? (
        <View style={styles.results}>
          <ArkadasDavetBos
            testID="kisi-bul-davet"
            ikon="user-plus"
            baslik="Aradığın kişi henüz üye değil mi?"
            aciklama="Davet bağlantını gönder. Üye olunca kullanıcı adıyla bulup istek gönderirsin."
            adimlar
          />
        </View>
      ) : listStatus === 'error' ? (
        <LoadError message={listError} onRetry={refresh} testID="arkadaslar-hata" />
      ) : takipciler ? (
        <>
          {requests.length ? (
            <Kart dolgu={Bosluk.b8} style={styles.kisiKart} testID="takipci-istek-git" etiket={`${requests.length} arkadaşlık isteği bekliyor. Aç`} onPress={() => router.navigate('/arkadaslar')}>
              <Satir sol={<IkonKutu ikon="user-plus" ton="pembe" boyut={40} />} sag={<OkIsareti />}>
                <Text style={styles.ad} maxFontSizeMultiplier={1.2}>
                  {requests.length} arkadaşlık isteği bekliyor
                </Text>
              </Satir>
            </Kart>
          ) : null}
          {followers.length ? (
            <>
              <View testID="takipci-listesi">
                <ArtimliListe ogeler={followers} ciz={(f) => (
                  <Kart dolgu={Bosluk.b8} style={styles.kisiKart}>
                    <KisiSatiri
                      person={serverPerson(f.id) ?? f}
                      alt={f.username ? `@${f.username}` : 'Gizli profil'}
                      sag={
                        <TehlikeDugme
                          etiket="Çıkar"
                          onPress={() => void remove(f)}
                          testID={`takipci-cikar-${f.id}`}
                          erisimEtiketi={`${f.full_name} takipçilerinden çıkar. Onay sorulur`}
                          style={styles.cikar}
                        />
                      }
                    />
                  </Kart>
                )} />
              </View>
              <View style={styles.altEylem}>
                <CizgiDugme etiket="Arkadaşlarını gör" ikon="users" ikonRengi={Brand.lavanta} yukseklik={52} testID="takipci-arkadaslar" onPress={() => router.navigate('/arkadaslar')} />
              </View>
            </>
          ) : listLoading ? (
            <ListeIskelet adet={5} etiket="Takipçilerin yükleniyor" testID="takipci-iskelet" />
          ) : (
            <ArkadasDavetBos
              testID="takipci-bos"
              ikon="users"
              baslik="Henüz takipçin yok"
              aciklama="Davet bağlantını gönder. Seni ekleyenler burada görünür."
            />
          )}
        </>
      ) : kimseYok ? (
        <View style={aramaGorunur && styles.results}>
          <ArkadasDavetBos onAra={aramaGorunur ? undefined : aramayiAc} adimlar />
        </View>
      ) : (
        <>
          <View style={aramaGorunur && styles.results} testID="arkadas-sekmeler">
            <SegmentHap
              secili={tab}
              onSec={(k) => setTab(k as FriendsTab)}
              secenekler={[
                { anahtar: 'takip', etiket: 'Arkadaşlar', testID: 'arkadas-sekme-takip' },
                { anahtar: 'istek', etiket: 'İstekler', sayi: requests.length, testID: 'arkadas-sekme-istek' },
              ]}
            />
          </View>
          {kabulEdilen ? (
            // Kabul edince o kişi seni eklemiş olur; listene girmesi için sen de istek gönderirsin.
            <Kart dolgu={Bosluk.b12} style={styles.results} testID="istek-karsilik">
              <KisiSatiri person={serverPerson(kabulEdilen.id) ?? kabulEdilen} alt="Seni ekledi. Sen de ekle!" sag={takipHapi(kabulEdilen, `istek-karsilik-${kabulEdilen.id}`)} />
            </Kart>
          ) : null}
          {tab === 'istek' ? (
            <View style={styles.results} testID="takip-istekleri">
              {requests.length ? (
                <>
                  {requests.map((r) => istekKarti(r, `istek-${r.id}`))}
                  <Text style={styles.not} maxFontSizeMultiplier={1.3}>
                    Kabul ettiğin kişi seni etkinliklerine davet edebilir.
                  </Text>
                </>
              ) : listLoading ? (
                <ListeIskelet adet={3} etiket="İstekler yükleniyor" testID="istek-iskelet" />
              ) : (
                <BosDurumKarti
                  testID="istek-bos"
                  ikon="user-check"
                  ton="nane"
                  baslik="Bekleyen istek yok"
                  aciklama="Biri seni eklemek isteyince burada görünür. Kullanıcı adını paylaş, seni kolayca bulsunlar."
                  eylemler={<ArkadasDavetDugmesi />}
                />
              )}
            </View>
          ) : (
            <>
              {requests[0] ? (
                <>
                  <BolumBasligi baslik="Yeni arkadaşlık isteği" />
                  {istekKarti(requests[0], `istek-${requests[0].id}`)}
                </>
              ) : null}
              <BolumBasligi baslik={arkadaslar.length ? `Arkadaşların (${arkadaslar.length})` : 'Arkadaşların'} />
              <View testID="takip-listesi">
                {arkadaslar.length ? (
                  <ArtimliListe ogeler={arkadaslar} ciz={(p) => {
                    const kisi = serverPerson(p.id) ?? p;
                    return (
                      <Kart dolgu={Bosluk.b8} style={styles.kisiKart} testID={`takip-${p.id}`}>
                        <KisiSatiri
                          person={kisi}
                          sayi={bulusma(p.id)}
                          sag={
                            <SatirHap
                              etiket="Davet et"
                              testID={`arkadas-davet-${p.id}`}
                              a11y={`${kisi.full_name}: etkinliğe davet et`}
                              onPress={() => router.push({ pathname: '/yeni-etkinlik', params: { davetli: p.id } })}
                            />
                          }
                        />
                      </Kart>
                    );
                  }} />
                ) : listLoading ? (
                  <ListeIskelet adet={5} etiket="Arkadaşların yükleniyor" testID="arkadas-iskelet" />
                ) : (
                  <ArkadasDavetBos onAra={aramaGorunur ? undefined : aramayiAc} />
                )}
              </View>
              {arkadaslar.length ? (
                <View style={styles.altEylem}>
                  <ArkadasDavetDugmesi />
                </View>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/** Satır sonundaki küçük pastel hap düğme (Tasarım 50 "Davet et"): görünen yükseklik 34, dokunma alanı hitSlop ile ≥ 48. */
function SatirHap({ etiket, onPress, testID, a11y, ton = 'lavanta', kapali }: { etiket: string; onPress: () => void; testID?: string; a11y: string; ton?: PastelTon; kapali?: boolean }) {
  return (
    <Pressable
      testID={testID}
      onPress={kapali ? undefined : onPress}
      disabled={kapali}
      hitSlop={HAP_PAY}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !!kapali }}
      style={({ pressed }) => [styles.hapDis, (pressed || kapali) && { opacity: 0.6 }]}>
      <Hap etiket={etiket} ton={ton} tur="cerceve" style={styles.hap} />
    </Pressable>
  );
}
const HAP_PAY = { top: 10, bottom: 10, left: 6, right: 6 };

/**
 * Kişi kartının içi (tasarım 50): pastel baş harf, ad (uzunsa 2 satır); altında ortak etkinlik sayısı ya da @kullanıcı adı; sağda hap düğme.
 * Dar ekranda ya da büyük yazıda düğme ada yer bırakmak için alt satıra iner.
 */
function KisiSatiri({ person, sayi, alt, sag }: { person: PersonSummary; sayi?: number; alt?: string; sag?: ReactNode }) {
  const ortak = sayi ? `${sayi} ortak etkinlik` : 'Henüz ortak etkinlik yok';
  return (
    <View style={styles.kisi}>
      <Pressable
        onPress={() => openPerson(person.id)}
        accessibilityRole="button"
        accessibilityLabel={`${person.full_name}${sayi != null ? `, ${ortak}` : alt ? `, ${alt}` : ''}. Profili aç`}
        // Yalnız flexBasis satırı kırdırmaz (yoga tek esnek öğede yok sayar): büyük yazıda en az genişlik verilir.
        style={({ pressed }) => [styles.kisiAna, YAZI_CARPANI > 1 && { minWidth: 140 * ETKIN_OLCEK * YAZI_CARPANI }, pressed && { opacity: 0.7 }]}>
        <KisiAvatar ad={person.full_name} url={person.avatar_url} boyut={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.ad} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {person.full_name}
          </Text>
          {sayi != null || alt ? (
            <Text style={styles.altYazi} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {sayi != null ? ortak : alt}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {sag}
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    minHeight: 52,
    paddingLeft: Bosluk.b16,
    paddingRight: Bosluk.b6,
    borderRadius: Kose.tam,
    borderWidth: 1,
    borderColor: Brand.kenarGuclu,
    backgroundColor: Brand.surface,
  },
  input: { flex: 1, minWidth: 0, minHeight: TOUCH_MIN - 2, fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.text, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) } as object,
  clear: { width: TOUCH_MIN, height: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8, marginLeft: Bosluk.b4 },
  results: { marginTop: Bosluk.b12 },
  kartArasi: { marginBottom: Bosluk.b10 },
  kisiKart: { marginBottom: Bosluk.b10, paddingHorizontal: Bosluk.b12 },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b12 },
  kisi: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', columnGap: Bosluk.b8, rowGap: Bosluk.b4 },
  kisiAna: { flexGrow: 1, flexShrink: 1, flexBasis: 170, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.text },
  altYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted },
  hapDis: { justifyContent: 'center' },
  hap: { minHeight: 34 },
  altEylem: { marginTop: Bosluk.b6 },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b4 },
  cikar: { alignSelf: 'center' },
});
