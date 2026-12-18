import React from 'react';
import { NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { FarmReportDocument } from '@/components/pdf/FarmReportDocument';
import { evaluateFarmHealth, type LedgerTransaction } from '@/lib/accounting/engine';
import { getSessionContext } from '@/lib/supabase/server';
import { farmReportPdfSchema } from '@/lib/validators/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const parsed = farmReportPdfSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Data laporan belum lengkap atau format tidak sesuai.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Build synthetic period totals per monthly bucket so totals match the preview table accurately
  const txs: LedgerTransaction[] = [];
  data.monthlyRows.forEach((row, index) => {
    const day = String((index % 28) + 1).padStart(2, '0');
    const fakeDate = `2026-01-${day}`;
    if (row.incomeIdr > 0) {
      txs.push({ type: 'income', amountIdr: row.incomeIdr, transactionDate: fakeDate });
    }
    if (row.expenseIdr > 0) {
      txs.push({ type: 'expense', amountIdr: row.expenseIdr, transactionDate: fakeDate });
    }
  });

  const computedHealth = evaluateFarmHealth({
    transactions: txs,
    activeDebtIdr: data.activeDebtIdr,
    overdueDebtCount: data.overdueDebtCount,
    receivableIdr: data.receivableIdr,
    totalAssetsIdr: data.totalAssetsIdr,
  });

  const health = {
    ...computedHealth,
    activeDaysCount: data.activeDaysCount,
  };

  try {
    const docElement = React.createElement(FarmReportDocument, {
      report: data,
      health,
    }) as React.ReactElement<React.ComponentProps<typeof FarmReportDocument>>;

    const buffer = await renderToBuffer(
      docElement as unknown as Parameters<typeof renderToBuffer>[0]
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="Laporan-Usaha-UMKM-Sakti.pdf"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Failed to render UMKM PDF:', error);
    return NextResponse.json(
      { error: 'Gagal menyusun PDF laporan usaha di server.' },
      { status: 500 }
    );
  }
}
