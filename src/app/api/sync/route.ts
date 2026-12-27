import { NextResponse } from 'next/server';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  accountingCategories,
  cropCycles,
  debts,
  farmAssets,
  farmerProfiles,
  lands,
  transactions,
} from '@/db/schema';
import { ACCOUNTING_CATEGORY_SEED } from '@/db/seed';
import { EMPTY_PROFILE, type TransactionIconKey } from '@/lib/demo-data';
import { getSessionContext } from '@/lib/supabase/server';
import { syncBatchSchema } from '@/lib/validators/schemas';

const METHOD_LABEL_BY_INPUT = {
  manual: { label: 'Manual' as const, tone: 'green' as const },
  photo_ai: { label: 'Foto AI' as const, tone: 'gold' as const },
  voice_ai: { label: 'Suara AI' as const, tone: 'blue' as const },
  debt_settlement: { label: 'Pelunasan Kasbon' as const, tone: 'neutral' as const },
};

function iconKeyFromCategoryCode(code: string, type: 'income' | 'expense'): TransactionIconKey {
  if (code === 'COGS_FERTILIZER' || code === 'COGS_PESTICIDE') return 'fertilizer';
  if (code === 'COGS_LABOR') return 'labor';
  if (code === 'COGS_SEED') return 'seedling';
  if (code === 'DEBT_PAYMENT') return 'receipt';
  if (type === 'income') return code === 'REVENUE_HARVEST' ? 'wheat' : 'coins';
  return 'receipt';
}

function monthKeyFromIsoDate(isoDate: string): string {
  const m = isoDate.slice(5, 7);
  if (m === '10') return 'okt';
  if (m === '11') return 'nov';
  if (m === '12') return 'des';
  return isoDate.slice(0, 7);
}

