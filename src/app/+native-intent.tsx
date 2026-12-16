import { sistemAdresiniYonlendir } from '@/lib/paylasim-baglantisi';

/** Davet bağlantıları (https://kimgeliyo.com/e/<id>, /u/<id>) uygulama sayfalarına çevrilir. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return sistemAdresiniYonlendir(path);
  } catch {
    return path;
  }
}
