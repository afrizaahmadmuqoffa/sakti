import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateFarmHealth,
  getCashFlowDirection,
  isProfitLossTransaction,
} from './engine.ts';
import {
  buildDeterministicRecommendation,
  buildDeterministicWeatherAdvice,
  extractTransactionFromTranscript,
  generateOperationalRecommendation,
  generateWeatherAdvice,
  parseReceiptWithFallback,
  parseTranscriptDeterministic,
  parseVoiceWithFallback,
} from '../ai/router.ts';
import { detectAudioMagicBytes, detectImageMagicBytes } from '../security/magic-bytes.ts';
import {
  identifierToAuthEmail,
  registerSchema,
  type AiRecommendationInput,
  type AiRecommendationOutput,
  type AiWeatherAdviceOutput,
} from '../validators/schemas.ts';
import { buildFarmingAdvice, type WeatherResponsePayload } from '../weather/bmkg.ts';
import { resolveRegionHierarchy } from '../regions-server.ts';
import { parseBapanasPrices, resolveBapanasProvinceId } from '../prices/bapanas.ts';

function assertStrictRecommendation(data: AiRecommendationOutput) {
  assert.ok(data.headline.length >= 24 && data.headline.length <= 64);
  assert.ok(!data.headline.endsWith('.'));
  assert.ok(data.summary.length >= 140 && data.summary.length <= 260);
  assert.ok(!data.summary.includes('\n'));
  assert.equal(data.focusPoints.length, 3);
  const prefixes = ['Modal: ', 'Kas: ', 'Aksi: '];
  data.focusPoints.forEach((point, index) => {
    assert.ok(point.startsWith(prefixes[index]));
    assert.ok(point.length >= 35 && point.length <= 130);
    assert.ok(!point.includes('\n'));
  });
  assert.ok(data.priorityAction.label.length >= 8 && data.priorityAction.label.length <= 28);
}

test('evaluateFarmHealth summarizes profit, expense ratio, and debt burden for UMKM decisions', () => {
  const empty = evaluateFarmHealth({
    transactions: [],
    activeDebtIdr: 0,
    totalAssetsIdr: 0,
  });
  assert.equal(empty.profitStatus, 'belum_ada_data');
  assert.equal(empty.expenseRatioPct, null);
  assert.equal(empty.debtBurdenStatus, 'aman');

  const healthy = evaluateFarmHealth({
    transactions: [
      { type: 'income', amountIdr: 20_000_000, transactionDate: '2026-10-01' },
      { type: 'expense', amountIdr: 10_000_000, transactionDate: '2026-10-02' },
    ],
    activeDebtIdr: 1_000_000,
    overdueDebtCount: 0,
    receivableIdr: 0,
    totalAssetsIdr: 15_000_000,
  });
  assert.equal(healthy.profitStatus, 'untung');
  assert.equal(healthy.netProfitIdr, 10_000_000);
  assert.equal(healthy.expenseRatioPct, 50);
  assert.equal(healthy.expenseRatioTone, 'good');
  assert.equal(healthy.debtBurdenStatus, 'aman');
  assert.equal(healthy.activeDaysCount, 2);

  const stressed = evaluateFarmHealth({
    transactions: [
      { type: 'income', amountIdr: 5_000_000, transactionDate: '2026-11-01' },
      { type: 'expense', amountIdr: 6_500_000, transactionDate: '2026-11-02' },
    ],
    activeDebtIdr: 4_000_000,
    overdueDebtCount: 2,
    receivableIdr: 500_000,
    totalAssetsIdr: 2_000_000,
  });
  assert.equal(stressed.profitStatus, 'rugi');
  assert.equal(stressed.expenseRatioPct, 130);
  assert.equal(stressed.expenseRatioTone, 'alert');
  assert.equal(stressed.debtBurdenStatus, 'berat');
  assert.match(stressed.debtBurdenLabel, /2 Kasbon Lewat Tempo/);
  assert.ok(stressed.actionTips.some((tip) => tip.includes('jatuh tempo')));
});

