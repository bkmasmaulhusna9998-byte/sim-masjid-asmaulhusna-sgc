import { NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureDb();

    const [profileRes, settingsRes, userCountRes, adsRes, commentsRes, activitiesRes] = await Promise.all([
      db.execute('SELECT name, address, village, district, regency, province, phone, vision FROM mosque_profile WHERE id=1'),
      db.execute('SELECT * FROM public_settings WHERE id=1'),
      db.execute('SELECT COUNT(*) AS total FROM users'),
      db.execute(
        `SELECT id, ad_group, category, title, subtitle, description, price_label, contact_name, contact_wa, image_url, badge_label, cta_url, sort_order, created_at
         FROM public_ads
         WHERE status = 'approved'
         ORDER BY sort_order ASC, id DESC`
      ),
      db.execute(
        `SELECT c.id, c.ad_id, c.author_name, c.message, c.is_official, c.created_at
         FROM public_ad_comments c
         INNER JOIN public_ads a ON a.id = c.ad_id
         WHERE a.status = 'approved'
         ORDER BY c.id ASC
         LIMIT 500`
      ),
      db.execute(
        `SELECT id, title, activity_date, location, status
         FROM activities
         WHERE activity_date >= date('now') AND status != 'cancelled'
         ORDER BY activity_date ASC
         LIMIT 6`
      ),
    ]);

    const settings = settingsRes.rows[0] ?? {
      portal_title: 'MASJID ASMAUL HUSNA',
      portal_subtitle: 'Portal Warga & Informasi Resmi Masjid',
      show_kas_public: 1,
      allow_umkm_submit: 1,
      allow_service_submit: 1,
      allow_comments: 1,
      prayer_city: 'Subang, Jawa Barat',
      subuh: '04:22',
      dzuhur: '11:55',
      ashar: '15:18',
      maghrib: '18:04',
      isya: '19:19',
      khatib_jumat: 'Ustadz H. Ahmad Fauzi, Lc.',
      imam_jumat: 'Ustadz Abdul Rojak',
      infaq_bank: 'Bank Syariah Indonesia (BSI)',
      infaq_rekening: '7123456789',
      infaq_atas_nama: 'BKM Masjid Asmaul Husna',
      qris_url: '',
    };

    const showKas = Number(settings.show_kas_public ?? 1) === 1;
    let kas: {
      saldo: number;
      total_income: number;
      total_expense: number;
      accounts: { id: number; name: string; account_type: string; balance: number }[];
      monthly: { ym: string; inVal: number; outVal: number }[];
    } | null = null;

    if (showKas) {
      const [accRes, txTotalsRes, perAccRes, monthlyRes] = await Promise.all([
        db.execute('SELECT id, name, account_type, opening_balance FROM financial_accounts WHERE is_active=1 ORDER BY id ASC'),
        db.execute(
          `SELECT
             COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
             COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
           FROM transactions
           WHERE status='approved'`
        ),
        db.execute(
          `SELECT account_id,
                  COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                  COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
           FROM transactions
           WHERE status='approved'
           GROUP BY account_id`
        ),
        db.execute(
          `SELECT substr(transaction_date, 1, 7) AS ym,
                  COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) AS total_in,
                  COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS total_out
           FROM transactions
           WHERE status='approved'
           GROUP BY substr(transaction_date, 1, 7)
           ORDER BY ym DESC
           LIMIT 6`
        ),
      ]);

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

    const programAds = adsRes.rows.filter((a) => a.ad_group === 'program');
    const umkmAds = adsRes.rows.filter((a) => a.ad_group === 'umkm');

    return NextResponse.json({
      profile: profileRes.rows[0] ?? null,
      settings,
      needsSetup: Number(userCountRes.rows[0]?.total ?? 0) === 0,
      programAds,
      umkmAds,
      comments: commentsRes.rows,
      activities: activitiesRes.rows,
      kas,
    });
  } catch (err) {
    console.error('Public API GET error:', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Gagal memuat data portal masjid.' }, { status: 500 });
  }
}
