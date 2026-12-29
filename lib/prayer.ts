import { db } from '@/lib/db';

export type PrayerCityOption = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export const PRAYER_CITIES: readonly PrayerCityOption[] = [
  { id: '1217', name: 'Kab. Subang', lat: -6.5715, lng: 107.7587 },
  { id: '1216', name: 'Kab. Purwakarta', lat: -6.5569, lng: 107.4433 },
  { id: '1212', name: 'Kab. Karawang', lat: -6.3016, lng: 107.3013 },
  { id: '1211', name: 'Kab. Indramayu', lat: -6.3273, lng: 108.3249 },
  { id: '1219', name: 'Kota Bandung', lat: -6.9175, lng: 107.6191 },
  { id: '1201', name: 'Kab. Bandung', lat: -7.0253, lng: 107.5198 },
  { id: '1221', name: 'Kota Bekasi', lat: -6.2383, lng: 106.9756 },
  { id: '1203', name: 'Kab. Bekasi', lat: -6.3646, lng: 107.1725 },
  { id: '1222', name: 'Kota Bogor', lat: -6.5971, lng: 106.8060 },
  { id: '1225', name: 'Kota Depok', lat: -6.4025, lng: 106.7942 },
  { id: '1223', name: 'Kota Cimahi', lat: -6.8722, lng: 107.5425 },
  { id: '1208', name: 'Kab. Cirebon', lat: -6.7320, lng: 108.5523 },
  { id: '1218', name: 'Kab. Sumedang', lat: -6.8586, lng: 107.9207 },
  { id: '1301', name: 'DKI Jakarta', lat: -6.2088, lng: 106.8456 },
  { id: '1107', name: 'Kota Tangerang', lat: -6.1783, lng: 106.6319 },
  { id: '1433', name: 'Kota Semarang', lat: -6.9667, lng: 110.4167 },
  { id: '1505', name: 'Kota Yogyakarta', lat: -7.7956, lng: 110.3695 },
  { id: '1638', name: 'Kota Surabaya', lat: -7.2575, lng: 112.7521 },
];

export type PrayerTimesData = {
  date_str: string;
  city_id: string;
  city_name: string;
  imsak: string;
  subuh: string;
  terbit: string;
  dhuha: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  source: 'kemenag' | 'aladhan' | 'cache' | 'fallback';
};

// In-memory cache (15 menit) agar warm serverless container 0ms tanpa query ulang
const memCache = new Map<string, { exp: number; data: PrayerTimesData }>();
const MEM_TTL_MS = 15 * 60 * 1000;

export function clearPrayerMemoryCache() {
  memCache.clear();
}