test('evaluateFarmHealth separates financing and non-cash credit from profit and cash', () => {
  const txs = [
    {
      type: 'income' as const,
      amountIdr: 5_000_000,
      transactionDate: '2026-10-01',
      categoryCode: 'DEBT_PROCEEDS',
      cashFlowEffect: 'in' as const,
    },
    {
      type: 'expense' as const,
      amountIdr: 2_000_000,
      transactionDate: '2026-10-02',
      categoryCode: 'COGS_FERTILIZER',
      cashFlowEffect: 'none' as const,
    },
    {
      type: 'income' as const,
      amountIdr: 3_000_000,
      transactionDate: '2026-10-03',
      categoryCode: 'REVENUE_HARVEST',
      cashFlowEffect: 'none' as const,
    },
    {
      type: 'income' as const,
      amountIdr: 1_000_000,
      transactionDate: '2026-10-04',
      categoryCode: 'RECEIVABLE_COLLECTION',
      cashFlowEffect: 'in' as const,
    },
    {
      type: 'expense' as const,
      amountIdr: 500_000,
      transactionDate: '2026-10-05',
      categoryCode: 'DEBT_PAYMENT',
      cashFlowEffect: 'out' as const,
    },
  ];

  const health = evaluateFarmHealth({
    transactions: txs,
    activeDebtIdr: 0,
    totalAssetsIdr: 0,
  });

  assert.equal(health.totalIncomeIdr, 3_000_000);
  assert.equal(health.totalExpenseIdr, 2_000_000);
  assert.equal(health.netProfitIdr, 1_000_000);
  assert.equal(health.totalCashInIdr, 6_000_000);
  assert.equal(health.totalCashOutIdr, 500_000);
  assert.equal(health.financingInIdr, 5_000_000);
  assert.equal(health.financingOutIdr, 500_000);
  assert.equal(health.netCashIdr, 5_500_000);

  assert.equal(isProfitLossTransaction(txs[0]), false);
  assert.equal(isProfitLossTransaction(txs[1]), true);
  assert.equal(isProfitLossTransaction(txs[3]), false);
  assert.equal(isProfitLossTransaction(txs[4]), false);
  assert.equal(
    isProfitLossTransaction({ type: 'income', categoryCode: 'DEBT_PAYMENT' }),
    true
  );
  assert.equal(getCashFlowDirection(txs[1]), 'none');
  assert.equal(getCashFlowDirection({ type: 'income' }), 'in');
  assert.equal(getCashFlowDirection({ type: 'expense' }), 'out');
});

test('evaluateFarmHealth reports masa tanam with temporary capital for active cycles', () => {
  const health = evaluateFarmHealth({
    transactions: [
      { type: 'expense', amountIdr: 1_500_000, transactionDate: '2026-10-01' },
      {
        type: 'income',
        amountIdr: 2_000_000,
        transactionDate: '2026-10-02',
        categoryCode: 'DEBT_PROCEEDS',
        cashFlowEffect: 'in',
      },
    ],
    activeCycleCount: 1,
    activeCycleCostIdr: 1_500_000,
    activeDebtIdr: 0,
    totalAssetsIdr: 0,
  });

  assert.equal(health.profitStatus, 'masa_tanam');
  assert.equal(health.profitStatusLabel, 'Masa Tanam');
  assert.equal(health.profitTone, 'warn');
  assert.equal(health.temporaryCapitalIdr, 1_500_000);
  assert.equal(health.netCashIdr, 500_000);
  assert.match(health.profitSummary, /1\.500\.000/);
});

test('Magic-bytes detector rejects spoofed text files and detects JPEG/PNG/WebM', () => {
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const spoofedTxt = new TextEncoder().encode('hello not an image at all');
  const webmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81]);

  assert.equal(detectImageMagicBytes(jpegBytes), 'image/jpeg');
  assert.equal(detectImageMagicBytes(pngBytes), 'image/png');
  assert.equal(detectImageMagicBytes(spoofedTxt), null);
  assert.equal(detectAudioMagicBytes(webmBytes), 'audio/webm');
  assert.equal(detectAudioMagicBytes(spoofedTxt), null);
});

