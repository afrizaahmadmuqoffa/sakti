import { getOfflineDb, type SyncQueueItem } from './db';

export interface SyncRunSummary {
  syncedRecords: number;
  processedMedia: number;
  needsConfirmationCount: number;
  failedMedia: number;
  isolatedDemo: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

async function processSingleMediaItem(item: SyncQueueItem): Promise<'needs_confirmation' | 'failed'> {
  const db = getOfflineDb();
  if (!db || !item.id) return 'failed';

  await db.syncQueue.update(item.id, { status: 'processing' });

  const endpoint =
    item.type === 'media_receipt' ? '/api/ai/parse-receipt' : '/api/ai/parse-voice';

  try {
    let res: Response;
    const transcript =
      typeof item.payload?.transcript === 'string' ? item.payload.transcript.trim() : '';

    // Synthetic/transcript-only voice queue item (e.g. recorded without physical mic) uses JSON transcript endpoint
    if (
      item.type === 'media_voice' &&
      transcript.length >= 3 &&
      (!item.mediaBlob || item.mediaBlob.size < 256)
    ) {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      });
    } else {
      if (!item.mediaBlob) return 'failed';
      const formData = new FormData();
      const ext = item.type === 'media_receipt' ? 'jpg' : 'webm';
      const fileName =
        item.type === 'media_receipt' ? `nota-${item.id}.${ext}` : `suara-${item.id}.${ext}`;
      const file = new File([item.mediaBlob], fileName, {
        type: item.mediaMimeType || (item.type === 'media_receipt' ? 'image/jpeg' : 'audio/webm'),
      });

      if (item.type === 'media_receipt') {
        formData.append('file', file);
      } else {
        formData.append('audio', file);
        if (transcript) {
          formData.append('transcript', transcript);
        }
      }
      res = await fetch(endpoint, { method: 'POST', body: formData });
    }
    const json = (await res.json()) as {
      ok?: boolean;
      data?: SyncQueueItem['aiResult'];
      error?: string;
    };

    if (res.ok && json.data) {
      await db.syncQueue.update(item.id, {
        status: 'needs_confirmation',
        aiResult: json.data,
        errorMessage: undefined,
      });
      return 'needs_confirmation';
    }

    const nextRetry = item.retryCount + 1;
    await db.syncQueue.update(item.id, {
      status: nextRetry >= 3 ? 'failed' : 'pending',
      retryCount: nextRetry,
      errorMessage: json.error ?? 'AI belum berhasil membaca media ini.',
    });
    return 'failed';
  } catch (err) {
    const nextRetry = item.retryCount + 1;
    await db.syncQueue.update(item.id, {
      status: nextRetry >= 3 ? 'failed' : 'pending',
      retryCount: nextRetry,
      errorMessage: err instanceof Error ? err.message : 'Koneksi terputus saat proses media.',
    });
    return 'failed';
  }
}

