export type AreaUnit = 'ha' | 'sqm' | 'rante';
export type OfferVerdictKind = 'loss' | 'thin' | 'nego' | 'good';

export interface OfferEvaluationInput {
  offer: number;
  hpp: number;
  kg: number;
  market: number;
  marginPercent: number;
}

export interface OfferEvaluationResult {
  kind: OfferVerdictKind;
  safePrice: number;
  revenue: number;
  netProfit: number;
  badgeText: string;
  title: string;
  description: string;
  canRecordHarvest: boolean;
}

export function formatIdr(amount: number, options?: { signed?: boolean }): string {
  const rounded = Math.round(amount);
  const formatted = `Rp ${Math.abs(rounded).toLocaleString('id-ID')}`;
  if (options?.signed) {
    return `${rounded >= 0 ? '+' : '-'}${formatted}`;
  }
  return rounded < 0 ? `-${formatted}` : formatted;
}

export const IDR_INPUT_MAX = 10_000_000_000;

export function normalizeIdrInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function isIdrInputOverflow(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) > IDR_INPUT_MAX : false;
}

export function parseIdrInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

export function convertAreaToSqm(value: number, unit: AreaUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (unit === 'ha') return Math.round(value * 10000);
  if (unit === 'rante') return Math.round(value * 400);
  return Math.round(value);
}

export function calculateHppPerKg(totalCostIdr: number, harvestKg: number): number | null {
  if (!Number.isFinite(totalCostIdr) || !Number.isFinite(harvestKg) || harvestKg <= 0) {
    return null;
  }
  return Math.ceil(totalCostIdr / harvestKg);
}

export function calculateSafeSellPrice(hppPerKg: number, marginPercent = 15): number {
  return Math.ceil(hppPerKg * (1 + marginPercent / 100));
}

export function evaluateMiddlemanOffer(input: OfferEvaluationInput): OfferEvaluationResult {
  const { offer, hpp, kg, market, marginPercent } = input;
  const safePrice = calculateSafeSellPrice(hpp, marginPercent);
  const revenue = Math.round(offer * kg);
  const netProfit = Math.round((offer - hpp) * kg);

  if (offer < hpp) {
    return {
      kind: 'loss',
      safePrice,
      revenue,
      netProfit,
      badgeText: 'Rugi: Tolak Tawaran',
      title: 'Di bawah modal produksi Anda!',
      description: `Tawaran ini lebih rendah dari HPP (${formatIdr(hpp)}/kg). Ajukan batas bawah minimal ${formatIdr(safePrice)}/kg.`,
      canRecordHarvest: false,
    };
  }

  if (offer < safePrice) {
    return {
      kind: 'thin',
      safePrice,
      revenue,
      netProfit,
      badgeText: 'Tipis: Di Bawah Target',
      title: 'Untung terlalu tipis, coba tawar naik',
      description: `Masih di bawah batas jual aman +${marginPercent}% (${formatIdr(safePrice)}/kg). Pertahankan negosiasi mendekati ${formatIdr(market)}/kg.`,
      canRecordHarvest: false,
    };
  }

  if (offer < market * 0.9) {
    return {
      kind: 'nego',
      safePrice,
      revenue,
      netProfit,
      badgeText: 'Untung: Masih Bisa Nego',
      title: 'Sudah untung, pasar daerah lebih tinggi',
      description: `Sudah aman di atas modal, namun harga pasar mencapai ${formatIdr(market)}/kg. Anda masih punya ruang nego.`,
      canRecordHarvest: true,
    };
  }

  return {
    kind: 'good',
    safePrice,
    revenue,
    netProfit,
    badgeText: 'Layak & Menguntungkan',
    title: 'Tawaran bagus! Di atas batas aman',
    description: `Tawaran mendekati harga pasar (${formatIdr(market)}/kg) dan mengamankan laba bersih yang sehat.`,
    canRecordHarvest: true,
  };
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SW';
  return parts
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

export function formatDateDmy(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return value;
  return trimmed.replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3-$2-$1');
}

export function parseDmyToIso(raw: string): string | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(raw.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}
