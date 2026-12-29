import { db, ensureDb } from '@/lib/db';
import { clearPrayerMemoryCache, getOnlinePrayerTimes, getWibDateStr, type PrayerTimesData } from '@/lib/prayer';

export type PublicPortalPayload = {
  profile: Record<string, string> | null;
  settings: {
    portal_title: string;
    portal_subtitle: string;
    show_kas_public: number;
    allow_umkm_submit: number;
    allow_comments: number;
    prayer_city: string;
    infaq_bank: string;
    infaq_rekening: string;
    infaq_atas_nama: string;
    qris_url: string;
    ig_handle: string;
    irma_name: string;
    irma_tagline: string;
    irma_instagram_url: string;
    irma_whatsapp_url: string;
  };
  needsSetup: boolean;
  prayerTimes: PrayerTimesData;
  fridaySchedules: {
    id: number;
    friday_date: string;
    khatib: string;
    imam: string;
    muadzin: string;
    bilal: string;
    theme: string;
  }[];
  kajianRutin: {
    id: number;
    title: string;
    ustadz: string;
    day_of_week: string;
    time_label: string;
    location: string;
    audience: string;
    description: string;
  }[];
  programAds: {
    id: number;
    ad_group: 'program' | 'umkm';
    category: string;
    title: string;
    subtitle: string;
    description: string;
    price_label: string;
    contact_name: string;
    contact_wa: string;
    image_url: string;
    badge_label: string;
    cta_url: string;
    sort_order: number;
    is_jumat_berkah: number;
    jb_target_porsi: number;
    jb_terkumpul_porsi: number;
    created_at: string;
  }[];
  umkmAds: {
    id: number;
    ad_group: 'program' | 'umkm';
    category: string;
    title: string;
    subtitle: string;
    description: string;
    price_label: string;
    contact_name: string;
    contact_wa: string;
    image_url: string;
    badge_label: string;
    cta_url: string;
    sort_order: number;
    is_jumat_berkah: number;
    jb_target_porsi: number;
    jb_terkumpul_porsi: number;
    created_at: string;
  }[];
  comments: {
    id: number;
    ad_id: number;
    author_name: string;
    message: string;
    is_official: number;
    created_at: string;
  }[];
  bkmMembers: {
    id: number;
    full_name: string;
    position: string;
    bidang?: string;
    photo_url?: string;
  }[];
  irmaMembers: {
    id: number;
    full_name: string;
    position: string;
    bidang?: string;
    instagram?: string;
    photo_url?: string;
  }[];
  irmaPrograms: {
    id: number;
    title: string;
    schedule_label: string;
    category: string;
    description: string;
    status: string;
  }[];
  kas: {
    saldo: number;
    total_income: number;
    total_expense: number;
    accounts: { id: number; name: string; account_type: string; balance: number }[];
    monthly: { ym: string; inVal: number; outVal: number }[];
  } | null;
};

let cachedPortal: { exp: number; date: string; data: PublicPortalPayload } | null = null;
const PORTAL_CACHE_TTL_MS = 20 * 1000;

export function invalidatePublicCache() {
  cachedPortal = null;
  clearPrayerMemoryCache();
}

function toPlainRows<T>(rows: unknown[]): T[] {
  return rows.map((r) => ({ ...(r as Record<string, unknown>) }) as T);
}

