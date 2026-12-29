import { db } from '@/lib/db';

export type IgPostType = 'sholat' | 'kajian' | 'program' | 'umkm';

export function isInstagramConfigured(): boolean {
  return Boolean(process.env.IG_USER_ID?.trim() && process.env.IG_ACCESS_TOKEN?.trim());
}

export function getPublicAppUrl(): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) return appUrl.replace(/\/+$/, '');
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export async function publishInstagramStory(opts: {
  postType: IgPostType;
  refId?: number | null;
  targetDate?: string;
  designDay?: number;
  imageUrl: string;
  caption: string;
}): Promise<{ ok: boolean; status: 'published' | 'failed' | 'skipped'; mediaId?: string; error?: string }> {
  const allowed: readonly string[] = ['sholat', 'kajian', 'program', 'umkm'];
  if (!allowed.includes(opts.postType)) {
    return { ok: false, status: 'failed', error: 'Jenis konten ini dilarang diposting ke Instagram.' };
  }

  const igUserId = process.env.IG_USER_ID?.trim();
  const accessToken = process.env.IG_ACCESS_TOKEN?.trim();

  if (!igUserId || !accessToken) {
    const errMsg = 'IG_USER_ID / IG_ACCESS_TOKEN belum diatur di Vercel Environment Variables (gunakan tombol Unduh PNG untuk upload manual).';
    await db.execute({
      sql: `INSERT INTO ig_post_logs(post_type, ref_id, target_date, design_day, image_url, caption, status, error_message)
            VALUES(?,?,?,?,?,?,'skipped',?)`,
      args: [
        opts.postType,
        opts.refId ?? null,
        opts.targetDate ?? '',
        opts.designDay ?? 1,
        opts.imageUrl,
        opts.caption,
        errMsg,
      ],
    });
    return { ok: false, status: 'skipped', error: errMsg };
  }

  try {
    const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: opts.imageUrl,
        media_type: 'STORIES',
        access_token: accessToken,
      }),
    });
    const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson.error?.message || `Gagal membuat container IG (${createRes.status}).`);
    }

    await new Promise((r) => setTimeout(r, 2500));

    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: createJson.id,
        access_token: accessToken,
      }),
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || !pubJson.id) {
      throw new Error(pubJson.error?.message || `Gagal mempublikasikan Story IG (${pubRes.status}).`);
    }

    await db.execute({
      sql: `INSERT INTO ig_post_logs(post_type, ref_id, target_date, design_day, image_url, caption, status, ig_media_id)
            VALUES(?,?,?,?,?,?,'published',?)`,
      args: [
        opts.postType,
        opts.refId ?? null,
        opts.targetDate ?? '',
        opts.designDay ?? 1,
        opts.imageUrl,
        opts.caption,
        pubJson.id,
      ],
    });

    return { ok: true, status: 'published', mediaId: pubJson.id };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Gagal menghubungi Instagram Graph API.';
    await db.execute({
      sql: `INSERT INTO ig_post_logs(post_type, ref_id, target_date, design_day, image_url, caption, status, error_message)
            VALUES(?,?,?,?,?,?,'failed',?)`,
      args: [
        opts.postType,
        opts.refId ?? null,
        opts.targetDate ?? '',
        opts.designDay ?? 1,
        opts.imageUrl,
        opts.caption,
        errMsg,
      ],
    });
    return { ok: false, status: 'failed', error: errMsg };
  }
}
