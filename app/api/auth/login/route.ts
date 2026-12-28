import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, ensureDb } from '@/lib/db';
import { checkSameOrigin, createSession, getRequestMeta, logAudit } from '@/lib/auth';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  try {
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }
    await ensureDb();

    const parsed = loginSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Username dan password wajib diisi.' }, { status: 400 });
    }

    const { username, password } = parsed.data;
    const meta = await getRequestMeta();

    const recent = await db.execute({
      sql: "SELECT COUNT(*) AS total FROM login_attempts WHERE lower(username)=? AND ip_address=? AND attempted_at >= datetime('now','-15 minutes') AND succeeded=0",
      args: [username, meta.ip],
    });
    if (Number(recent.rows[0]?.total ?? 0) >= 8) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan gagal. Silakan coba lagi dalam 15 menit.' },
        { status: 429 }
      );
    }

    const result = await db.execute({
      sql: 'SELECT id, name, username, password_hash, role, is_active FROM users WHERE lower(username)=? LIMIT 1',
      args: [username],
    });
    const row = result.rows[0];
    const valid =
      !!row &&
      Number(row.is_active) === 1 &&
      (await bcrypt.compare(password, String(row.password_hash)));

    await db.execute({
      sql: 'INSERT INTO login_attempts(username, ip_address, succeeded) VALUES(?,?,?)',
      args: [username, meta.ip, valid ? 1 : 0],
    });

    if (!valid) {
      return NextResponse.json(
        { error: 'Username atau password salah, atau akun dinonaktifkan.' },
        { status: 401 }
      );
    }

    const user = {
      id: Number(row.id),
      name: String(row.name),
      username: String(row.username),
      role: String(row.role),
    };
    await createSession(user);
    await logAudit({ userId: user.id, action: 'LOGIN', resource: 'users', recordId: user.id });

    return NextResponse.json({ ok: true, user });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Terjadi kesalahan server saat login.' },
      { status: 500 }
    );
  }
}