export async function runOfflineSync(): Promise<SyncRunSummary> {
  const db = getOfflineDb();
  if (!db) {
    return {
      syncedRecords: 0,
      processedMedia: 0,
      needsConfirmationCount: 0,
      failedMedia: 0,
      isolatedDemo: true,
    };
  }

  // 1. Collect unsynced local records whose IDs match UUID format (skip static demo seed IDs like tx-1)
  const [unsyncedTx, unsyncedDebts, unsyncedLands, unsyncedCycles, unsyncedAssets] =
    await Promise.all([
      db.transactions.where('synced').equals(0).toArray(),
      db.debts.where('synced').equals(0).toArray(),
      db.lands.where('synced').equals(0).toArray(),
      db.cropCycles.where('synced').equals(0).toArray(),
      db.farmAssets.where('synced').equals(0).toArray(),
    ]);

  const txPayload = unsyncedTx
    .filter((t) => isUuid(t.clientId))
    .map((t) => ({
      clientId: t.clientId,
      categoryCode: (t.categoryCode ?? (t.type === 'income' ? 'REVENUE_HARVEST' : 'OPEX_OTHER')) as 'OPEX_OTHER',
      cashFlowEffect: t.cashFlowEffect,
      landId: t.landId && isUuid(t.landId) ? t.landId : null,
      cropCycleId: t.cropCycleId && isUuid(t.cropCycleId) ? t.cropCycleId : null,
      type: t.type,
      amountIdr: t.amountIdr,
      quantity: t.quantity ?? null,
      unit: t.unit ?? null,
      description: (t.description || 'Transaksi').slice(0, 300),
      transactionDate: /^\d{4}-\d{2}-\d{2}$/.test(t.isoDate) ? t.isoDate : t.updatedAt.slice(0, 10),
      inputMethod:
        t.methodLabel === 'Foto AI'
          ? ('photo_ai' as const)
          : t.methodLabel === 'Suara AI'
            ? ('voice_ai' as const)
            : t.methodLabel === 'Pelunasan Kasbon'
              ? ('debt_settlement' as const)
              : ('manual' as const),
      updatedAt: t.updatedAt,
      deletedAt: t.deletedAt,
    }));

  const debtPayload = unsyncedDebts
    .filter((d) => isUuid(d.clientId))
    .map((d) => ({
      clientId: d.clientId,
      type: d.type,
      kind: d.kind ?? (d.type === 'payable' ? 'credit_purchase' : 'credit_sale'),
      counterpartyName: d.counterparty,
      description: d.description,
      totalAmountIdr: d.totalAmountIdr,
      paidAmountIdr: d.paidAmountIdr,
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(d.dueDateIso) ? d.dueDateIso : d.updatedAt.slice(0, 10),
      status: d.status,
      updatedAt: d.updatedAt,
      deletedAt: d.deletedAt,
    }));

  const landPayload = unsyncedLands
    .filter((l) => isUuid(l.id))
    .map((l) => ({
      id: l.id,
      name: l.name,
      areaSqm: l.areaSqm,
      ownershipType: l.ownershipLabel.toLowerCase().includes('sewa')
        ? ('rented' as const)
        : l.ownershipLabel.toLowerCase().includes('bagi')
          ? ('profit_sharing' as const)
          : ('owned' as const),
      locationNote: l.locationNote,
      updatedAt: l.updatedAt,
      deletedAt: l.archived ? l.updatedAt : l.deletedAt,
    }));

  const cyclePayload = unsyncedCycles
    .filter((c) => isUuid(c.id) && c.landId && isUuid(c.landId))
    .map((c) => ({
      id: c.id,
      landId: c.landId!,
      name: c.name,
      commodityCode: c.commodityCode || 'gabah_gkp',
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(c.startDateIso ?? '')
        ? c.startDateIso!
        : c.updatedAt.slice(0, 10),
      expectedHarvestDate: c.expectedHarvestDate || null,
      actualHarvestDate: c.actualHarvestDate || null,
      estimatedHarvestKg: c.estimatedKg,
      actualHarvestKg: c.actualKg,
      status: c.status,
      updatedAt: c.updatedAt,
      deletedAt: c.deletedAt,
    }));

  const assetPayload = unsyncedAssets
    .filter((a) => isUuid(a.id))
    .map((a) => ({
      id: a.id,
      name: a.name,
      category: 'equipment' as const,
      estimatedValueIdr: a.valueIdr,
      updatedAt: a.updatedAt,
      deletedAt: a.deletedAt,
    }));

  let syncedRecords = 0;
  let isolatedDemo = false;

  const totalUnsynced =
    unsyncedTx.length +
    unsyncedDebts.length +
    unsyncedLands.length +
    unsyncedCycles.length +
    unsyncedAssets.length;

  if (totalUnsynced > 0) {
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lands: landPayload,
          cropCycles: cyclePayload,
          transactions: txPayload,
          debts: debtPayload,
          farmAssets: assetPayload,
        }),
      });

      if (res.ok) {
        const json = (await res.json()) as { isolatedDemo?: boolean };
        isolatedDemo = Boolean(json.isolatedDemo);
        await Promise.all([
          ...unsyncedTx.map((t) => db.transactions.update(t.clientId, { synced: 1 })),
          ...unsyncedDebts.map((d) => db.debts.update(d.clientId, { synced: 1 })),
          ...unsyncedLands.map((l) => db.lands.update(l.id, { synced: 1 })),
          ...unsyncedCycles.map((c) => db.cropCycles.update(c.id, { synced: 1 })),
          ...unsyncedAssets.map((a) => db.farmAssets.update(a.id, { synced: 1 })),
        ]);
        syncedRecords = totalUnsynced;
      } else {
        const errBody = await res.text().catch(() => '');
        console.error(`[sync] /api/sync returned ${res.status}:`, errBody);
      }
    } catch (err) {
      console.error('[sync] /api/sync network error:', err);
    }
  }

  // 2. Process queued offline AI media items (foto / suara) -> needs_confirmation
  const pendingMedia = await db.syncQueue
    .where('status')
    .equals('pending')
    .filter((item) => item.type === 'media_receipt' || item.type === 'media_voice')
    .toArray();

  let processedMedia = 0;
  let failedMedia = 0;

  for (const item of pendingMedia) {
    const outcome = await processSingleMediaItem(item);
    if (outcome === 'needs_confirmation') {
      processedMedia += 1;
    } else {
      failedMedia += 1;
    }
  }

  const needsConfirmationCount = await db.syncQueue
    .where('status')
    .equals('needs_confirmation')
    .count();

  return {
    syncedRecords,
    processedMedia,
    needsConfirmationCount,
    failedMedia,
    isolatedDemo,
  };
}
