export interface LedgerTransaction {
  type: 'income' | 'expense';
  amountIdr: number;
  transactionDate: string; // YYYY-MM-DD
  categoryCode?: string;
  cashFlowEffect?: 'in' | 'out' | 'none';
}

export type HealthTone = 'good' | 'warn' | 'alert' | 'neutral';

export interface FarmHealthInput {
  transactions: LedgerTransaction[];
  activeDebtIdr: number;
  overdueDebtCount?: number;
  receivableIdr?: number;
  cashBalanceIdr?: number;
  activeCycleCostIdr?: number;
  activeCycleCount?: number;
  totalAssetsIdr: number;
}

export interface FarmHealthSummary {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netProfitIdr: number;
  totalCashInIdr: number;
  totalCashOutIdr: number;
  financingInIdr: number;
  financingOutIdr: number;
  temporaryCapitalIdr: number;
  profitStatus: 'untung' | 'impas' | 'rugi' | 'masa_tanam' | 'belum_ada_data';
  profitStatusLabel: string;
  profitTone: HealthTone;
  profitSummary: string;
  expenseRatioPct: number | null;
  expenseRatioLabel: string;
  expenseRatioTone: HealthTone;
  debtBurdenStatus: 'aman' | 'waspada' | 'berat';
  debtBurdenLabel: string;
  debtBurdenTone: HealthTone;
  debtBurdenNote: string;
  overdueDebtCount: number;
  netCashIdr: number;
  receivableIdr: number;
  activeDebtIdr: number;
  totalAssetsIdr: number;
  activeDaysCount: number;
  consistencyNote: string;
  actionTips: string[];
}

export function isProfitLossTransaction(
  tx: Pick<LedgerTransaction, 'type' | 'categoryCode'>
): boolean {
  if (tx.categoryCode === 'DEBT_PAYMENT') return tx.type === 'income';
  if (tx.categoryCode === 'DEBT_PROCEEDS' || tx.categoryCode === 'RECEIVABLE_COLLECTION') {
    return false;
  }
  return true;
}

export function getCashFlowDirection(
  tx: Pick<LedgerTransaction, 'type' | 'cashFlowEffect'>
): 'in' | 'out' | 'none' {
  if (tx.cashFlowEffect) return tx.cashFlowEffect;
  return tx.type === 'income' ? 'in' : 'out';
}

function summarizeProfit(
  totalIncomeIdr: number,
  totalExpenseIdr: number,
  temporaryCapitalIdr: number,
  activeCycleCount: number
): Pick<
  FarmHealthSummary,
  'netProfitIdr' | 'profitStatus' | 'profitStatusLabel' | 'profitTone' | 'profitSummary'
> {
  const netProfitIdr = totalIncomeIdr - totalExpenseIdr;

  if (activeCycleCount > 0 && totalIncomeIdr === 0) {
    return {
      netProfitIdr,
      profitStatus: 'masa_tanam',
      profitStatusLabel: 'Masa Tanam',
      profitTone: 'warn',
      profitSummary: `Siklus tanam masih berjalan. Modal sementara Rp ${temporaryCapitalIdr.toLocaleString('id-ID')} dicatat sampai hasil panen masuk.`,
    };
  }

  if (totalIncomeIdr === 0 && totalExpenseIdr === 0) {
    return {
      netProfitIdr: 0,
      profitStatus: 'belum_ada_data',
      profitStatusLabel: 'Belum Ada Data',
      profitTone: 'neutral',
      profitSummary: 'Belum ada pemasukan atau pengeluaran yang tercatat pada periode ini.',
    };
  }

  if (netProfitIdr > 0) {
    const marginPct = totalIncomeIdr > 0 ? Math.round((netProfitIdr / totalIncomeIdr) * 100) : 0;
    return {
      netProfitIdr,
      profitStatus: 'untung',
      profitStatusLabel: 'Untung Bersih',
      profitTone: 'good',
      profitSummary: `Pemasukan lebih besar dari biaya dengan sisa margin ${marginPct}% dari total hasil jual.`,
    };
  }

  if (netProfitIdr === 0) {
    return {
      netProfitIdr: 0,
      profitStatus: 'impas',
      profitStatusLabel: 'Impas (Balik Modal)',
      profitTone: 'warn',
      profitSummary: 'Pemasukan dan pengeluaran masih seimbang. Pantau biaya agar panen berikutnya surplus.',
    };
  }

  return {
    netProfitIdr,
    profitStatus: 'rugi',
    profitStatusLabel: 'Defisit / Rugi',
    profitTone: 'alert',
    profitSummary:
      totalIncomeIdr === 0
        ? 'Sudah ada pengeluaran modal tanam, sedangkan hasil panen atau penjualan belum masuk.'
        : 'Biaya usaha pada periode ini melebihi pemasukan yang tercatat.',
  };
}