export async function GET() {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const meta = session.userMetadata ?? {};
  const fallbackProfile = {
    fullName: String(meta.full_name ?? EMPTY_PROFILE.fullName),
    phone: String(meta.phone_number ?? EMPTY_PROFILE.phone),
    commodity: String(meta.primary_commodity ?? EMPTY_PROFILE.commodity),
    province: String(meta.province_name ?? EMPTY_PROFILE.province),
    regency: String(meta.regency_name ?? EMPTY_PROFILE.regency),
    district: String(meta.district_name ?? EMPTY_PROFILE.district),
    villageName: String(meta.village_name ?? EMPTY_PROFILE.villageName),
    adm4: String(meta.bmkg_adm4_code ?? EMPTY_PROFILE.adm4),
    activeLandName: EMPTY_PROFILE.activeLandName,
  };

  const db = getDb();
  if (!db || session.mode !== 'supabase') {
    return NextResponse.json({
      ok: true,
      userId: session.userId,
      mode: session.mode,
      serverHydrated: false,
      profile: fallbackProfile,
      categories: ACCOUNTING_CATEGORY_SEED,
      lands: [],
      cropCycles: [],
      transactions: [],
      debts: [],
      farmAssets: [],
    });
  }

  try {
    const [
      profileRows,
      categoryRows,
      landRows,
      cycleRows,
      txRows,
      debtRows,
      assetRows,
    ] = await Promise.all([
      db.select().from(farmerProfiles).where(eq(farmerProfiles.id, session.userId)).limit(1),
      db.select().from(accountingCategories),
      db.select().from(lands).where(and(eq(lands.userId, session.userId), isNull(lands.deletedAt))),
      db
        .select()
        .from(cropCycles)
        .where(and(eq(cropCycles.userId, session.userId), isNull(cropCycles.deletedAt))),
      db
        .select()
        .from(transactions)
        .where(and(eq(transactions.userId, session.userId), isNull(transactions.deletedAt)))
        .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt)),
      db.select().from(debts).where(and(eq(debts.userId, session.userId), isNull(debts.deletedAt))),
      db
        .select()
        .from(farmAssets)
        .where(and(eq(farmAssets.userId, session.userId), isNull(farmAssets.deletedAt))),
    ]);

    const catCodeById = new Map(categoryRows.map((c) => [c.id, c.code]));
    const landNameById = new Map(landRows.map((l) => [l.id, l.name]));
    const cycleNameById = new Map(cycleRows.map((c) => [c.id, c.name]));

    const srvProfile = profileRows[0];
    const mappedProfile = srvProfile
      ? {
          fullName: srvProfile.fullName,
          phone: srvProfile.phoneNumber ?? '-',
          commodity: srvProfile.primaryCommodity,
          province: srvProfile.provinceName,
          regency: srvProfile.regencyName,
          district: srvProfile.districtName,
          villageName: srvProfile.villageName,
          adm4: srvProfile.bmkgAdm4Code,
          activeLandName: landRows[0]?.name ?? 'Belum ada lahan',
        }
      : { ...fallbackProfile, activeLandName: landRows[0]?.name ?? 'Belum ada lahan' };

    const mappedLands = landRows.map((l) => {
      const activeCycleCount = cycleRows.filter(
        (c) => c.landId === l.id && c.status === 'active'
      ).length;
      return {
        id: l.id,
        name: l.name,
        areaSqm: l.areaSqm,
        ownershipLabel:
          l.ownershipType === 'rented'
            ? 'Sewa Tahunan'
            : l.ownershipType === 'profit_sharing'
              ? 'Bagi Hasil'
              : 'Milik Sendiri',
        ownershipTone: l.ownershipType === 'owned' ? ('green' as const) : ('gold' as const),
        locationNote: l.locationNote ?? mappedProfile.villageName,
        cycleBadge: activeCycleCount > 0 ? 'Masa Tanam' : 'Siap Tanam',
        cycleBadgeTone: activeCycleCount > 0 ? ('green' as const) : ('neutral' as const),
        iconKey: 'seedling' as const,
        archived: Boolean(l.deletedAt),
      };
    });

    const mappedCycles = cycleRows.map((c) => {
      const cycleTx = txRows.filter((t) => t.cropCycleId === c.id);
      const totalCostIdr = cycleTx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amountIdr, 0);
      const revenueIdr = cycleTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amountIdr, 0);
      const landName = landNameById.get(c.landId) ?? 'Lahan';
      return {
        id: c.id,
        landId: c.landId,
        name: c.name,
        landName,
        commodityCode: c.commodityCode,
        startDateIso: c.startDate,
        expectedHarvestDate: c.expectedHarvestDate,
        actualHarvestDate: c.actualHarvestDate,
        periodNote: `${landName}, Tanam ${c.startDate}`,
        status: c.status === 'harvested' ? ('harvested' as const) : ('active' as const),
        totalCostIdr,
        revenueIdr,
        estimatedKg: c.estimatedHarvestKg ? Number(c.estimatedHarvestKg) : null,
        actualKg: c.actualHarvestKg ? Number(c.actualHarvestKg) : null,
        revenueLabel: c.status === 'harvested' ? 'Hasil Panen' : 'Pendapatan Berjalan',
      };
    });

    const mappedTransactions = txRows.map((tx) => {
      const categoryCode = catCodeById.get(tx.categoryId) ?? 'OPEX_OTHER';
      const methodInfo = METHOD_LABEL_BY_INPUT[tx.inputMethod] ?? METHOD_LABEL_BY_INPUT.manual;
      const landName = (tx.landId && landNameById.get(tx.landId)) || 'Arus Kas Umum';
      const cycleName = tx.cropCycleId ? cycleNameById.get(tx.cropCycleId) : null;
      return {
        id: tx.clientId,
        clientId: tx.clientId,
        serverId: tx.id,
        description: tx.description,
        amountIdr: tx.amountIdr,
        quantity: tx.quantity != null ? Number(tx.quantity) : null,
        unit: tx.unit ?? null,
        type: tx.type,
        cashFlowEffect:
          tx.cashFlowEffect === 'in' || tx.cashFlowEffect === 'out' || tx.cashFlowEffect === 'none'
            ? tx.cashFlowEffect
            : undefined,
        dateLabel: tx.transactionDate,
        isoDate: tx.transactionDate,
        monthKey: monthKeyFromIsoDate(tx.transactionDate),
        landId: tx.landId ?? undefined,
        landName,
        cropCycleId: tx.cropCycleId ?? undefined,
        cycleLabel: cycleName ? `${landName}, ${cycleName}` : landName,
        categoryCode,
        methodLabel: methodInfo.label,
        methodTone: methodInfo.tone,
        iconKey: iconKeyFromCategoryCode(categoryCode, tx.type),
      };
    });

    const mappedDebts = debtRows.map((d) => ({
      id: d.clientId,
      clientId: d.clientId,
      serverId: d.id,
      type: d.type,
      kind:
        d.kind === 'cash_loan' || d.kind === 'credit_purchase' || d.kind === 'credit_sale'
          ? d.kind
          : d.type === 'payable'
            ? 'credit_purchase'
            : 'credit_sale',
      counterparty: d.counterpartyName,
      description: d.description,
      dueDateLabel: d.dueDate,
      dueDateIso: d.dueDate,
      status: d.status,
      urgency: 'normal' as const,
      dueBadgeText: d.status === 'paid' ? 'Lunas' : d.status === 'partial' ? 'Cicilan' : 'Belum Lunas',
      dueBadgeTone: d.status === 'paid' ? ('green' as const) : ('gold' as const),
      totalAmountIdr: d.totalAmountIdr,
      paidAmountIdr: d.paidAmountIdr,
      footnote: `Jatuh tempo ${d.dueDate}`,
    }));

    const mappedAssets = assetRows.map((a) => ({
      id: a.id,
      name: a.name,
      categoryLabel: a.category,
      yearLabel: a.acquiredYear ? `Tahun ${a.acquiredYear}` : 'Tercatat',
      valueIdr: a.estimatedValueIdr,
      iconKey: 'tractor' as const,
      tone: 'green' as const,
    }));

    return NextResponse.json({
      ok: true,
      userId: session.userId,
      mode: session.mode,
      serverHydrated: true,
      profile: mappedProfile,
      categories: categoryRows.length > 0 ? categoryRows : ACCOUNTING_CATEGORY_SEED,
      lands: mappedLands,
      cropCycles: mappedCycles,
      transactions: mappedTransactions,
      debts: mappedDebts,
      farmAssets: mappedAssets,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      userId: session.userId,
      mode: session.mode,
      serverHydrated: false,
      profile: fallbackProfile,
      categories: ACCOUNTING_CATEGORY_SEED,
      lands: [],
      cropCycles: [],
      transactions: [],
      debts: [],
      farmAssets: [],
    });
  }
}

