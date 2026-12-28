import { NextRequest, NextResponse } from 'next/server';
import { checkSameOrigin, clearSession, getSession, logAudit } from '@/lib/auth';

export async function POST(request: NextRequest) {
  if (!(await checkSameOrigin(request))) {
    return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
  }
  const user = await getSession();
  await clearSession();
  if (user) {
    await logAudit({ userId: user.id, action: 'LOGOUT', resource: 'users', recordId: user.id });
  }
  return NextResponse.json({ ok: true });
}