function summarizeExpenseRatio(
  totalIncomeIdr: number,
  totalExpenseIdr: number
): Pick<FarmHealthSummary, 'expenseRatioPct' | 'expenseRatioLabel' | 'expenseRatioTone'> {
  if (totalIncomeIdr === 0 && totalExpenseIdr === 0) {
    return {
      expenseRatioPct: null,
      expenseRatioLabel: 'Belum ada catatan biaya dan pemasukan',
      expenseRatioTone: 'neutral',
    };
  }

  if (totalIncomeIdr === 0) {
    return {
      expenseRatioPct: null,
      expenseRatioLabel: 'Modal keluar berjalan, pemasukan panen belum masuk',
      expenseRatioTone: 'warn',
    };
  }

  const pct = Math.round((totalExpenseIdr / totalIncomeIdr) * 100);
  if (pct <= 70) {
    return {
      expenseRatioPct: pct,
      expenseRatioLabel: `Sehat (${pct}% dari pemasukan habis untuk biaya)`,
      expenseRatioTone: 'good',
    };
  }
  if (pct <= 95) {
    return {
      expenseRatioPct: pct,
      expenseRatioLabel: `Ketat (${pct}% dari pemasukan terserap biaya)`,
      expenseRatioTone: 'warn',
    };
  }
  return {
    expenseRatioPct: pct,
    expenseRatioLabel: `Besar (${pct}% biaya dibanding pemasukan)`,
    expenseRatioTone: 'alert',
  };
}

function summarizeDebtBurden(params: {
  activeDebtIdr: number;
  overdueDebtCount: number;
  netCashIdr: number;
  totalIncomeIdr: number;
  totalAssetsIdr: number;
}): Pick<
  FarmHealthSummary,
  'debtBurdenStatus' | 'debtBurdenLabel' | 'debtBurdenTone' | 'debtBurdenNote'
> {
  const { activeDebtIdr, overdueDebtCount, netCashIdr, totalIncomeIdr, totalAssetsIdr } = params;

  if (activeDebtIdr <= 0) {
    return {
      debtBurdenStatus: 'aman',
      debtBurdenLabel: 'Bebas Kasbon',
      debtBurdenTone: 'good',
      debtBurdenNote: 'Tidak ada utang usaha aktif yang membebani arus kas saat ini.',
    };
  }

  const assetAndCashBuffer = Math.max(0, netCashIdr) + Math.max(0, totalAssetsIdr);
  const debtExceedsIncome = totalIncomeIdr > 0 && activeDebtIdr > totalIncomeIdr * 0.6;
  const debtExceedsBuffer = assetAndCashBuffer > 0 ? activeDebtIdr > assetAndCashBuffer * 0.5 : activeDebtIdr > 0;

  if (overdueDebtCount > 0 || (debtExceedsIncome && debtExceedsBuffer)) {
    return {
      debtBurdenStatus: 'berat',
      debtBurdenLabel: overdueDebtCount > 0 ? `${overdueDebtCount} Kasbon Lewat Tempo` : 'Beban Kasbon Tinggi',
      debtBurdenTone: 'alert',
      debtBurdenNote:
        overdueDebtCount > 0
          ? `Ada ${overdueDebtCount} kasbon melewati jatuh tempo. Prioritaskan pelunasan dari hasil panen terdekat.`
          : 'Nilai kasbon aktif cukup besar dibanding pemasukan dan cadangan aset. Tahan pengambilan utang baru.',
    };
  }

  if (debtExceedsIncome || (netCashIdr > 0 && activeDebtIdr > netCashIdr) || totalIncomeIdr === 0) {
    return {
      debtBurdenStatus: 'waspada',
      debtBurdenLabel: 'Perlu Dipantau',
      debtBurdenTone: 'warn',
      debtBurdenNote:
        'Total kasbon masih perlu dicadangkan dari penjualan panen berikutnya agar kas tidak tertekan.',
    };
  }

  return {
    debtBurdenStatus: 'aman',
    debtBurdenLabel: 'Terkendali',
    debtBurdenTone: 'good',
    debtBurdenNote: 'Saldo kas dan skala usaha masih memadai untuk menutup kewajiban kasbon berjalan.',
  };
}