test('AI router falls back automatically on provider 503 failure', async () => {
  const receiptResult = await parseReceiptWithFallback(new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg', {
    runGemini: async () => {
      throw new Error('503 Service Unavailable');
    },
    runCloudflare: async () => ({
      type: 'expense',
      amountIdr: 360000,
      categoryCode: 'COGS_FERTILIZER',
      description: 'Pupuk Urea 3 Sak',
      transactionDate: '2026-12-13',
      confidenceScore: 0.91,
    }),
  });

  assert.equal(receiptResult.ok, true);
  assert.equal(receiptResult.provider, 'cloudflare-llama-3.2-11b-vision');
  assert.equal(receiptResult.errors.length, 1);

  const voiceManual = await parseVoiceWithFallback(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), 'audio/webm', {
    runCloudflareWhisper: async () => {
      throw new Error('503 Cloudflare down');
    },
    runGeminiAudio: async () => {
      throw new Error('429 Gemini quota');
    },
    runGroqWhisper: async () => {
      throw new Error('503 Groq down');
    },
  });

  assert.equal(voiceManual.ok, false);
  assert.equal(voiceManual.fallbackManual, true);
  assert.equal(voiceManual.provider, 'manual-fallback');

  const extracted = await extractTransactionFromTranscript(
    'Hari ini beli pupuk urea tiga sak harga tiga ratus enam puluh ribu di Toko Makmur buat sawah utara'
  );
  assert.ok(extracted);
  assert.equal(extracted.amountIdr, 360000);
  assert.equal(extracted.categoryCode, 'COGS_FERTILIZER');
  assert.equal(extracted.landHint, 'Sawah Utara');

  const p150 = parseTranscriptDeterministic('Beli pupuk urea 150 ribu buat sawah utara');
  assert.ok(p150);
  assert.equal(p150.amountIdr, 150_000);
  assert.equal(p150.categoryCode, 'COGS_FERTILIZER');
  assert.equal(p150.type, 'expense');

  const pJual = parseTranscriptDeterministic('Jual gabah 2 ton laku 12,5 juta');
  assert.ok(pJual);
  assert.equal(pJual.amountIdr, 12_500_000);
  assert.equal(pJual.quantity, 2000);
  assert.equal(pJual.unit, 'kg');
  assert.equal(pJual.type, 'income');

  const pKasbon = parseTranscriptDeterministic('Kasbon bibit padi 75 rb');
  assert.ok(pKasbon);
  assert.equal(pKasbon.amountIdr, 75_000);
  assert.equal(pKasbon.type, 'debt');
  assert.equal(pKasbon.categoryCode, 'COGS_SEED');

  const pNoAmount = parseTranscriptDeterministic('Beli pupuk di toko');
  assert.equal(pNoAmount, null);
});

test('Auth schemas map phone numbers cleanly and reject weak passwords', () => {
  const mapped = identifierToAuthEmail('081234567890');
  assert.equal(mapped.normalizedPhone, '+6281234567890');
  assert.equal(mapped.email, '6281234567890@phone.saktitani.id');

  const invalid = registerSchema.safeParse({
    fullName: 'Budi',
    contact: '081234567890',
    password: 'onlyletters',
    provinceName: 'Jawa Tengah',
    regencyName: 'Kab. Sragen',
    districtName: 'Kec. Karangmalang',
    villageName: 'Desa Karangmalang',
    bmkgAdm4Code: '33.14.09.2001',
    primaryCommodity: 'Padi IR64',
  });
  assert.equal(invalid.success, false);
});

test('BMKG farming advice generates actionable spraying warning before rain', () => {
  const advice = buildFarmingAdvice([
    { timeLabel: '09.00 WIB', tempC: 28, humidityPct: 72, condition: 'Cerah Berawan', isRain: false },
    { timeLabel: '15.00 WIB', tempC: 27, humidityPct: 89, condition: 'Hujan Sedang', isRain: true },
  ]);
  assert.ok(advice.adviceTitle.includes('12.00 WIB'));
  assert.ok(advice.adviceBody.includes('89%'));
});

test('Indonesia region hierarchy loads all 38 provinces and resolves ADM4 codes', async () => {
  const defaultLoc = await resolveRegionHierarchy({ adm4: '33.14.09.2001' });
  assert.equal(defaultLoc.provinces.length, 38);
  assert.equal(defaultLoc.provinceName, 'Jawa Tengah');
  assert.equal(defaultLoc.adm4, '33.14.09.2001');

  const acehLoc = await resolveRegionHierarchy({ provinceCode: '11' });
  assert.equal(acehLoc.provinceName, 'Aceh');
  assert.ok(/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(acehLoc.adm4));
});

