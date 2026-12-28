import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db, type SqlArgs } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canAccessUsers } from '@/lib/permissions';
import { firstZodError, updateUserSchema } from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessUsers(user!.role)) {
      return NextResponse.json({ error: 'Hanya Ketua / Super Admin yang dapat mengubah akun.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const existingRes = await db.execute({
      sql: 'SELECT id, role, is_active, username FROM users WHERE id=? LIMIT 1',
      args: [id],
    });
    const target = existingRes.rows[0];
    if (!target) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }
    if (String(target.role) === 'super_admin' && user!.role !== 'super_admin') {
      return NextResponse.json({ error: 'Ketua tidak dapat mengubah akun Super Admin.' }, { status: 403 });
    }

    const parsed = updateUserSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }
    if (id === user!.id && parsed.data.is_active === 0) {
      return NextResponse.json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' }, { status: 400 });
    }

    const sets: string[] = [];
    const args: SqlArgs = [];
    const changed: string[] = [];

    if (parsed.data.name !== undefined) {
      sets.push('name=?');
      args.push(parsed.data.name);
      changed.push('name');
    }
    if (parsed.data.role !== undefined && String(target.role) !== 'super_admin') {
      sets.push('role=?');
      args.push(parsed.data.role);
      changed.push('role');
    }
    if (parsed.data.is_active !== undefined) {
      sets.push('is_active=?');
      args.push(parsed.data.is_active);
      changed.push('is_active');
    }
    if (parsed.data.password !== undefined) {
      const hash = await bcrypt.hash(parsed.data.password, 12);
      sets.push('password_hash=?');
      args.push(hash);
      changed.push('password_reset');
    }

    if (sets.length === 0) {
      return NextResponse.json({ error: 'Tidak ada perubahan yang dikirim.' }, { status: 400 });
    }

    sets.push('updated_at=CURRENT_TIMESTAMP');
    args.push(id);

    await db.execute({ sql: `UPDATE users SET ${sets.join(', ')} WHERE id=?`, args });
    await logAudit({
      userId: user!.id,
      action: 'USER_UPDATE',
      resource: 'users',
      recordId: id,
      details: { username: String(target.username), changed },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Users PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui pengguna.' }, { status: 500 });
  }
}