export async function getPublicPortalData(forceFresh = false): Promise<PublicPortalPayload> {
  const todayWib = getWibDateStr(0);
  if (!forceFresh && cachedPortal && cachedPortal.date === todayWib && cachedPortal.exp > Date.now()) {
    return cachedPortal.data;
  }

  await ensureDb();

  // SATU kali batch ke Turso menggantikan 14 query terpisah!
  const results = await db.batch(
    [
      { sql: 'SELECT name, address, village, district, regency, province, phone, vision FROM mosque_profile WHERE id=1' },
      { sql: 'SELECT * FROM public_settings WHERE id=1' },
      { sql: 'SELECT COUNT(*) AS total FROM users' },
      {
        sql: `SELECT id, ad_group, category, title, subtitle, description, price_label, contact_name, contact_wa, image_url, badge_label, cta_url, sort_order, is_jumat_berkah, jb_target_porsi, jb_terkumpul_porsi, created_at
              FROM public_ads
              WHERE status = 'approved'
              ORDER BY sort_order ASC, id DESC`,
      },
      {
        sql: `SELECT c.id, c.ad_id, c.author_name, c.message, c.is_official, c.created_at
              FROM public_ad_comments c
              INNER JOIN public_ads a ON a.id = c.ad_id
              WHERE a.status = 'approved'
              ORDER BY c.id ASC
              LIMIT 300`,
      },
      {
        sql: `SELECT id, friday_date, khatib, imam, muadzin, bilal, theme
              FROM friday_schedules
              WHERE friday_date >= ?
              ORDER BY friday_date ASC
              LIMIT 4`,
        args: [todayWib],
      },
      {
        sql: `SELECT id, title, ustadz, day_of_week, time_label, location, audience, description
              FROM kajian_rutin
              WHERE is_active = 1
              ORDER BY id ASC`,
      },
      {
        sql: `SELECT id, full_name, position, bidang, photo_url, sort_order
              FROM committee_members
              WHERE status = 'active' AND COALESCE(is_public, 1) = 1
              ORDER BY COALESCE(sort_order, 99) ASC, id ASC
              LIMIT 24`,
      },
      {
        sql: `SELECT id, full_name, position, bidang, instagram, photo_url, sort_order
              FROM irma_members
              WHERE status = 'active'
              ORDER BY sort_order ASC, id ASC
              LIMIT 24`,
      },
      {
        sql: `SELECT id, title, schedule_label, category, description, status
              FROM irma_programs
              WHERE status != 'cancelled'
              ORDER BY sort_order ASC, id ASC
              LIMIT 12`,
      },
      { sql: 'SELECT * FROM prayer_cache WHERE date_str = ? LIMIT 1', args: [todayWib] },
      { sql: 'SELECT id, name, account_type, opening_balance FROM financial_accounts WHERE is_active=1 ORDER BY id ASC' },
      {
        sql: `SELECT
                COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
              FROM transactions
              WHERE status='approved'`,
      },
      {
        sql: `SELECT account_id,
                COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
              FROM transactions
              WHERE status='approved'
              GROUP BY account_id`,
      },
      {
        sql: `SELECT substr(transaction_date, 1, 7) AS ym,
                COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
              FROM transactions
              WHERE status='approved'
              GROUP BY substr(transaction_date, 1, 7)
              ORDER BY ym DESC
              LIMIT 6`,
      },
    ],
    'read'
  );

  const [
    profileRes,
    settingsRes,
    userCountRes,
    adsRes,
    commentsRes,
    fridayRes,
    kajianRes,
    bkmRes,
    irmaMemRes,
    irmaProgRes,
    prayerCacheRes,
    accRes,
    txTotalsRes,
    perAccRes,
    monthlyRes,
  ] = results;

  const rawSet = (settingsRes.rows[0] ?? null) as Record<string, unknown> | null;
  const settings: PublicPortalPayload['settings'] = {
    portal_title: String(rawSet?.portal_title || 'MASJID ASMAUL HUSNA'),
    portal_subtitle: String(rawSet?.portal_subtitle || 'Portal Warga & Informasi Resmi Masjid'),
    show_kas_public: Number(rawSet?.show_kas_public ?? 1),
    allow_umkm_submit: Number(rawSet?.allow_umkm_submit ?? 1),
    allow_comments: Number(rawSet?.allow_comments ?? 1),
    prayer_city: String(rawSet?.prayer_city || 'Kab. Subang'),
    infaq_bank: String(rawSet?.infaq_bank || 'Bank Syariah Indonesia (BSI)'),
    infaq_rekening: String(rawSet?.infaq_rekening || '7123456789'),
    infaq_atas_nama: String(rawSet?.infaq_atas_nama || 'BKM Masjid Asmaul Husna'),
    qris_url: String(rawSet?.qris_url || ''),
    ig_handle: String(rawSet?.ig_handle || '@masjidasmaulhusna'),
    irma_name: String(rawSet?.irma_name || 'IRMA ASMAUL HUSNA'),
    irma_tagline: String(rawSet?.irma_tagline || 'Ikatan Remaja Masjid Asmaul Husna'),
    irma_instagram_url: String(rawSet?.irma_instagram_url || ''),
    irma_whatsapp_url: String(rawSet?.irma_whatsapp_url || ''),
  };

  const prayerTimes = await getOnlinePrayerTimes({
    dateStr: todayWib,
    prefetchedCfg: rawSet,
    prefetchedCacheRow: (prayerCacheRes.rows[0] ?? null) as Record<string, unknown> | null,
  });

  let kas: PublicPortalPayload['kas'] = null;
  if (settings.show_kas_public === 1) {
    const mutMap = new Map<number, { inVal: number; outVal: number }>();
    for (const m of perAccRes.rows) {
      mutMap.set(Number(m.account_id), {
        inVal: Number(m.total_in ?? 0),
        outVal: Number(m.total_out ?? 0),
      });
    }
    const accounts = accRes.rows.map((a) => {
      const mut = mutMap.get(Number(a.id)) ?? { inVal: 0, outVal: 0 };
      return {
        id: Number(a.id),
        name: String(a.name),
        account_type: String(a.account_type),
        balance: Number(a.opening_balance ?? 0) + mut.inVal - mut.outVal,
      };
    });
    const openingSum = accRes.rows.reduce((s, a) => s + Number(a.opening_balance ?? 0), 0);
    const total_income = Number(txTotalsRes.rows[0]?.total_in ?? 0);
    const total_expense = Number(txTotalsRes.rows[0]?.total_out ?? 0);
    kas = {
      saldo: openingSum + total_income - total_expense,
      total_income,
      total_expense,
      accounts,
      monthly: [...monthlyRes.rows].reverse().map((r) => ({
        ym: String(r.ym ?? ''),
        inVal: Number(r.total_in ?? 0),
        outVal: Number(r.total_out ?? 0),
      })),
    };
  }

  const allAds = toPlainRows<PublicPortalPayload['programAds'][number]>(adsRes.rows);
  const payload: PublicPortalPayload = {
    profile: profileRes.rows[0] ? ({ ...(profileRes.rows[0] as Record<string, string>) }) : null,
    settings,
    needsSetup: Number(userCountRes.rows[0]?.total ?? 0) === 0,
    prayerTimes,
    fridaySchedules: toPlainRows(fridayRes.rows),
    kajianRutin: toPlainRows(kajianRes.rows),
    programAds: allAds.filter((a) => a.ad_group === 'program'),
    umkmAds: allAds.filter((a) => a.ad_group === 'umkm'),
    comments: toPlainRows(commentsRes.rows),
    bkmMembers: toPlainRows(bkmRes.rows),
    irmaMembers: toPlainRows(irmaMemRes.rows),
    irmaPrograms: toPlainRows(irmaProgRes.rows),
    kas,
  };

  cachedPortal = { exp: Date.now() + PORTAL_CACHE_TTL_MS, date: todayWib, data: payload };
  return payload;
}
