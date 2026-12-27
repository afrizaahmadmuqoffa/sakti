import { z } from 'zod';

export const PHONE_E164_REGEX = /^\+62[0-9]{8,13}$/;
export const ADM4_REGEX = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;

export function normalizePhoneToE164(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+62\d{8,13}$/.test(digits)) return digits;
  if (/^62\d{8,13}$/.test(digits)) return `+${digits}`;
  if (/^08\d{7,12}$/.test(digits)) return `+62${digits.slice(1)}`;
  return null;
}

export function identifierToAuthEmail(identifier: string): {
  email: string;
  normalizedPhone: string | null;
} {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return { email: trimmed.toLowerCase(), normalizedPhone: null };
  }
  const phone = normalizePhoneToE164(trimmed);
  if (phone) {
    // Map phone numbers into a deterministic synthetic email for Supabase Email+Password auth
    const numeric = phone.replace('+', '');
    return { email: `${numeric}@phone.saktitani.id`, normalizedPhone: phone };
  }
  return { email: trimmed.toLowerCase(), normalizedPhone: null };
}

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email atau nomor HP wajib diisi.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  contact: z.string().trim().min(5, 'Nomor HP atau email wajib diisi.'),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
      message: 'Kata sandi harus kombinasi huruf dan angka.',
    }),
  provinceName: z.string().trim().min(2),
  regencyName: z.string().trim().min(2),
  districtName: z.string().trim().min(2),
  villageName: z.string().trim().min(2),
  bmkgAdm4Code: z.string().regex(ADM4_REGEX, 'Kode wilayah ADM4 tidak valid.'),
  primaryCommodity: z.string().trim().min(2).max(80),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phoneNumber: z.string().trim().min(6).max(25).optional(),
  primaryCommodity: z.string().trim().min(2).max(80),
  provinceName: z.string().trim().min(2),
  regencyName: z.string().trim().min(2),
  districtName: z.string().trim().min(2),
  villageName: z.string().trim().min(2),
  bmkgAdm4Code: z.string().regex(ADM4_REGEX, 'Kode wilayah ADM4 harus format xx.xx.xx.xxxx.'),
});

export const ACCOUNTING_CODES = [
  'REVENUE_HARVEST',
  'REVENUE_OTHER',
  'COGS_SEED',
  'COGS_FERTILIZER',
  'COGS_PESTICIDE',
  'COGS_LABOR',
  'OPEX_RENT',
  'OPEX_TRANSPORT',
  'OPEX_OTHER',
  'DEBT_PAYMENT',
  'DEBT_PROCEEDS',
  'RECEIVABLE_COLLECTION',
  'ASSET_PURCHASE',
] as const;

export const aiExtractedTransactionSchema = z.object({
  type: z.enum(['income', 'expense', 'debt']),
  amountIdr: z.number().int().positive().max(10_000_000_000),
  categoryCode: z.enum(ACCOUNTING_CODES),
  description: z.string().trim().min(2).max(240),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.number().positive().max(1_000_000).nullable().optional(),
  unit: z.enum(['kg', 'sak', 'liter', 'hari_kerja', 'unit']).nullable().optional(),
  landHint: z.string().trim().max(100).nullable().optional(),
  counterpartyName: z.string().trim().max(120).nullable().optional(),
  confidenceScore: z.number().min(0).max(1),
  transcript: z.string().trim().max(1000).nullable().optional(),
});

export type AiExtractedTransaction = z.infer<typeof aiExtractedTransactionSchema>;

