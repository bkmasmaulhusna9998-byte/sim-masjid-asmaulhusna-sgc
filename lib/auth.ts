import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { db, ensureDb } from '@/lib/db';
import { isAdminRole } from '@/lib/permissions';

export const SESSION_COOKIE = 'bkm_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function getSecretKey(): Uint8Array {
  const value = process.env.AUTH_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new Error('AUTH_SECRET belum diatur atau kurang dari 32 karakter pada Environment Variables Vercel.');
  }
  return new TextEncoder().encode(value);
}

export type SessionUser = {
  id: number;
  name: string;
  username: string;
  role: string;
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSession() {
  (await cookies()).set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}

export async function getUserCount(): Promise<number> {
  await ensureDb();
  const r = await db.execute('SELECT COUNT(*) AS total FROM users');
  return Number(r.rows[0]?.total ?? 0);
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let payloadId: number;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    payloadId = Number(payload.id);
    if (!Number.isSafeInteger(payloadId) || payloadId < 1) return null;
  } catch {
    return null;
  }

  try {
    await ensureDb();
    const result = await db.execute({
      sql: 'SELECT id, name, username, role, is_active FROM users WHERE id = ? LIMIT 1',
      args: [payloadId],
    });
    const row = result.rows[0];
    if (!row || Number(row.is_active) !== 1) return null;
    return {
      id: Number(row.id),
      name: String(row.name),
      username: String(row.username),
      role: String(row.role),
    };
  } catch {
    return null;
  }
}

export async function requireApiUser() {
  await ensureDb();
  const user = await getSession();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }
  return { user, response: null };
}

export function isAdmin(role: string): boolean {
  return isAdminRole(role);
}

export async function checkSameOrigin(request: NextRequest): Promise<boolean> {
  const origin = request.headers.get('origin');
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ??
    request.headers.get('host');

  if (!origin) return false;
  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    const appUrl = process.env.APP_URL?.trim();
    if (appUrl && originHost === new URL(appUrl).host) return true;
    return false;
  } catch {
    return false;
  }
}

export async function getRequestMeta() {
  const h = await headers();
  return {
    ip: h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? 'unknown',
    userAgent: (h.get('user-agent') ?? 'unknown').slice(0, 300),
  };
}

export async function logAudit(opts: {
  userId: number | null;
  action: string;
  resource: string;
  recordId?: number | null;
  details?: string | Record<string, unknown>;
}) {
  try {
    const meta = await getRequestMeta();
    const detailsText =
      typeof opts.details === 'string'
        ? opts.details
        : opts.details
        ? JSON.stringify(opts.details)
        : '';
    await db.execute({
      sql: 'INSERT INTO audit_logs(user_id, action, resource, record_id, details, ip_address, user_agent) VALUES(?,?,?,?,?,?,?)',
      args: [
        opts.userId,
        opts.action,
        opts.resource,
        opts.recordId ?? null,
        detailsText.slice(0, 1500),
        meta.ip,
        meta.userAgent,
      ],
    });
  } catch {
    // Non-blocking audit write
  }
}
