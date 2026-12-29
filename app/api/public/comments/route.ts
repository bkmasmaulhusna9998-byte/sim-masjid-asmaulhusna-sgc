import { invalidatePublicCache } from '@/lib/public-data';
import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { checkSameOrigin } from '@/lib/auth';
import { firstZodError, publicCommentSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }
    await ensureDb();

    const cfgRes = await db.execute('SELECT allow_comments FROM public_settings WHERE id=1');
    if (Number(cfgRes.rows[0]?.allow_comments ?? 1) !== 1) {
      return NextResponse.json({ error: 'Kolom komentar warga sedang dinonaktifkan sementara.' }, { status: 403 });
    }

    const parsed = publicCommentSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const adCheck = await db.execute({
      sql: "SELECT id FROM public_ads WHERE id=? AND status='approved' LIMIT 1",
      args: [parsed.data.ad_id],
    });
    if (adCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Iklan tidak ditemukan atau belum tayang.' }, { status: 404 });
    }

    const ins = await db.execute({
      sql: 'INSERT INTO public_ad_comments(ad_id, author_name, message, is_official) VALUES(?,?,?,0)',
      args: [parsed.data.ad_id, parsed.data.author_name, parsed.data.message],
    });

    return NextResponse.json(
      {
        ok: true,
        comment: {
          id: Number(ins.lastInsertRowid),
          ad_id: parsed.data.ad_id,
          author_name: parsed.data.author_name,
          message: parsed.data.message,
          is_official: 0,
          created_at: new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Public comment POST error:', err);
    return NextResponse.json({ error: 'Gagal mengirim komentar.' }, { status: 500 });
  }
}
