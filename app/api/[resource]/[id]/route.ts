import { NextRequest, NextResponse } from 'next/server';
import { db, type SqlArgs } from '@/lib/db';
import { checkSameOrigin, logAudit, requireApiUser } from '@/lib/auth';
import { getModule } from '@/lib/modules';
import { canApproveTransactions, hasModuleAction } from '@/lib/permissions';
import { firstZodError, resourceSchemas, transactionDecisionSchema } from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const { resource, id: rawId } = await context.params;
    const mod = getModule(resource);
    const id = Number(rawId);
    if (!mod || !Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
    }

    if (!hasModuleAction(user!.role, mod.key, 'update')) {
      return NextResponse.json({ error: 'Anda tidak memiliki izin mengubah data di modul ini.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
    }

    if (mod.key === 'transactions') {
      const existingRes = await db.execute({
        sql: 'SELECT * FROM transactions WHERE id=? LIMIT 1',
        args: [id],
      });
      const current = existingRes.rows[0];
      if (!current) {
        return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
      }

      const bodyObj = body as Record<string, unknown>;

      if (Object.hasOwn(bodyObj, 'status')) {
        if (!canApproveTransactions(user!.role)) {
          return NextResponse.json(
            { error: 'Hanya Ketua atau Super Admin yang dapat menyetujui/menolak transaksi.' },
            { status: 403 }
          );
        }
        if (String(current.status) !== 'pending') {
          return NextResponse.json(
            { error: 'Transaksi yang sudah final (disetujui/ditolak) tidak dapat diubah statusnya lagi.' },
            { status: 409 }
          );
        }
        const decision = transactionDecisionSchema.safeParse(bodyObj);
        if (!decision.success) {
          return NextResponse.json({ error: firstZodError(decision.error) }, { status: 400 });
        }
        if (decision.data.status === 'rejected' && !decision.data.rejection_reason) {
          return NextResponse.json({ error: 'Isi alasan penolakan transaksi.' }, { status: 400 });
        }

        await db.execute({
          sql: `UPDATE transactions
                SET status=?, rejection_reason=?, approved_by=?, approved_at=CURRENT_TIMESTAMP, updated_by=?, updated_at=CURRENT_TIMESTAMP
                WHERE id=?`,
          args: [
            decision.data.status,
            decision.data.status === 'rejected' ? decision.data.rejection_reason : '',
            user!.id,
            user!.id,
            id,
          ],
        });
        await logAudit({
          userId: user!.id,
          action: decision.data.status === 'approved' ? 'APPROVE' : 'REJECT',
          resource: 'transactions',
          recordId: id,
          details: {
            prev_status: String(current.status),
            new_status: decision.data.status,
            amount: Number(current.amount),
            reason: decision.data.rejection_reason || undefined,
          },
        });
        return NextResponse.json({ ok: true });
      }

      if (String(current.status) !== 'pending') {
        return NextResponse.json(
          { error: 'Transaksi yang sudah disetujui/ditolak terkunci dan tidak dapat diedit.' },
          { status: 409 }
        );
      }

      const parsedTx = resourceSchemas.transactions.partial().safeParse(bodyObj);
      if (!parsedTx.success) {
        return NextResponse.json({ error: firstZodError(parsedTx.error) }, { status: 400 });
      }
      const dataObj = parsedTx.data as Record<string, string | number | null | undefined>;
      const cols = Object.keys(dataObj).filter((k) => dataObj[k] !== undefined);
      if (cols.length === 0) {
        return NextResponse.json({ error: 'Tidak ada perubahan.' }, { status: 400 });
      }

      if (dataObj.account_id !== undefined) {
        const accCheck = await db.execute({
          sql: 'SELECT id FROM financial_accounts WHERE id=? AND is_active=1 LIMIT 1',
          args: [Number(dataObj.account_id)],
        });
        if (accCheck.rows.length === 0) {
          return NextResponse.json({ error: 'Akun kas tidak ditemukan atau nonaktif.' }, { status: 400 });
        }
      }

      const args: SqlArgs = cols.map((k) => dataObj[k] ?? null);
      args.push(user!.id, id);
      await db.execute({
        sql: `UPDATE transactions SET ${cols.map((c) => `${c}=?`).join(',')}, updated_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        args,
      });
      await logAudit({
        userId: user!.id,
        action: 'UPDATE',
        resource: 'transactions',
        recordId: id,
        details: { changed: cols },
      });
      return NextResponse.json({ ok: true });
    }

    const parsed = resourceSchemas[mod.key].partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
    }
    const dataObj = parsed.data as Record<string, string | number | null | undefined>;
    const cols = Object.keys(dataObj).filter((k) => dataObj[k] !== undefined);
    if (cols.length === 0) {
      return NextResponse.json({ error: 'Tidak ada perubahan.' }, { status: 400 });
    }

    const args: SqlArgs = cols.map((k) => dataObj[k] ?? null);
    args.push(id);
    const upd = await db.execute({
      sql: `UPDATE ${mod.key} SET ${cols.map((c) => `${c}=?`).join(',')} WHERE id=?`,
      args,
    });
    if (upd.rowsAffected === 0) {
      return NextResponse.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
    }

    await logAudit({
      userId: user!.id,
      action: 'UPDATE',
      resource: mod.key,
      recordId: id,
      details: { changed: cols },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toUpperCase().includes('UNIQUE')) {
      return NextResponse.json({ error: 'Nilai unik bentrok dengan data lain.' }, { status: 409 });
    }
    console.error('Resource PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui data.' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> }
) {
  try {
    const { user, response } = await requireApiUser();
    if (response) return response;
    if (!(await checkSameOrigin(request))) {
      return NextResponse.json({ error: 'Origin tidak valid' }, { status: 403 });
    }

    const { resource, id: rawId } = await context.params;
    const mod = getModule(resource);
    const id = Number(rawId);
    if (!mod || !Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
    }

    if (mod.key === 'transactions') {
      return NextResponse.json(
        { error: 'Transaksi tidak boleh dihapus permanen. Gunakan status Ditolak (rejected) untuk koreksi & audit.' },
        { status: 409 }
      );
    }

    if (!hasModuleAction(user!.role, mod.key, 'remove')) {
      return NextResponse.json({ error: 'Anda tidak memiliki izin menghapus data di modul ini.' }, { status: 403 });
    }

    if (mod.key === 'financial_accounts') {
      const refCheck = await db.execute({
        sql: 'SELECT COUNT(*) AS total FROM transactions WHERE account_id=?',
        args: [id],
      });
      if (Number(refCheck.rows[0]?.total ?? 0) > 0) {
        return NextResponse.json(
          { error: 'Akun kas sudah memiliki transaksi. Nonaktifkan akun saja agar histori keuangan tetap utuh.' },
          { status: 409 }
        );
      }
    }

    const del = await db.execute({ sql: `DELETE FROM ${mod.key} WHERE id=?`, args: [id] });
    if (del.rowsAffected === 0) {
      return NextResponse.json({ error: 'Data tidak ditemukan.' }, { status: 404 });
    }

    await logAudit({ userId: user!.id, action: 'DELETE', resource: mod.key, recordId: id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toUpperCase().includes('FOREIGN KEY')) {
      return NextResponse.json({ error: 'Data masih digunakan oleh data lain dan tidak dapat dihapus.' }, { status: 409 });
    }
    console.error('Resource DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus data.' }, { status: 500 });
  }
}
