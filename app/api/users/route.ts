import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { canAccessUsers } from '@/lib/permissions';
import { createUserSchema, firstZodError } from '@/lib/validation';

export async function GET() {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessUsers(user!.role)) {
      return NextResponse.json({ error: 'Tidak memiliki akses ke daftar pengguna.' }, { status: 403 });
    }
    const r = await db.execute(
      'SELECT id, name, username, role, is_active, created_at, updated_at FROM users ORDER BY id ASC'
    );
    return NextResponse.json({ data: r.rows });
  } catch (err) {
    console.error('Users GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat pengguna.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!canAccessUsers(user!.role)) {
      return NextResponse.json({ error: 'Hanya Ketua / Super Admin yang dapat membuat akun.' }, { status: 403 });
    }
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const parsed = createUserSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const hash = await bcrypt.hash(parsed.data.password, 12);
    const ins = await db.execute({
      sql: 'INSERT INTO users(name, username, password_hash, role, is_active) VALUES(?,?,?,?,1)',
      args: [parsed.data.name, parsed.data.username, hash, parsed.data.role],
    });
    await logAudit({
      userId: user!.id,
      action: 'USER_CREATE',
      resource: 'users',
      recordId: Number(ins.lastInsertRowid),
      details: { username: parsed.data.username, role: parsed.data.role },
    });

    return NextResponse.json({ ok: true, id: Number(ins.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toUpperCase().includes('UNIQUE')) {
      return NextResponse.json({ error: 'Username sudah digunakan.' }, { status: 409 });
    }
    console.error('Users POST error:', err);
    return NextResponse.json({ error: 'Gagal membuat akun pengguna.' }, { status: 500 });
  }
}