function isIncomingNewer(incomingIso: string, existingUpdatedAt: Date | null | undefined): boolean {
  if (!existingUpdatedAt) return true;
  const incomingMs = Date.parse(incomingIso);
  if (!Number.isFinite(incomingMs)) return false;
  return incomingMs >= existingUpdatedAt.getTime();
}

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = syncBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Payload sinkronisasi tidak valid.' },
      { status: 400 }
    );
  }

  const batch = parsed.data;
  const db = getDb();

  // Multi-jury demo sandbox isolation (Opsi A): acknowledge locally without mutating shared DB demo rows
  if (session.isDemo || !db || session.mode !== 'supabase') {
    return NextResponse.json({
      ok: true,
      isolatedDemo: true,
      syncedAt: new Date().toISOString(),
      counts: {
        lands: batch.lands.length,
        cropCycles: batch.cropCycles.length,
        transactions: batch.transactions.length,
        debts: batch.debts.length,
        farmAssets: batch.farmAssets.length,
      },
    });
  }

  await db.insert(accountingCategories).values(ACCOUNTING_CATEGORY_SEED).onConflictDoNothing();
  const categoryRows = await db.select().from(accountingCategories);
  const categoryIdByCode = new Map(categoryRows.map((c) => [c.code, c.id]));
  const fallbackCategoryId =
    categoryIdByCode.get('OPEX_OTHER') ?? categoryRows[0]?.id ?? null;

  if (!fallbackCategoryId) {
    return NextResponse.json(
      { error: 'Kategori akuntansi belum tersedia. Jalankan db:seed terlebih dahulu.' },
      { status: 500 }
    );
  }

  const existingProfile = await db
    .select({ id: farmerProfiles.id })
    .from(farmerProfiles)
    .where(eq(farmerProfiles.id, session.userId))
    .limit(1);
  if (existingProfile.length === 0) {
    const meta = session.userMetadata ?? {};
    await db
      .insert(farmerProfiles)
      .values({
        id: session.userId,
        fullName: String(meta.full_name ?? EMPTY_PROFILE.fullName),
        phoneNumber: meta.phone_number ? String(meta.phone_number) : null,
        villageName: String(meta.village_name ?? EMPTY_PROFILE.villageName),
        districtName: String(meta.district_name ?? EMPTY_PROFILE.district),
        regencyName: String(meta.regency_name ?? EMPTY_PROFILE.regency),
        provinceName: String(meta.province_name ?? EMPTY_PROFILE.province),
        bmkgAdm4Code: String(meta.bmkg_adm4_code ?? EMPTY_PROFILE.adm4),
        primaryCommodity: String(meta.primary_commodity ?? EMPTY_PROFILE.commodity),
        isDemoAccount: session.isDemo,
      })
      .onConflictDoNothing();
  }

  let landUpserts = 0;
  let cycleUpserts = 0;
  let txUpserts = 0;
  let debtUpserts = 0;
  let assetUpserts = 0;

  for (const land of batch.lands) {
    const existing = await db
      .select({ id: lands.id, userId: lands.userId, updatedAt: lands.updatedAt })
      .from(lands)
      .where(eq(lands.id, land.id))
      .limit(1);

    const updatedAt = new Date(land.updatedAt);
    const deletedAt = land.deletedAt ? new Date(land.deletedAt) : null;

    if (existing[0]) {
      if (existing[0].userId !== session.userId) continue;
      if (!isIncomingNewer(land.updatedAt, existing[0].updatedAt)) continue;
      await db
        .update(lands)
        .set({
          name: land.name,
          areaSqm: land.areaSqm,
          ownershipType: land.ownershipType,
          locationNote: land.locationNote ?? null,
          updatedAt,
          deletedAt,
        })
        .where(and(eq(lands.id, land.id), eq(lands.userId, session.userId)));
    } else {
      await db.insert(lands).values({
        id: land.id,
        userId: session.userId,
        name: land.name,
        areaSqm: land.areaSqm,
        ownershipType: land.ownershipType,
        locationNote: land.locationNote ?? null,
        updatedAt,
        deletedAt,
      });
    }
    landUpserts += 1;
  }

  for (const cycle of batch.cropCycles) {
    const ownLand = await db
      .select({ id: lands.id })
      .from(lands)
      .where(and(eq(lands.id, cycle.landId), eq(lands.userId, session.userId)))
      .limit(1);
    if (!ownLand[0]) continue;

    const existing = await db
      .select({ id: cropCycles.id, userId: cropCycles.userId, updatedAt: cropCycles.updatedAt })
      .from(cropCycles)
      .where(eq(cropCycles.id, cycle.id))
      .limit(1);

    const updatedAt = new Date(cycle.updatedAt);
    const deletedAt = cycle.deletedAt ? new Date(cycle.deletedAt) : null;

    if (existing[0]) {
      if (existing[0].userId !== session.userId) continue;
      if (!isIncomingNewer(cycle.updatedAt, existing[0].updatedAt)) continue;
      await db
        .update(cropCycles)
        .set({
          landId: cycle.landId,
          name: cycle.name,
          commodityCode: cycle.commodityCode,
          startDate: cycle.startDate,
          expectedHarvestDate: cycle.expectedHarvestDate ?? null,
          actualHarvestDate: cycle.actualHarvestDate ?? null,
          estimatedHarvestKg:
            cycle.estimatedHarvestKg != null ? String(cycle.estimatedHarvestKg) : null,
          actualHarvestKg: cycle.actualHarvestKg != null ? String(cycle.actualHarvestKg) : null,
          status: cycle.status,
          updatedAt,
          deletedAt,
        })
        .where(and(eq(cropCycles.id, cycle.id), eq(cropCycles.userId, session.userId)));
    } else {
      await db.insert(cropCycles).values({
        id: cycle.id,
        userId: session.userId,
        landId: cycle.landId,
        name: cycle.name,
        commodityCode: cycle.commodityCode,
        startDate: cycle.startDate,
        expectedHarvestDate: cycle.expectedHarvestDate ?? null,
        actualHarvestDate: cycle.actualHarvestDate ?? null,
        estimatedHarvestKg:
          cycle.estimatedHarvestKg != null ? String(cycle.estimatedHarvestKg) : null,
        actualHarvestKg: cycle.actualHarvestKg != null ? String(cycle.actualHarvestKg) : null,
        status: cycle.status,
        updatedAt,
        deletedAt,
      });
    }
    cycleUpserts += 1;
  }

  for (const tx of batch.transactions) {
    const categoryId = categoryIdByCode.get(tx.categoryCode) ?? fallbackCategoryId;
    const existing = await db
      .select({ id: transactions.id, updatedAt: transactions.updatedAt })
      .from(transactions)
      .where(and(eq(transactions.userId, session.userId), eq(transactions.clientId, tx.clientId)))
      .limit(1);

    const updatedAt = new Date(tx.updatedAt);
    const deletedAt = tx.deletedAt ? new Date(tx.deletedAt) : null;

    if (existing[0]) {
      if (!isIncomingNewer(tx.updatedAt, existing[0].updatedAt)) continue;
      await db
        .update(transactions)
        .set({
          categoryId,
          landId: tx.landId ?? null,
          cropCycleId: tx.cropCycleId ?? null,
          type: tx.type,
          cashFlowEffect: tx.cashFlowEffect ?? null,
          amountIdr: tx.amountIdr,
          quantity: tx.quantity != null ? String(tx.quantity) : null,
          unit: tx.unit ?? null,
          description: tx.description,
          transactionDate: tx.transactionDate,
          inputMethod: tx.inputMethod,
          receiptImageUrl: tx.receiptImageUrl ?? null,
          aiConfidenceScore:
            tx.aiConfidenceScore != null ? tx.aiConfidenceScore.toFixed(2) : null,
          updatedAt,
          deletedAt,
        })
        .where(eq(transactions.id, existing[0].id));
    } else {
      await db.insert(transactions).values({
        clientId: tx.clientId,
        userId: session.userId,
        categoryId,
        landId: tx.landId ?? null,
        cropCycleId: tx.cropCycleId ?? null,
        type: tx.type,
        cashFlowEffect: tx.cashFlowEffect ?? null,
        amountIdr: tx.amountIdr,
        quantity: tx.quantity != null ? String(tx.quantity) : null,
        unit: tx.unit ?? null,
        description: tx.description,
        transactionDate: tx.transactionDate,
        inputMethod: tx.inputMethod,
        receiptImageUrl: tx.receiptImageUrl ?? null,
        aiConfidenceScore:
          tx.aiConfidenceScore != null ? tx.aiConfidenceScore.toFixed(2) : null,
        updatedAt,
        deletedAt,
      });
    }
    txUpserts += 1;
  }

  for (const debt of batch.debts) {
    const existing = await db
      .select({ id: debts.id, updatedAt: debts.updatedAt })
      .from(debts)
      .where(and(eq(debts.userId, session.userId), eq(debts.clientId, debt.clientId)))
      .limit(1);

    const updatedAt = new Date(debt.updatedAt);
    const deletedAt = debt.deletedAt ? new Date(debt.deletedAt) : null;

    if (existing[0]) {
      if (!isIncomingNewer(debt.updatedAt, existing[0].updatedAt)) continue;
      await db
        .update(debts)
        .set({
          cropCycleId: debt.cropCycleId ?? null,
          type: debt.type,
          kind: debt.kind ?? (debt.type === 'payable' ? 'credit_purchase' : 'credit_sale'),
          counterpartyName: debt.counterpartyName,
          description: debt.description,
          totalAmountIdr: debt.totalAmountIdr,
          paidAmountIdr: debt.paidAmountIdr,
          dueDate: debt.dueDate,
          status: debt.status,
          updatedAt,
          deletedAt,
        })
        .where(eq(debts.id, existing[0].id));
    } else {
      await db.insert(debts).values({
        clientId: debt.clientId,
        userId: session.userId,
        cropCycleId: debt.cropCycleId ?? null,
        type: debt.type,
        kind: debt.kind ?? (debt.type === 'payable' ? 'credit_purchase' : 'credit_sale'),
        counterpartyName: debt.counterpartyName,
        description: debt.description,
        totalAmountIdr: debt.totalAmountIdr,
        paidAmountIdr: debt.paidAmountIdr,
        dueDate: debt.dueDate,
        status: debt.status,
        updatedAt,
        deletedAt,
      });
    }
    debtUpserts += 1;
  }

  for (const asset of batch.farmAssets) {
    const existing = await db
      .select({ id: farmAssets.id, userId: farmAssets.userId, updatedAt: farmAssets.updatedAt })
      .from(farmAssets)
      .where(eq(farmAssets.id, asset.id))
      .limit(1);

    const updatedAt = new Date(asset.updatedAt);
    const deletedAt = asset.deletedAt ? new Date(asset.deletedAt) : null;

    if (existing[0]) {
      if (existing[0].userId !== session.userId) continue;
      if (!isIncomingNewer(asset.updatedAt, existing[0].updatedAt)) continue;
      await db
        .update(farmAssets)
        .set({
          name: asset.name,
          category: asset.category,
          estimatedValueIdr: asset.estimatedValueIdr,
          acquiredYear: asset.acquiredYear ?? null,
          updatedAt,
          deletedAt,
        })
        .where(and(eq(farmAssets.id, asset.id), eq(farmAssets.userId, session.userId)));
    } else {
      await db.insert(farmAssets).values({
        id: asset.id,
        userId: session.userId,
        name: asset.name,
        category: asset.category,
        estimatedValueIdr: asset.estimatedValueIdr,
        acquiredYear: asset.acquiredYear ?? null,
        updatedAt,
        deletedAt,
      });
    }
    assetUpserts += 1;
  }

  return NextResponse.json({
    ok: true,
    isolatedDemo: false,
    syncedAt: new Date().toISOString(),
    counts: {
      lands: landUpserts,
      cropCycles: cycleUpserts,
      transactions: txUpserts,
      debts: debtUpserts,
      farmAssets: assetUpserts,
    },
  });
}
