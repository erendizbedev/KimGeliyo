import { BolumSatiri, BosYazi, EtkinlikOdakKarti, EtkinlikSatiri, YeniBulusmaKarti } from '@/components/ana-sayfa/ortak';
import { etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/** Seçenek 300 "Odak kartı": en yakın buluşma tek büyük düz sarı kart, altında "Sıradaki" listesi. */
export function AnaSayfaOdakKarti({ events, now, me }: { events: KimGeliyoEvent[]; now: number; me: string | undefined }) {
  const { upcoming, invites } = etkinlikKumeleri(events, me, now);
  const next = upcoming[0];
  const sonraki = [...upcoming.slice(1), ...invites].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).slice(0, 4);
  return (
    <>
      {next ? <EtkinlikOdakKarti e={next} now={now} /> : <YeniBulusmaKarti />}
      <BolumSatiri baslik="Sıradaki" />
      {sonraki.length ? sonraki.map((e) => <EtkinlikSatiri key={e.id} e={e} me={me} />) : <BosYazi>Başka buluşma yok.</BosYazi>}
    </>
  );
}