export const syncTransactionSchema = z.object({
  clientId: z.string().uuid(),
  categoryCode: z.enum(ACCOUNTING_CODES),
  cashFlowEffect: z.enum(['in', 'out', 'none']).optional(),
  landId: z.string().uuid().nullable().optional(),
  cropCycleId: z.string().uuid().nullable().optional(),
  type: z.enum(['income', 'expense']),
  amountIdr: z.number().int().positive().max(10_000_000_000),
  quantity: z.number().positive().nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  description: z.string().trim().min(1).max(300),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inputMethod: z.enum(['manual', 'photo_ai', 'voice_ai', 'debt_settlement']).default('manual'),
  receiptImageUrl: z.string().max(500).nullable().optional(),
  aiConfidenceScore: z.number().min(0).max(1).nullable().optional(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export const syncDebtSchema = z.object({
  clientId: z.string().uuid(),
  cropCycleId: z.string().uuid().nullable().optional(),
  type: z.enum(['payable', 'receivable']),
  kind: z.enum(['cash_loan', 'credit_purchase', 'credit_sale']).optional(),
  counterpartyName: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(300),
  totalAmountIdr: z.number().int().positive().max(10_000_000_000),
  paidAmountIdr: z.number().int().min(0).max(10_000_000_000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['unpaid', 'partial', 'paid']),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export const syncLandSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  areaSqm: z.number().int().positive().max(100_000_000),
  ownershipType: z.enum(['owned', 'rented', 'profit_sharing']),
  locationNote: z.string().max(200).nullable().optional(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export const syncCycleSchema = z.object({
  id: z.string().uuid(),
  landId: z.string().uuid(),
  name: z.string().trim().min(1).max(150),
  commodityCode: z.string().trim().min(1).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expectedHarvestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  actualHarvestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  estimatedHarvestKg: z.number().positive().nullable().optional(),
  actualHarvestKg: z.number().positive().nullable().optional(),
  status: z.enum(['active', 'harvested', 'failed']),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export const syncAssetSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(150),
  category: z.enum(['equipment', 'land', 'livestock', 'initial_capital', 'other']),
  estimatedValueIdr: z.number().int().positive().max(100_000_000_000),
  acquiredYear: z.number().int().min(1950).max(2100).nullable().optional(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export const syncBatchSchema = z.object({
  lands: z.array(syncLandSchema).max(50).optional().default([]),
  cropCycles: z.array(syncCycleSchema).max(50).optional().default([]),
  transactions: z.array(syncTransactionSchema).max(200).optional().default([]),
  debts: z.array(syncDebtSchema).max(100).optional().default([]),
  farmAssets: z.array(syncAssetSchema).max(50).optional().default([]),
});

export const farmReportPdfSchema = z.object({
  ownerName: z.string().trim().min(1).max(160),
  locationLabel: z.string().trim().min(1).max(160),
  landScopeLabel: z.string().trim().min(1).max(160),
  periodLabel: z.string().trim().min(1).max(120),
  printedAtLabel: z.string().trim().min(1).max(60),
  monthlyRows: z
    .array(
      z.object({
        month: z.string().trim().min(1).max(40),
        incomeIdr: z.number().int().min(0),
        expenseIdr: z.number().int().min(0),
        cashInIdr: z.number().int().min(0).default(0),
        cashOutIdr: z.number().int().min(0).default(0),
      })
    )
    .max(24),
  activeDebtIdr: z.number().int().min(0),
  overdueDebtCount: z.number().int().min(0).default(0),
  receivableIdr: z.number().int().min(0).default(0),
  cashBalanceIdr: z.number().int().optional(),
  activeCycleCostIdr: z.number().int().min(0).default(0),
  activeCycleCount: z.number().int().min(0).default(0),
  totalAssetsIdr: z.number().int().min(0),
  activeDaysCount: z.number().int().min(0).default(0),
  cyclesCount: z.number().int().min(0).default(0),
  notes: z.string().trim().max(400).optional(),
});

export const aiRecommendationInputSchema = z.object({
  profile: z.object({
    fullName: z.string().trim().min(1).max(120),
    commodity: z.string().trim().min(1).max(80),
    province: z.string().trim().min(1).max(80),
    regency: z.string().trim().min(1).max(80),
    villageName: z.string().trim().min(1).max(100),
  }),
  summary: z.object({
    totalIncomeIdr: z.number().int().min(0),
    totalExpenseIdr: z.number().int().min(0),
    netProfitIdr: z.number().int(),
    expenseRatioPct: z.number().int().min(0).nullable(),
    profitStatusLabel: z.string().trim().min(1).max(60),
    netCashIdr: z.number().int().optional(),
    temporaryCapitalIdr: z.number().int().min(0).optional(),
    activeDaysCount: z.number().int().min(0),
    totalAssetsIdr: z.number().int().min(0),
    txCount: z.number().int().min(0),
  }),
  topExpenses: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        amountIdr: z.number().int().min(0),
      })
    )
    .max(5)
    .default([]),
  cycles: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        landName: z.string().trim().min(1).max(100),
        status: z.enum(['active', 'harvested']),
        totalCostIdr: z.number().int().min(0),
        revenueIdr: z.number().int().min(0),
        weightKg: z.number().positive().nullable(),
        hppPerKg: z.number().int().min(0).nullable(),
        safeSellPrice: z.number().int().min(0).nullable(),
      })
    )
    .max(6)
    .default([]),
  debts: z
    .array(
      z.object({
        type: z.enum(['payable', 'receivable']),
        counterparty: z.string().trim().min(1).max(100),
        remainingIdr: z.number().int().min(0),
        dueDateLabel: z.string().trim().max(40),
        urgency: z.enum(['urgent', 'normal', 'overdue']),
      })
    )
    .max(8)
    .default([]),
  weather: z
    .object({
      condition: z.string().trim().max(80),
      tempC: z.number(),
      adviceTitle: z.string().trim().max(120),
      adviceBody: z.string().trim().max(240),
      nextRainLabel: z.string().trim().max(80).nullable().optional(),
    })
    .nullable()
    .optional(),
});

export type AiRecommendationInput = z.infer<typeof aiRecommendationInputSchema>;

export const aiRecommendationOutputSchema = z.object({
  headline: z.string().trim().min(24).max(64).regex(/^[^\n]+$/),
  summary: z.string().trim().min(140).max(260).regex(/^[^\n]+$/),
  focusPoints: z
    .array(
      z
        .string()
        .trim()
        .min(35)
        .max(130)
        .regex(/^(Modal|Kas|Aksi): [^\n]+$/)
    )
    .length(3),
  priorityAction: z.object({
    label: z.string().trim().min(8).max(28),
    href: z.enum([
      '/app/catat',
      '/app/lahan',
      '/app/kasbon',
      '/app/pasar-cuaca',
      '/app/laporan',
      '/app/transaksi',
    ]),
  }),
  tone: z.enum(['healthy', 'watch', 'urgent']),
});

export type AiRecommendationOutput = z.infer<typeof aiRecommendationOutputSchema>;

export const aiWeatherAdviceInputSchema = z.object({
  adm4: z.string().trim().regex(ADM4_REGEX, 'Kode wilayah ADM4 tidak valid.'),
  commodity: z.string().trim().min(2).max(80),
  villageName: z.string().trim().min(2).max(120),
  regency: z.string().trim().min(2).max(120),
});

export type AiWeatherAdviceInput = z.infer<typeof aiWeatherAdviceInputSchema>;

export const aiWeatherAdviceOutputSchema = z.object({
  headline: z.string().trim().min(24).max(64).regex(/^[^\n]+$/),
  body: z.string().trim().min(70).max(220).regex(/^[^\n]+$/),
});

export type AiWeatherAdviceOutput = z.infer<typeof aiWeatherAdviceOutputSchema>;
