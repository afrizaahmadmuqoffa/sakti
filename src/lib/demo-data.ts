export interface FarmerProfile {
  fullName: string;
  phone: string;
  commodity: string;
  province: string;
  regency: string;
  district: string;
  villageName: string;
  adm4: string;
  activeLandName: string;
}

export type TransactionIconKey =
  | 'wheat'
  | 'chili'
  | 'fertilizer'
  | 'labor'
  | 'receipt'
  | 'seedling'
  | 'coins';

export type CashFlowEffect = 'in' | 'out' | 'none';
export type DebtKind = 'cash_loan' | 'credit_purchase' | 'credit_sale';

export interface TransactionItem {
  id: string;
  description: string;
  amountIdr: number;
  categoryCode?: string;
  cashFlowEffect?: CashFlowEffect;
  quantity?: number | null;
  unit?: string | null;
  type: 'income' | 'expense';
  dateLabel: string;
  isoDate?: string;
  monthKey: 'nov' | 'okt' | 'des' | string;
  landId?: string;
  landName: string;
  cropCycleId?: string;
  cycleLabel: string;
  methodLabel: 'Manual' | 'Foto AI' | 'Suara AI' | 'Kasbon' | 'Pelunasan Kasbon';
  methodTone: 'green' | 'gold' | 'blue' | 'neutral';
  iconKey: TransactionIconKey;
}

export interface LandItem {
  id: string;
  name: string;
  areaSqm: number;
  ownershipLabel: string;
  ownershipTone: 'green' | 'gold';
  locationNote: string;
  cycleBadge: string;
  cycleBadgeTone: 'green' | 'neutral';
  iconKey: 'wheat' | 'chili' | 'seedling';
  archived?: boolean;
}

export interface CropCycleItem {
  id: string;
  landId?: string;
  name: string;
  landName: string;
  commodityCode?: string;
  startDateIso?: string;
  expectedHarvestDate?: string | null;
  actualHarvestDate?: string | null;
  periodNote: string;
  status: 'active' | 'harvested';
  totalCostIdr: number;
  revenueIdr: number;
  estimatedKg: number | null;
  actualKg: number | null;
  revenueLabel: string;
}

export interface DebtItem {
  id: string;
  type: 'payable' | 'receivable';
  kind?: DebtKind;
  counterparty: string;
  description: string;
  dueDateLabel: string;
  urgency: 'urgent' | 'normal' | 'overdue';
  dueBadgeText: string;
  dueBadgeTone: 'gold' | 'green' | 'red';
  totalAmountIdr: number;
  paidAmountIdr: number;
  footnote: string;
}

export interface FarmAssetItem {
  id: string;
  name: string;
  categoryLabel: string;
  yearLabel: string;
  valueIdr: number;
  iconKey: 'water' | 'spray' | 'vault' | 'tractor';
  tone: 'green' | 'gold';
}

export const EMPTY_PROFILE: FarmerProfile = {
  fullName: 'Petani Sakti',
  phone: '-',
  commodity: 'Padi / Gabah',
  province: 'Jawa Tengah',
  regency: 'Kab. Sragen',
  district: 'Kec. Karangmalang',
  villageName: 'Desa Karangmalang',
  adm4: '33.14.09.2001',
  activeLandName: 'Belum ada lahan',
};

export const COMMODITY_PRICES = [
  {
    name: 'Gabah Kering Panen (GKP)',
    updatedAt: 'Referensi Pasar Daerah',
    priceText: 'Rp 6.200/kg',
    deltaText: '+2,4%',
    deltaTone: 'green' as const,
  },
  {
    name: 'Gabah Kering Giling (GKG)',
    updatedAt: 'Referensi Pasar Daerah',
    priceText: 'Rp 7.450/kg',
    deltaText: '+1,3%',
    deltaTone: 'green' as const,
  },
  {
    name: 'Cabai Merah Keriting',
    updatedAt: 'Referensi Pasar Daerah',
    priceText: 'Rp 28.500/kg',
    deltaText: 'Stabil',
    deltaTone: 'gold' as const,
  },
  {
    name: 'Bawang Merah',
    updatedAt: 'Referensi Pasar Daerah',
    priceText: 'Rp 31.000/kg',
    deltaText: '-1,6%',
    deltaTone: 'red' as const,
  },
];