test('Bapanas price parser handles province today, yesterday, and national fallback', () => {
  assert.equal(resolveBapanasProvinceId('Daerah Istimewa Yogyakarta'), 14);
  assert.equal(resolveBapanasProvinceId('Jawa Tengah'), 13);

  const parsed = parseBapanasPrices({
    provinceName: 'Jawa Tengah',
    todayIso: '2026-12-15',
    provinceItems: [
      { id: 2, today: 0, yesterday: 7100, yesterday_date: '14-12-2026' },
      { id: 4, today: 9167, yesterday: 9000, yesterday_date: '14-12-2026' },
      { id: 8, today: 0, yesterday: 0, yesterday_date: '14-12-2026' },
    ],
    nationalItems: [
      { id: 8, today: 0, yesterday: 10440, yesterday_date: '14-12-2026' },
    ],
  });

  const gkp = parsed.find((p) => p.commodityCode === 'gabah_gkp');
  const gkg = parsed.find((p) => p.commodityCode === 'gabah_gkg');
  const kedelai = parsed.find((p) => p.commodityCode === 'kedelai');

  assert.equal(gkp?.pricePerKgIdr, 7100);
  assert.equal(gkp?.recordedDate, '2026-12-14');
  assert.equal(gkg?.pricePerKgIdr, 9167);
  assert.equal(gkg?.previousPriceIdr, 9000);
  assert.equal(kedelai?.pricePerKgIdr, 10440);
  assert.equal(kedelai?.isFallbackData, false);
});

