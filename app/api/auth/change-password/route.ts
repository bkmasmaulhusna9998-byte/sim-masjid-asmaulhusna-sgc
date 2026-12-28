import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { changePasswordSchema, firstZodError } from '@/lib/validation';

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const parsed = changePasswordSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json({ error: 'Password baru harus berbeda dari password saat ini.' }, { status: 400 });
    }

    const res = await db.execute({
      sql: 'SELECT password_hash FROM users WHERE id=? LIMIT 1',
      args: [user!.id],
    });
    const row = res.rows[0];
    if (!row || !(await bcrypt.compare(parsed.data.currentPassword, String(row.password_hash)))) {
      return NextResponse.json({ error: 'Password saat ini tidak sesuai.' }, { status: 400 });
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await db.execute({
      sql: 'UPDATE users SET password_hash=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      args: [newHash, user!.id],
    });
    await logAudit({ userId: user!.id, action: 'PASSWORD_CHANGE', resource: 'users', recordId: user!.id });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Change password error:', err);
    return NextResponse.json({ error: 'Gagal mengubah password.' }, { status: 500 });
  }
}
