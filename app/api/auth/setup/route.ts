import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db, ensureDb } from '@/lib/db';
import { checkSameOrigin, createSession, logAudit } from '@/lib/auth';
import { firstZodError, setupAdminSchema } from '@/lib/validation';

export async function GET() {
  try {
    await ensureDb();
    const res = await db.execute('SELECT COUNT(*) AS total FROM users');
    const needsSetup = Number(res.rows[0]?.total ?? 0) === 0;
    return NextResponse.json({ needsSetup });
  } catch (err) {
    console.error('Setup status error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal terhubung ke database Turso.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid.' }, { status: 403 });
    }
    await ensureDb();

    const countRes = await db.execute('SELECT COUNT(*) AS total FROM users');
    if (Number(countRes.rows[0]?.total ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Aktivasi awal sudah selesai dan dikunci. Silakan login menggunakan akun terdaftar.' },
        { status: 403 }
      );
    }

    const parsed = setupAdminSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }

    const { name, username, password, mosqueName } = parsed.data;
    const hash = await bcrypt.hash(password, 12);

    const ins = await db.execute({
      sql: 'INSERT INTO users(name, username, password_hash, role, is_active) VALUES(?,?,?,?,1)',
      args: [name, username, hash, 'super_admin'],
    });
    const newId = Number(ins.lastInsertRowid);

    if (mosqueName && mosqueName.trim().length >= 2) {
      await db.execute({
        sql: 'UPDATE mosque_profile SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=1',
        args: [mosqueName.trim()],
      });
    }

    const user = { id: newId, name, username, role: 'super_admin' };
    await createSession(user);
    await logAudit({
      userId: newId,
      action: 'INITIAL_SETUP',
      resource: 'users',
      recordId: newId,
      details: { username, mosqueName: mosqueName || 'BKM ASMAULHUSNA' },
    });

    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (err) {
    console.error('Setup POST error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyelesaikan aktivasi awal.' },
      { status: 500 }
    );
  }
}