test('Operational AI recommendation handles empty onboarding, overdue debt, and fallback safely', async () => {
  const emptyRes = await generateOperationalRecommendation(
    {
      profile: {
        fullName: 'Budi',
        commodity: 'Padi IR64',
        province: 'Jawa Tengah',
        regency: 'Kab. Sragen',
        villageName: 'Desa Karangmalang',
      },
      summary: {
        totalIncomeIdr: 0,
        totalExpenseIdr: 0,
        netProfitIdr: 0,
        expenseRatioPct: null,
        profitStatusLabel: 'Belum Ada Data',
        activeDaysCount: 0,
        totalAssetsIdr: 0,
        txCount: 0,
      },
      topExpenses: [],
      cycles: [],
      debts: [],
      weather: null,
    },
    [{ commodityName: 'Gabah Kering Panen (GKP)', pricePerKgIdr: 6500, provinceName: 'Jawa Tengah' }]
  );
  assert.equal(emptyRes.provider, 'onboarding-local');
  assert.equal(emptyRes.data.priorityAction.href, '/app/lahan');
  assert.ok(emptyRes.data.focusPoints.some((p) => p.includes('6.500')));
  assertStrictRecommendation(emptyRes.data);

  const urgentFallback = await generateOperationalRecommendation(
    {
      profile: {
        fullName: 'Budi',
        commodity: 'Padi IR64',
        province: 'Jawa Tengah',
        regency: 'Kab. Sragen',
        villageName: 'Desa Karangmalang',
      },
      summary: {
        totalIncomeIdr: 12_000_000,
        totalExpenseIdr: 7_500_000,
        netProfitIdr: 4_500_000,
        expenseRatioPct: 63,
        profitStatusLabel: 'Untung Bersih',
        activeDaysCount: 8,
        totalAssetsIdr: 10_000_000,
        txCount: 10,
      },
      topExpenses: [{ label: 'Pupuk Urea & NPK', amountIdr: 3_200_000 }],
      cycles: [
        {
          name: 'Padi IR64 MT 1',
          landName: 'Sawah Utara',
          status: 'active',
          totalCostIdr: 4_850_000,
          revenueIdr: 0,
          weightKg: 1000,
          hppPerKg: 4850,
          safeSellPrice: 5578,
        },
      ],
      debts: [
        {
          type: 'payable',
          counterparty: 'Toko Tani Makmur',
          remainingIdr: 1_500_000,
          dueDateLabel: '10-12-2026',
          urgency: 'overdue',
        },
      ],
      weather: {
        condition: 'Hujan Ringan',
        tempC: 27,
        adviceTitle: 'Tunda penyemprotan sore ini',
        adviceBody: 'Berpotensi hujan pukul 15.00 WIB.',
        nextRainLabel: 'Hujan Ringan sekitar 15.00 WIB',
      },
    },
    [{ commodityName: 'Gabah Kering Panen (GKP)', pricePerKgIdr: 6500, provinceName: 'Jawa Tengah' }],
    {
      runGemini: async () => {
        throw new Error('503 simulated outage');
      },
    }
  );
  assert.equal(urgentFallback.provider, 'deterministic-fallback');
  assert.equal(urgentFallback.data.tone, 'urgent');
  assert.equal(urgentFallback.data.priorityAction.href, '/app/kasbon');
  assert.ok(urgentFallback.data.focusPoints.some((p) => p.includes('4.850')));
  assertStrictRecommendation(urgentFallback.data);

  const healthyDet = buildDeterministicRecommendation(
    {
      profile: {
        fullName: 'Siti',
        commodity: 'Cabai Merah',
        province: 'Jawa Timur',
        regency: 'Kab. Kediri',
        villageName: 'Desa Pare',
      },
      summary: {
        totalIncomeIdr: 15_000_000,
        totalExpenseIdr: 6_000_000,
        netProfitIdr: 9_000_000,
        expenseRatioPct: 40,
        profitStatusLabel: 'Untung Bersih',
        activeDaysCount: 12,
        totalAssetsIdr: 8_000_000,
        txCount: 14,
      },
      topExpenses: [{ label: 'Pupuk & Mulsa', amountIdr: 2_500_000 }],
      cycles: [],
      debts: [],
      weather: null,
    },
    [{ commodityName: 'Cabai Merah Keriting', pricePerKgIdr: 32000, provinceName: 'Jawa Timur' }]
  );
  assert.equal(healthyDet.tone, 'healthy');
  assert.ok(healthyDet.focusPoints.length >= 2);
  assertStrictRecommendation(healthyDet);

  const invalidGeminiInput: AiRecommendationInput = {
    profile: {
      fullName: 'Budi',
      commodity: 'Padi IR64',
      province: 'Jawa Tengah',
      regency: 'Kab. Sragen',
      villageName: 'Desa Karangmalang',
    },
    summary: {
      totalIncomeIdr: 1_000_000,
      totalExpenseIdr: 500_000,
      netProfitIdr: 500_000,
      expenseRatioPct: 50,
      profitStatusLabel: 'Untung Bersih',
      activeDaysCount: 1,
      totalAssetsIdr: 0,
      txCount: 2,
    },
    topExpenses: [],
    cycles: [],
    debts: [],
    weather: null,
  };
  const invalidGemini = await generateOperationalRecommendation(
    invalidGeminiInput,
    [],
    {
      runGemini: async () =>
        ({
          headline: 'Pendek',
          summary: 'Pendek',
          focusPoints: ['A', 'B'],
          priorityAction: { label: 'X', href: '/app/catat' },
          tone: 'healthy',
        }) as unknown as AiRecommendationOutput,
    }
  );
  assert.equal(invalidGemini.provider, 'deterministic-fallback');
  assertStrictRecommendation(invalidGemini.data);
});

test('deterministic recommendation treats masa tanam as watch, not rugi', () => {
  const result = buildDeterministicRecommendation(
    {
      profile: {
        fullName: 'Budi',
        commodity: 'Padi IR64',
        province: 'Jawa Tengah',
        regency: 'Kab. Sragen',
        villageName: 'Desa Karangmalang',
      },
      summary: {
        totalIncomeIdr: 0,
        totalExpenseIdr: 2_000_000,
        netProfitIdr: -2_000_000,
        expenseRatioPct: null,
        profitStatusLabel: 'Masa Tanam',
        netCashIdr: 500_000,
        temporaryCapitalIdr: 2_000_000,
        activeDaysCount: 2,
        totalAssetsIdr: 0,
        txCount: 2,
      },
      topExpenses: [{ label: 'Pupuk Urea & NPK', amountIdr: 2_000_000 }],
      cycles: [
        {
          name: 'Padi IR64 MT 1',
          landName: 'Sawah Utara',
          status: 'active',
          totalCostIdr: 2_000_000,
          revenueIdr: 0,
          weightKg: 1000,
          hppPerKg: 2000,
          safeSellPrice: 2300,
        },
      ],
      debts: [],
      weather: null,
    },
    []
  );

  assert.equal(result.tone, 'watch');
  assert.equal(result.priorityAction.href, '/app/lahan');
  assert.ok(!/rugi|defisit/i.test(`${result.headline} ${result.summary} ${result.focusPoints.join(' ')}`));
  assertStrictRecommendation(result);
});

