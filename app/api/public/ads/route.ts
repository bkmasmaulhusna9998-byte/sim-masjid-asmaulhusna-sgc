import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { checkSameOrigin, logAudit } from '@/lib/auth';
import { firstZodError, publicUmkmSubmitSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }
    await ensureDb();

    const cfgRes = await db.execute('SELECT allow_umkm_submit FROM public_settings WHERE id=1');
    if (Number(cfgRes.rows[0]?.allow_umkm_submit ?? 1) !== 1) {
      return NextResponse.json(
        { error: 'Pengajuan iklan UMKM sedang ditutup sementara oleh pengurus BKM.' },
        { status: 403 }
      );
    }

    const parsed = publicUmkmSubmitSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const d = parsed.data;
    const ins = await db.execute({
      sql: `INSERT INTO public_ads(ad_group, category, title, subtitle, description, price_label, contact_name, contact_wa, image_url, badge_label, status, sort_order)
            VALUES('umkm', ?, ?, ?, ?, ?, ?, ?, ?, 'UMKM WARGA', 'pending', 99)`,
      args: [d.category, d.title, d.subtitle, d.description, d.price_label, d.contact_name, d.contact_wa, d.image_url],
    });
    const id = Number(ins.lastInsertRowid);

    await logAudit({
      userId: null,
      action: 'PUBLIC_AD_SUBMIT',
      resource: 'public_ads',
      recordId: id,
      details: { title: d.title, category: d.category, contact_name: d.contact_name },
    });

    return NextResponse.json(
      {
        ok: true,
        id,
        message: 'Pengajuan iklan UMKM diterima! Iklan akan tampil setelah disetujui oleh pengurus BKM.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Public ads POST error:', err);
    return NextResponse.json({ error: 'Gagal mengirim pengajuan iklan UMKM.' }, { status: 500 });
  }
}