export function evaluateFarmHealth(input: FarmHealthInput): FarmHealthSummary {
  const totalIncomeIdr = input.transactions
    .filter((t) => isProfitLossTransaction(t) && t.type === 'income')
    .reduce((acc, t) => acc + t.amountIdr, 0);
  const totalExpenseIdr = input.transactions
    .filter((t) => isProfitLossTransaction(t) && t.type === 'expense')
    .reduce((acc, t) => acc + t.amountIdr, 0);

  let totalCashInIdr = 0;
  let totalCashOutIdr = 0;
  let financingInIdr = 0;
  let financingOutIdr = 0;
  for (const tx of input.transactions) {
    const direction = getCashFlowDirection(tx);
    if (direction === 'in') totalCashInIdr += tx.amountIdr;
    if (direction === 'out') totalCashOutIdr += tx.amountIdr;
    if (tx.categoryCode === 'DEBT_PROCEEDS' && direction === 'in') financingInIdr += tx.amountIdr;
    if (
      tx.categoryCode === 'DEBT_PAYMENT' &&
      tx.type === 'expense' &&
      direction === 'out'
    ) {
      financingOutIdr += tx.amountIdr;
    }
  }

  const activeCycleCount = Math.max(0, input.activeCycleCount ?? 0);
  const temporaryCapitalIdr = Math.max(
    0,
    input.activeCycleCostIdr ?? (activeCycleCount > 0 ? totalExpenseIdr : 0)
  );
  const profit = summarizeProfit(
    totalIncomeIdr,
    totalExpenseIdr,
    temporaryCapitalIdr,
    activeCycleCount
  );
  const expense = summarizeExpenseRatio(totalIncomeIdr, totalExpenseIdr);
  const netCashIdr = input.cashBalanceIdr ?? totalCashInIdr - totalCashOutIdr;
  const receivableIdr = Math.max(0, input.receivableIdr ?? 0);
  const activeDebtIdr = Math.max(0, input.activeDebtIdr);
  const overdueDebtCount = Math.max(0, input.overdueDebtCount ?? 0);
  const totalAssetsIdr = Math.max(0, input.totalAssetsIdr);

  const debt = summarizeDebtBurden({
    activeDebtIdr,
    overdueDebtCount,
    netCashIdr,
    totalIncomeIdr,
    totalAssetsIdr,
  });

  const activeDaysCount = new Set(input.transactions.map((t) => t.transactionDate)).size;
  const consistencyNote =
    activeDaysCount === 0
      ? 'Belum ada hari transaksi tercatat pada periode ini.'
      : activeDaysCount >= 12
        ? `Rutin mencatat di ${activeDaysCount} tanggal berbeda, sehingga evaluasi modal lebih akurat.`
        : `Tercatat di ${activeDaysCount} tanggal berbeda. Semakin rutin mencatat pengeluaran kecil, semakin presisi hitungan HPP.`;

  const actionTips: string[] = [];
  if (overdueDebtCount > 0) {
    actionTips.push(`Segera selesaikan atau jadwalkan ulang ${overdueDebtCount} kasbon yang sudah lewat jatuh tempo.`);
  }
  if (expense.expenseRatioPct !== null && expense.expenseRatioPct > 85) {
    actionTips.push('Biaya sudah menyerap lebih dari 85% pemasukan; periksa pos pupuk, upah, atau pakan paling boros.');
  }
  if (receivableIdr > 0) {
    actionTips.push('Ada piutang pembeli yang belum cair; pantau tanggal tagih agar kas usaha tetap lancar.');
  }
  if (totalAssetsIdr === 0) {
    actionTips.push('Tambahkan daftar alat dan modal usaha di halaman Kasbon & Aset agar neraca usaha tercatat utuh.');
  }
  if (actionTips.length === 0) {
    actionTips.push('Pertahankan pencatatan setiap pemasukan dan pengeluaran harian untuk membandingkan untung antar musim.');
  }

  return {
    totalIncomeIdr,
    totalExpenseIdr,
    totalCashInIdr,
    totalCashOutIdr,
    financingInIdr,
    financingOutIdr,
    temporaryCapitalIdr,
    ...profit,
    ...expense,
    ...debt,
    overdueDebtCount,
    netCashIdr,
    receivableIdr,
    activeDebtIdr,
    totalAssetsIdr,
    activeDaysCount,
    consistencyNote,
    actionTips,
  };
}