function assertWeatherAdvice(data: AiWeatherAdviceOutput) {
  assert.ok(data.headline.length >= 24 && data.headline.length <= 64);
  assert.ok(!data.headline.endsWith('.'));
  assert.ok(!data.headline.includes('\n'));
  assert.ok(data.body.length >= 70 && data.body.length <= 220);
  assert.ok(!data.body.includes('\n'));
}

test('weather advice uses BMKG deterministic fallback and validates Gemini output', async () => {
  const weather: WeatherResponsePayload = {
    adm4: '33.14.09.2001',
    locationLabel: 'Desa Karangmalang, Kab. Sragen',
    fetchedAt: '2026-12-18T08:00:00.000Z',
    isCachedFallback: false,
    attribution: 'Sumber data: BMKG',
    adviceTitle: 'Selesaikan penyemprotan sebelum pukul 12.00 WIB',
    adviceBody:
      'Hujan diprediksi turun pukul 15.00 WIB (Hujan Sedang). Kelembapan malam mencapai 88%, pantau jamur daun pada tanaman cabai.',
    currentTempC: 29,
    currentSummary: 'Berawan, Kelembapan 82%',
    hourly: [
      {
        timeLabel: '09.00 WIB',
        tempC: 29,
        humidityPct: 82,
        condition: 'Berawan',
        isRain: false,
      },
      {
        timeLabel: '15.00 WIB',
        tempC: 27,
        humidityPct: 88,
        condition: 'Hujan Sedang',
        isRain: true,
      },
    ],
    daily: [
      { dayLabel: 'Hari Ini', summary: 'Hujan Sedang', tempRange: '24° - 31°C' },
      { dayLabel: 'Besok', summary: 'Cerah Berawan', tempRange: '25° - 32°C' },
    ],
  };
  const context = {
    commodity: 'Cabai Merah',
    villageName: 'Desa Karangmalang',
    regency: 'Kab. Sragen',
  };

  const deterministic = buildDeterministicWeatherAdvice(weather);
  assertWeatherAdvice(deterministic);
  assert.match(deterministic.body, /15\.00/);

  const valid = await generateWeatherAdvice(weather, context, {
    runGemini: async () => ({
      headline: '  Semprot pagi sebelum hujan pukul 15.00 WIB.  ',
      body: '  Suhu 29°C dan kelembapan 82%: selesaikan penyemprotan cabai sebelum hujan sedang turun pukul 15.00 WIB.  ',
    }),
  });
  assert.notEqual(valid.provider, 'bmkg-rule-fallback');
  assert.equal(valid.errors.length, 0);
  assert.ok(!valid.data.headline.endsWith('.'));
  assertWeatherAdvice(valid.data);

  const invalid = await generateWeatherAdvice(weather, context, {
    runGemini: async () =>
      ({
        headline: 'Pendek',
        body: 'Terlalu pendek',
      }) as AiWeatherAdviceOutput,
  });
  assert.equal(invalid.provider, 'bmkg-rule-fallback');
  assert.equal(invalid.errors.length, 1);
  assertWeatherAdvice(invalid.data);

  let geminiCalled = false;
  const cachedFallback = await generateWeatherAdvice(
    { ...weather, isCachedFallback: true },
    context,
    {
      runGemini: async () => {
        geminiCalled = true;
        return {
          headline: 'Semprot pagi sebelum hujan pukul 15.00 WIB',
          body: 'Suhu 29°C dan kelembapan 82%: selesaikan penyemprotan cabai sebelum hujan sedang turun pukul 15.00 WIB.',
        };
      },
    }
  );
  assert.equal(geminiCalled, false);
  assert.equal(cachedFallback.provider, 'bmkg-rule-fallback');
  assert.equal(cachedFallback.errors.length, 0);
  assertWeatherAdvice(cachedFallback.data);
});
