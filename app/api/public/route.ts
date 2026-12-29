import { NextResponse } from 'next/server';
import { getPublicPortalData } from '@/lib/public-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await getPublicPortalData();
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
    });
  } catch (err) {
    console.error('Public API GET error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat data portal masjid.' },
      { status: 500 }
    );
  }
}
