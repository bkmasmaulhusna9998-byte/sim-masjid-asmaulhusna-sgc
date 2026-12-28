import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canEditPublicSettings, canManagePublicPortal } from '@/lib/permissions';
import {
  firstZodError,
  internalAdSchema,
  publicCommentSchema,
  publicRequestReplySchema,
  publicSettingsSchema,
} from '@/lib/validation';

export async function GET() {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Anda tidak memiliki izin mengelola Portal Publik.' }, { status: 403 });
    }

    const [adsRes, commentsRes, reqsRes, settingsRes] = await Promise.all([
      db.execute(`SELECT * FROM public_ads ORDER BY CASE WHEN status='pending' THEN 0 ELSE 1 END, ad_group ASC, sort_order ASC, id DESC LIMIT 300`),
      db.execute(
        `SELECT c.*, a.title AS ad_title, a.ad_group
         FROM public_ad_comments c
         LEFT JOIN public_ads a ON a.id = c.ad_id
         ORDER BY c.id DESC LIMIT 200`
      ),
      db.execute(
        `SELECT r.*, u.name AS handled_by_name
         FROM public_requests r
         LEFT JOIN users u ON u.id = r.handled_by
         ORDER BY CASE WHEN r.status='menunggu' THEN 0 WHEN r.status='diproses' THEN 1 ELSE 2 END, r.id DESC
         LIMIT 200`
      ),
      db.execute('SELECT * FROM public_settings WHERE id=1'),
    ]);

    return NextResponse.json({
      ads: adsRes.rows,
      comments: commentsRes.rows,
      requests: reqsRes.rows,
      settings: settingsRes.rows[0] ?? null,
      canEditSettings: canEditPublicSettings(user!.role),
    });
  } catch (err) {
    console.error('Internal publik GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat data portal publik.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
    }
    const kind = String((body as Record<string, unknown>).kind ?? 'ad');

    if (kind === 'official_comment') {
      const parsed = publicCommentSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const ins = await db.execute({
        sql: 'INSERT INTO public_ad_comments(ad_id, author_name, message, is_official) VALUES(?,?,?,1)',
        args: [parsed.data.ad_id, `${user!.name} (BKM)`, parsed.data.message],
      });
      await logAudit({
        userId: user!.id,
        action: 'CREATE',
        resource: 'public_ad_comments',
        recordId: Number(ins.lastInsertRowid),
        details: { ad_id: parsed.data.ad_id },
      });
      return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
    }

    const parsed = internalAdSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    const d = parsed.data;
    const ins = await db.execute({
      sql: `INSERT INTO public_ads(ad_group, category, title, subtitle, description, price_label, contact_name, contact_wa, image_url, badge_label, cta_url, status, sort_order)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [
        d.ad_group,
        d.category,
        d.title,
        d.subtitle,
        d.description,
        d.price_label,
        d.contact_name,
        d.contact_wa,
        d.image_url,
        d.badge_label || (d.ad_group === 'program' ? 'PROGRAM MASJID' : 'UMKM WARGA'),
        d.cta_url,
        d.status,
        d.sort_order,
      ],
    });
    const id = Number(ins.lastInsertRowid);
    await logAudit({
      userId: user!.id,
      action: 'CREATE',
      resource: 'public_ads',
      recordId: id,
      details: { ad_group: d.ad_group, title: d.title, status: d.status },
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    console.error('Internal publik POST error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan data.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
    }
    const kind = String(body.kind ?? '');

    if (kind === 'settings') {
      if (!canEditPublicSettings(user!.role)) {
        return NextResponse.json({ error: 'Hanya Ketua / Sekretaris / Bendahara / Super Admin yang dapat mengubah kontrol publik.' }, { status: 403 });
      }
      const parsed = publicSettingsSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const s = parsed.data;
      await db.execute({
        sql: `UPDATE public_settings
              SET portal_title=?, portal_subtitle=?, show_kas_public=?, allow_umkm_submit=?, allow_service_submit=?, allow_comments=?,
                  prayer_city=?, subuh=?, dzuhur=?, ashar=?, maghrib=?, isya=?, khatib_jumat=?, imam_jumat=?,
                  infaq_bank=?, infaq_rekening=?, infaq_atas_nama=?, qris_url=?, updated_at=CURRENT_TIMESTAMP
              WHERE id=1`,
        args: [
          s.portal_title,
          s.portal_subtitle,
          s.show_kas_public,
          s.allow_umkm_submit,
          s.allow_service_submit,
          s.allow_comments,
          s.prayer_city,
          s.subuh,
          s.dzuhur,
          s.ashar,
          s.maghrib,
          s.isya,
          s.khatib_jumat,
          s.imam_jumat,
          s.infaq_bank,
          s.infaq_rekening,
          s.infaq_atas_nama,
          s.qris_url,
        ],
      });
      await logAudit({
        userId: user!.id,
        action: 'UPDATE',
        resource: 'public_settings',
        recordId: 1,
        details: { show_kas_public: s.show_kas_public, allow_umkm_submit: s.allow_umkm_submit },
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === 'ad_status') {
      const id = Number(body.id);
      const status = String(body.status ?? '');
      if (!Number.isSafeInteger(id) || id < 1 || !['pending', 'approved', 'rejected'].includes(status)) {
        return NextResponse.json({ error: 'ID atau status iklan tidak valid.' }, { status: 400 });
      }
      await db.execute({
        sql: 'UPDATE public_ads SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
        args: [status, id],
      });
      await logAudit({
        userId: user!.id,
        action: status === 'approved' ? 'APPROVE' : status === 'rejected' ? 'REJECT' : 'UPDATE',
        resource: 'public_ads',
        recordId: id,
        details: { status },
      });
      return NextResponse.json({ ok: true });
    }

    if (kind === 'ad_edit') {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return NextResponse.json({ error: 'ID iklan tidak valid.' }, { status: 400 });
      }
      const parsed = internalAdSchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      const d = parsed.data;
      await db.execute({
        sql: `UPDATE public_ads
              SET ad_group=?, category=?, title=?, subtitle=?, description=?, price_label=?, contact_name=?, contact_wa=?,
                  image_url=?, badge_label=?, cta_url=?, status=?, sort_order=?, updated_at=CURRENT_TIMESTAMP
              WHERE id=?`,
        args: [
          d.ad_group,
          d.category,
          d.title,
          d.subtitle,
          d.description,
          d.price_label,
          d.contact_name,
          d.contact_wa,
          d.image_url,
          d.badge_label,
          d.cta_url,
          d.status,
          d.sort_order,
          id,
        ],
      });
      await logAudit({ userId: user!.id, action: 'UPDATE', resource: 'public_ads', recordId: id, details: { title: d.title } });
      return NextResponse.json({ ok: true });
    }

    if (kind === 'request_reply') {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return NextResponse.json({ error: 'ID tiket tidak valid.' }, { status: 400 });
      }
      const parsed = publicRequestReplySchema.safeParse(body.data);
      if (!parsed.success) return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
      await db.execute({
        sql: 'UPDATE public_requests SET status=?, admin_reply=?, handled_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
        args: [parsed.data.status, parsed.data.admin_reply, user!.id, id],
      });
      await logAudit({
        userId: user!.id,
        action: 'UPDATE',
        resource: 'public_requests',
        recordId: id,
        details: { status: parsed.data.status },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Jenis pembaruan tidak dikenali.' }, { status: 400 });
  } catch (err) {
    console.error('Internal publik PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data portal publik.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canManagePublicPortal(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki izin.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }

    const kind = request.nextUrl.searchParams.get('kind') || '';
    const id = Number(request.nextUrl.searchParams.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
    }

    const tableMap: Record<string, string> = {
      ad: 'public_ads',
      comment: 'public_ad_comments',
      request: 'public_requests',
    };
    const tbl = tableMap[kind];
    if (!tbl) return NextResponse.json({ error: 'Tipe penghapusan tidak valid.' }, { status: 400 });

    await db.execute({ sql: `DELETE FROM ${tbl} WHERE id=?`, args: [id] });
    await logAudit({ userId: user!.id, action: 'DELETE', resource: tbl, recordId: id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Internal publik DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus data.' }, { status: 500 });
  }
}
