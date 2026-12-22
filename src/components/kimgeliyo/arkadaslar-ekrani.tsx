import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { ArkadasDavetBos, ArkadasDavetDugmesi } from '@/components/kimgeliyo/arkadas-davet';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { openPerson } from '@/components/kimgeliyo/person';
import { DugmeIkonu, HapDugme, KisiAvatar } from '@/components/profil/sevdigim-profil';
import { TehlikeDugme } from '@/components/sevdigim/dugme';
import { CizgiDugme, GradyanDugme, GradyanKenarKart, GradyanYazi, Hap, Kart, SayfaBasligi, SegmentHap, YuvarlakIkonDugme } from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { goBackOrHome } from '@/lib/navigation';
import { FOLLOW_BUTTON_LABELS, isSearchableQuery, normalizeSearchQuery, SEARCH_MIN_LENGTH, type PersonSummary } from '@/lib/people-service';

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
 * Arkadaşlar (Sevdiğim Tasarım 50): sağ üstteki aramayla kullanıcı adıyla arama, Arkadaşlar / İstekler hapı,
 * öne çıkan "Yeni arkadaşlık isteği" kartı (Kabul et / Reddet), "Arkadaşların (N)" kişi kartları ("Davet et"),
 * Alt menüde dördüncü sekme. Takipçiler (küçük sade "Çıkar", onaylı) yalnızca Profil'deki "Arkadaş" sayısından açılan
 * sayfada (`takipciler`, /takipciler) görünür; sekmede yok (Tasarım 332 sonrası karar).
 * İçerik uzunsa kayar; son satır alt menünün ve + düğmesinin altında kalmaz (Screen → useListeAltBoslugu).
 * "Davet et" satır düğmeleri sade ikincil (gradyan yalnız öne çıkan istek kartı ve ana eylemde).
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
  const aramaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const seq = useRef(0);
  const pressFollow = useFollowPress(setActionError);

  // Ekran her açıldığında listeler ve gelen istekler tazelenir.
  useFocusEffect(
    useCallback(() => {
      refresh();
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
  }, [query, rememberPeople]);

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
      <HapDugme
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
      if (accept) await acceptRequest(r.id);
      else await rejectRequest(r.id);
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
  const listEmpty = (text: string) => (listLoading ? <Body>Yükleniyor…</Body> : listStatus === 'error' ? null : <Body>{text}</Body>);

  // Kişi başına birlikte olunan (başlamış) buluşma sayısı; liste en çok buluşulana göre sıralanır.
  const now = useNow(60_000);
  const basladi = events.filter((e) => Date.parse(e.startsAt) <= now);
  const katildi = (e: (typeof events)[number], id: string) => e.owner.id === id || e.invitees.some((i) => i.id === id && i.rsvp === 'going');
  const bulusma = (id: string) => basladi.filter((e) => katildi(e, id)).length;
  const arkadaslar = [...followingPeople].sort((x, y) => bulusma(y.id) - bulusma(x.id));
  const araniyor = !!query;
  const aramaGorunur = back || aramaAcik || araniyor;

  const ara = (
    <YuvarlakIkonDugme
      testID="arkadas-ekle"
      onPress={() => {
        setAramaAcik(true);
        setTimeout(() => aramaRef.current?.focus(), 0);
      }}
      etiket="Kişi bul"
      ikon="search"
    />
  );

  const istekKarti = (r: PersonSummary, testID: string) => (
    <GradyanKenarKart key={r.id} testID={testID} dolgu={Bosluk.b14} style={styles.kartArasi}>
      <KisiSatiri person={r} alt={r.username ? `@${r.username}` : 'Takip etmek istiyor'} />
      <View style={styles.yarimlar}>
        <GradyanDugme etiket="Kabul et" ikon={<DugmeIkonu ad="check" />} yukseklik={48} onPress={() => answer(r, true)} testID={`istek-kabul-${r.id}`} style={{ flex: 1 }} />
        <CizgiDugme etiket="Reddet" ikon="x" ikonRengi={Brand.pembe} yukseklik={48} onPress={() => answer(r, false)} testID={`istek-reddet-${r.id}`} style={{ flex: 1 }} />
      </View>
    </GradyanKenarKart>
  );

  return (
    // Sevdiğim Tasarım 50: logo + arama düğmesi, büyük başlık, Arkadaşlar / İstekler hapı, öne çıkan istek kartı, kişi kartları.
    <Screen
      onRefresh={back ? undefined : refresh}
      header={<AppHeader back={back || takipciler} right={back ? undefined : ara} />}
      footer={
        back ? (
          // Formdan açılan Kişi bul; geri dönünce formun durumu korunur.
          <GradyanDugme etiket="Etkinliğe dön" testID="kisi-bul-don" ikon={<DugmeIkonu ad="arrow-right" />} onPress={() => goBackOrHome(router)} />
        ) : undefined
      }>
      {back ? <SayfaBasligi baslik="Kişi bul" alt="Kullanıcı adıyla bul, takip et." /> : <SayfaBasligi baslik="Arkadaşlar" />}

      {aramaGorunur ? (
        <>
          <View style={[styles.searchBox, query ? { borderColor: Brand.lavanta } : null]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon name="search" size={20} color={Brand.textMuted} strokeWidth={2.2} />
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
            {query || (!back && aramaAcik) ? (
              <Pressable
                onPress={() => {
                  setQuery('');
                  if (!query) setAramaAcik(false);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={query ? 'Aramayı temizle' : 'Aramayı kapat'}
                style={styles.clear}>
                <Icon name="x" size={18} color={Brand.textMuted} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.hint}>Kişiler yalnızca kullanıcı adıyla bulunur.</Text>
        </>
      ) : null}

      {search.kind === 'short' ? <Body>En az {SEARCH_MIN_LENGTH} harf yaz.</Body> : null}
      {search.kind === 'loading' ? <Body>Aranıyor…</Body> : null}
      {search.kind === 'error' ? <ErrorText>{search.message}</ErrorText> : null}
      {search.kind === 'done' && !search.ids.length ? <Body>@{search.query} kullanıcı adıyla kimse bulunamadı.</Body> : null}
      {search.kind === 'done' && search.ids.length ? (
        <View style={styles.results} testID="arama-sonuclari">
          {search.ids.slice(0, 10).map((id) => {
            const p = serverPerson(id);
            return p ? (
              <Kart key={id} dolgu={Bosluk.b12} style={styles.kartArasi} testID={`arama-${id}`}>
                <KisiSatiri person={p} alt={p.username ? `@${p.username}` : 'Gizli profil'} sag={takipHapi(p, `arama-takip-${id}`)} />
              </Kart>
            ) : null;
          })}
        </View>
      ) : null}

      <ErrorText>{actionError}</ErrorText>
      {back && !araniyor ? (
        <View style={styles.bos}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name="search" size={56} color={Brand.textFaint} />
          </View>
          <Text style={styles.bosYazi}>Kullanıcı adını yaz, kişiyi bul.</Text>
        </View>
      ) : araniyor || back ? null : listStatus === 'error' ? (
        <LoadError message={listError} onRetry={refresh} testID="arkadaslar-hata" />
      ) : kimseYok ? (
        <ArkadasDavetBos />
      ) : (
        <>
          <View style={{ marginTop: aramaGorunur ? Bosluk.b16 : Bosluk.b4 }} testID="arkadas-sekmeler">
            <SegmentHap
              secili={tab}
              onSec={(k) => setTab(k as FriendsTab)}
              secenekler={[
                { anahtar: 'takip', etiket: 'Arkadaşlar', testID: 'arkadas-sekme-takip' },
                { anahtar: 'istek', etiket: 'İstekler', sayi: requests.length, testID: 'arkadas-sekme-istek' },
              ]}
            />
          </View>
          {tab === 'istek' ? (
            <View style={styles.results} testID="takip-istekleri">
              {requests.length ? requests.map((r) => istekKarti(r, `istek-${r.id}`)) : listEmpty('Bekleyen takip isteği yok.')}
            </View>
          ) : (
            <>
              {requests[0] ? (
                <>
                  <Text style={styles.bolum} accessibilityRole="header">
                    Yeni arkadaşlık isteği
                  </Text>
                  {istekKarti(requests[0], `istek-${requests[0].id}`)}
                </>
              ) : null}
              <Text style={styles.bolum} accessibilityRole="header">
                Arkadaşların ({followingPeople.length})
              </Text>
              <View testID="takip-listesi">
                {!arkadaslar.length
                  ? listEmpty('Henüz kimseyi takip etmiyorsun. Sağ üstteki aramayla kullanıcı adını bul.')
                  : arkadaslar.map((p) => {
                      const kisi = serverPerson(p.id) ?? p;
                      return (
                        <Kart key={p.id} dolgu={Bosluk.b12} style={styles.kartArasi} testID={`takip-${p.id}`}>
                          <KisiSatiri
                            person={kisi}
                            sayi={bulusma(p.id)}
                            sag={
                              <HapDugme
                                sade
                                etiket="Davet et"
                                testID={`arkadas-davet-${p.id}`}
                                a11y={`${kisi.full_name}: etkinliğe davet et`}
                                onPress={() => router.push({ pathname: '/yeni-etkinlik', params: { davetli: p.id } })}
                              />
                            }
                          />
                        </Kart>
                      );
                    })}
              </View>
              {takipciler && followers.length ? (
                <>
                  <Text style={styles.bolum} accessibilityRole="header">
                    Takipçilerin ({followers.length})
                  </Text>
                  <View testID="takipci-listesi">
                    {followers.map((f) => (
                      <Kart key={f.id} dolgu={Bosluk.b12} style={styles.kartArasi}>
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
                    ))}
                  </View>
                </>
              ) : null}
              <View style={{ marginTop: Bosluk.b16 }}>
                <ArkadasDavetDugmesi />
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/** Kişi kartının içi (tasarım 50): pastel baş harf, ad; altında "Buluşma N" (gradyan sayı) ya da @kullanıcı adı; sağda hap düğme. */
function KisiSatiri({ person, sayi, alt, sag }: { person: PersonSummary; sayi?: number; alt?: string; sag?: ReactNode }) {
  return (
    <View style={styles.kisi}>
      <Pressable
        onPress={() => openPerson(person.id)}
        accessibilityRole="button"
        accessibilityLabel={`${person.full_name}${sayi != null ? `, ${sayi} buluşma` : alt ? `, ${alt}` : ''}. Profili aç`}
        style={({ pressed }) => [styles.kisiAna, pressed && { opacity: 0.7 }]}>
        <KisiAvatar ad={person.full_name} url={person.avatar_url} boyut={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.ad} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {person.full_name}
          </Text>
          {sayi != null ? (
            <View style={styles.altSatir}>
              <Text style={styles.altYazi}>Buluşma</Text>
              <GradyanYazi boyut={Yazi.kart + 1}>{String(sayi)}</GradyanYazi>
            </View>
          ) : alt ? (
            <Text style={styles.altYazi} numberOfLines={1}>
              {alt}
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
  bolum: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, letterSpacing: -0.3, color: Brand.text, marginTop: Bosluk.b20, marginBottom: Bosluk.b10 },
  kartArasi: { marginBottom: Bosluk.b10 },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  kisi: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  kisiAna: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN },
  ad: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  altSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b2 },
  altYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  bos: { alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b48 },
  cikar: { alignSelf: 'center' },
  bosYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
});