export function getWibDateStr(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getIndonesianDayName(dateStr: string): string {
  const days = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dt = new Date(`${dateStr}T12:00:00+07:00`);
  return days[dt.getDay()] ?? 'Ahad';
}

export function formatIndonesianFullDate(dateStr: string): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  const dayName = getIndonesianDayName(dateStr);
  return `${dayName}, ${Number(m[3])} ${months[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

function cleanTime(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  const match = s.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function applyOffset(hhmm: string, offsetMin: number): string {
  if (!offsetMin || offsetMin === 0) return hhmm;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  let total = (h * 60 + m + offsetMin) % 1440;
  if (total < 0) total += 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

async function fetchFromMyQuran(cityId: string, dateStr: string): Promise<Omit<PrayerTimesData, 'source'> | null> {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const res = await fetch(`https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(cityId)}/${y}/${m}/${d}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: boolean;
      data?: { lokasi?: string; jadwal?: Record<string, string> };
    };
    const j = json?.data?.jadwal;
    if (!json?.status || !j) return null;
    return {
      date_str: dateStr,
      city_id: cityId,
      city_name: json.data?.lokasi || 'Kab. Subang',
      imsak: cleanTime(j.imsak, '04:12'),
      subuh: cleanTime(j.subuh, '04:22'),
      terbit: cleanTime(j.terbit, '05:40'),
      dhuha: cleanTime(j.dhuha, '06:08'),
      dzuhur: cleanTime(j.dzuhur, '11:55'),
      ashar: cleanTime(j.ashar, '15:18'),
      maghrib: cleanTime(j.maghrib, '18:04'),
      isya: cleanTime(j.isya, '19:19'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromAladhan(
  lat: number,
  lng: number,
  cityId: string,
  cityName: string,
  dateStr: string
): Promise<Omit<PrayerTimesData, 'source'> | null> {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const url = `https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${lat}&longitude=${lng}&method=20`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { timings?: Record<string, string> } };
    const t = json?.data?.timings;
    if (!t) return null;
    return {
      date_str: dateStr,
      city_id: cityId,
      city_name: cityName,
      imsak: cleanTime(t.Imsak, '04:12'),
      subuh: cleanTime(t.Fajr, '04:22'),
      terbit: cleanTime(t.Sunrise, '05:40'),
      dhuha: applyOffset(cleanTime(t.Sunrise, '05:40'), 28),
      dzuhur: cleanTime(t.Dhuhr, '11:55'),
      ashar: cleanTime(t.Asr, '15:18'),
      maghrib: cleanTime(t.Maghrib, '18:04'),
      isya: cleanTime(t.Isha, '19:19'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getOnlinePrayerTimes(opts?: {
  dateStr?: string;
  forceRefresh?: boolean;
  prefetchedCfg?: Record<string, unknown> | null;
  prefetchedCacheRow?: Record<string, unknown> | null;
}): Promise<PrayerTimesData> {
  const dateStr = opts?.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(opts.dateStr) ? opts.dateStr : getWibDateStr(0);

  let cfg = opts?.prefetchedCfg ?? null;
  if (!cfg) {
    const cfgRes = await db.execute(
      'SELECT prayer_city_id, prayer_city, prayer_lat, prayer_lng, prayer_offset_min, subuh, dzuhur, ashar, maghrib, isya FROM public_settings WHERE id=1'
    );
    cfg = (cfgRes.rows[0] ?? null) as Record<string, unknown> | null;
  }

  const cityId = String(cfg?.prayer_city_id || '1217');
  const cityOpt = PRAYER_CITIES.find((c) => c.id === cityId);
  const cityName = String(cfg?.prayer_city || cityOpt?.name || 'Kab. Subang');
  const lat = Number(cfg?.prayer_lat ?? cityOpt?.lat ?? -6.5715);
  const lng = Number(cfg?.prayer_lng ?? cityOpt?.lng ?? 107.7587);
  const offsetMin = Number(cfg?.prayer_offset_min ?? 0);
  const memKey = `${dateStr}:${cityId}:${offsetMin}`;

  if (!opts?.forceRefresh) {
    const hit = memCache.get(memKey);
    if (hit && hit.exp > Date.now()) {
      return hit.data;
    }

    const row = opts?.prefetchedCacheRow && String(opts.prefetchedCacheRow.city_id) === cityId
      ? opts.prefetchedCacheRow
      : await db
          .execute({
            sql: 'SELECT * FROM prayer_cache WHERE date_str = ? AND city_id = ? LIMIT 1',
            args: [dateStr, cityId],
          })
          .then((r) => (r.rows[0] ?? null) as Record<string, unknown> | null)
          .catch(() => null);

    if (row) {
      const result: PrayerTimesData = {
        date_str: dateStr,
        city_id: cityId,
        city_name: String(row.city_name || cityName),
        imsak: applyOffset(String(row.imsak || '04:12'), offsetMin),
        subuh: applyOffset(String(row.subuh || '04:22'), offsetMin),
        terbit: applyOffset(String(row.terbit || '05:40'), offsetMin),
        dhuha: applyOffset(String(row.dhuha || '06:08'), offsetMin),
        dzuhur: applyOffset(String(row.dzuhur || '11:55'), offsetMin),
        ashar: applyOffset(String(row.ashar || '15:18'), offsetMin),
        maghrib: applyOffset(String(row.maghrib || '18:04'), offsetMin),
        isya: applyOffset(String(row.isya || '19:19'), offsetMin),
        source: 'cache',
      };
      memCache.set(memKey, { exp: Date.now() + MEM_TTL_MS, data: result });
      return result;
    }
  }

  let fetched = await fetchFromMyQuran(cityId, dateStr);
  let source: PrayerTimesData['source'] = 'kemenag';
  if (!fetched) {
    fetched = await fetchFromAladhan(lat, lng, cityId, cityName, dateStr);
    source = fetched ? 'aladhan' : 'fallback';
  }

  if (fetched) {
    await db
      .execute({
        sql: `INSERT OR REPLACE INTO prayer_cache(date_str, city_id, city_name, imsak, subuh, terbit, dhuha, dzuhur, ashar, maghrib, isya, source, updated_at)
              VALUES(?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)`,
        args: [
          fetched.date_str,
          fetched.city_id,
          fetched.city_name,
          fetched.imsak,
          fetched.subuh,
          fetched.terbit,
          fetched.dhuha,
          fetched.dzuhur,
          fetched.ashar,
          fetched.maghrib,
          fetched.isya,
          source,
        ],
      })
      .catch(() => {});

    const result: PrayerTimesData = {
      ...fetched,
      imsak: applyOffset(fetched.imsak, offsetMin),
      subuh: applyOffset(fetched.subuh, offsetMin),
      terbit: applyOffset(fetched.terbit, offsetMin),
      dhuha: applyOffset(fetched.dhuha, offsetMin),
      dzuhur: applyOffset(fetched.dzuhur, offsetMin),
      ashar: applyOffset(fetched.ashar, offsetMin),
      maghrib: applyOffset(fetched.maghrib, offsetMin),
      isya: applyOffset(fetched.isya, offsetMin),
      source,
    };
    memCache.set(memKey, { exp: Date.now() + MEM_TTL_MS, data: result });
    return result;
  }

  return {
    date_str: dateStr,
    city_id: cityId,
    city_name: cityName,
    imsak: applyOffset('04:12', offsetMin),
    subuh: applyOffset(String(cfg?.subuh || '04:22'), offsetMin),
    terbit: applyOffset('05:40', offsetMin),
    dhuha: applyOffset('06:08', offsetMin),
    dzuhur: applyOffset(String(cfg?.dzuhur || '11:55'), offsetMin),
    ashar: applyOffset(String(cfg?.ashar || '15:18'), offsetMin),
    maghrib: applyOffset(String(cfg?.maghrib || '18:04'), offsetMin),
    isya: applyOffset(String(cfg?.isya || '19:19'), offsetMin),
    source: 'fallback',
  };
}
