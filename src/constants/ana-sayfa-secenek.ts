/**
 * Ana sayfa tasarım seçeneği (ana-300, Fambo onayına sunulur, 18 Ara 2026).
 * 'bugun' = şu anki ekran. 300 Odak kartı · 301 Senin haftan · 302 Davetler önde.
 * Görseller: /mnt/project-files/tasarim/ana-300/. Fambo seçmeden varsayılan 'bugun' kalır.
 */
export type AnaSayfaSecenek = 'bugun' | 300 | 301 | 302;

export const ANA_SAYFA_SECENEK = 'bugun' as AnaSayfaSecenek;
