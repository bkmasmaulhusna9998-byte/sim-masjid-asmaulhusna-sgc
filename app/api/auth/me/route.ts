import { NextResponse } from 'next/server';
import { requireApiUser } from '@/lib/auth';

export async function GET() {
  const { user, response } = await requireApiUser();
  if (response) return response;
  return NextResponse.json({ user });
}
