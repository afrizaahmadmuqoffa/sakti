import {
  pgTable,
  pgEnum,
  uuid,
  text,
  bigint,
  integer,
  numeric,
  boolean,
  timestamp,
  date,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const transactionTypeEnum = pgEnum('transaction_type', ['income', 'expense']);
export const inputMethodEnum = pgEnum('input_method', [
  'manual',
  'photo_ai',
  'voice_ai',
  'debt_settlement',
]);
export const cycleStatusEnum = pgEnum('cycle_status', ['active', 'harvested', 'failed']);
export const debtTypeEnum = pgEnum('debt_type', ['payable', 'receivable']);
export const debtStatusEnum = pgEnum('debt_status', ['unpaid', 'partial', 'paid']);
export const assetCategoryEnum = pgEnum('asset_category', [
  'equipment',
  'land',
  'livestock',
  'initial_capital',
  'other',
]);

// 1. Profil Petani (1:1 dengan auth.users Supabase)
export const farmerProfiles = pgTable('farmer_profiles', {
  id: uuid('id').primaryKey(),
  fullName: text('full_name').notNull(),
  phoneNumber: text('phone_number').unique(),
  villageName: text('village_name').notNull(),
  districtName: text('district_name').notNull(),
  regencyName: text('regency_name').notNull(),
  provinceName: text('province_name').notNull(),
  bmkgAdm4Code: text('bmkg_adm4_code').notNull(),
  primaryCommodity: text('primary_commodity').notNull(),
  isDemoAccount: boolean('is_demo_account').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. Lahan Pertanian (Multi-Lahan)
export const lands = pgTable(
  'lands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => farmerProfiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    areaSqm: integer('area_sqm').notNull(),
    ownershipType: text('ownership_type').notNull(), // 'owned' | 'rented' | 'profit_sharing'
    locationNote: text('location_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [index('idx_lands_user').on(table.userId)]
);

// 3. Siklus Tanam / Komoditas
export const cropCycles = pgTable(
  'crop_cycles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => farmerProfiles.id, { onDelete: 'cascade' }),
    landId: uuid('land_id')
      .notNull()
      .references(() => lands.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    commodityCode: text('commodity_code').notNull(),
    startDate: date('start_date').notNull(),
    expectedHarvestDate: date('expected_harvest_date'),
    actualHarvestDate: date('actual_harvest_date'),
    estimatedHarvestKg: numeric('estimated_harvest_kg', { precision: 10, scale: 2 }),
    actualHarvestKg: numeric('actual_harvest_kg', { precision: 10, scale: 2 }),
    status: cycleStatusEnum('status').default('active').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [index('idx_cycles_user_status').on(table.userId, table.status)]
);

// 4. Master Kategori Akuntansi (Label Awam -> Kode Akuntansi)
export const accountingCategories = pgTable('accounting_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  displayName: text('display_name').notNull(),
  type: transactionTypeEnum('type').notNull(),
  isProductionCost: boolean('is_production_cost').default(false).notNull(),
  iconName: text('icon_name').notNull(),
});

// 5. Transaksi Keuangan (Buku Tani)
export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientId: uuid('client_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => farmerProfiles.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => accountingCategories.id),
    landId: uuid('land_id').references(() => lands.id, { onDelete: 'set null' }),
    cropCycleId: uuid('crop_cycle_id').references(() => cropCycles.id, { onDelete: 'set null' }),
    type: transactionTypeEnum('type').notNull(),
    cashFlowEffect: text('cash_flow_effect'),
    amountIdr: bigint('amount_idr', { mode: 'number' }).notNull(),
    quantity: numeric('quantity', { precision: 10, scale: 2 }),
    unit: text('unit'),
    description: text('description').notNull(),
    transactionDate: date('transaction_date').notNull(),
    inputMethod: inputMethodEnum('input_method').default('manual').notNull(),
    receiptImageUrl: text('receipt_image_url'),
    aiConfidenceScore: numeric('ai_confidence_score', { precision: 3, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_transactions_user_client').on(table.userId, table.clientId),
    index('idx_transactions_user_date').on(table.userId, table.transactionDate),
    index('idx_transactions_cycle').on(table.cropCycleId),
  ]
);

// 6. Kasbon (Utang & Piutang)
export const debts = pgTable(
  'debts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientId: uuid('client_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => farmerProfiles.id, { onDelete: 'cascade' }),
    cropCycleId: uuid('crop_cycle_id').references(() => cropCycles.id, { onDelete: 'set null' }),
    type: debtTypeEnum('type').notNull(),
    kind: text('kind'),
    counterpartyName: text('counterparty_name').notNull(),
    description: text('description').notNull(),
    totalAmountIdr: bigint('total_amount_idr', { mode: 'number' }).notNull(),
    paidAmountIdr: bigint('paid_amount_idr', { mode: 'number' }).default(0).notNull(),
    dueDate: date('due_date').notNull(),
    status: debtStatusEnum('status').default('unpaid').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_debts_user_client').on(table.userId, table.clientId),
    index('idx_debts_user_due').on(table.userId, table.status, table.dueDate),
  ]
);

// 7. Aset Usaha & Modal Awal Sederhana
export const farmAssets = pgTable('farm_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => farmerProfiles.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  category: assetCategoryEnum('category').notNull(),
  estimatedValueIdr: bigint('estimated_value_idr', { mode: 'number' }).notNull(),
  acquiredYear: integer('acquired_year'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

// 8. Harga Komoditas Pasar (Hibrida: Sync + Fallback Lokal)
export const commodityPrices = pgTable(
  'commodity_prices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    commodityCode: text('commodity_code').notNull(),
    commodityName: text('commodity_name').notNull(),
    provinceName: text('province_name').notNull(),
    pricePerKgIdr: bigint('price_per_kg_idr', { mode: 'number' }).notNull(),
    previousPriceIdr: bigint('previous_price_idr', { mode: 'number' }),
    sourceLabel: text('source_label').notNull(),
    isFallbackData: boolean('is_fallback_data').default(false).notNull(),
    recordedDate: date('recorded_date').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_prices_commodity_region').on(
      table.commodityCode,
      table.provinceName,
      table.recordedDate
    ),
  ]
);
