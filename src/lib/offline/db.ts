import Dexie, { type Table } from 'dexie';
import type {
  CropCycleItem,
  DebtItem,
  FarmAssetItem,
  FarmerProfile,
  LandItem,
  TransactionItem,
} from '@/lib/demo-data';
import type { AiExtractedTransaction } from '@/lib/validators/schemas';

export interface OfflineProfileRecord extends FarmerProfile {
  id: string;
  userId?: string;
  updatedAt: string;
}

export interface OfflineTransactionRecord extends TransactionItem {
  clientId: string;
  serverId?: string;
  isoDate: string;
  categoryCode: string;
  landId?: string;
  cropCycleId?: string;
  synced: number; // 0 = unsynced, 1 = synced
  updatedAt: string;
  deletedAt: string | null;
}

export interface OfflineDebtRecord extends DebtItem {
  clientId: string;
  serverId?: string;
  dueDateIso: string;
  status: 'unpaid' | 'partial' | 'paid';
  synced: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface OfflineLandRecord extends LandItem {
  synced: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface OfflineCycleRecord extends CropCycleItem {
  synced: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface OfflineAssetRecord extends FarmAssetItem {
  synced: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SyncQueueItem {
  id?: number;
  type: 'media_receipt' | 'media_voice' | 'mutation';
  entity?: string;
  payload: Record<string, unknown>;
  mediaBlob?: Blob;
  mediaMimeType?: string;
  status: 'pending' | 'processing' | 'needs_confirmation' | 'failed' | 'done';
  aiResult?: AiExtractedTransaction | null;
  retryCount: number;
  errorMessage?: string;
  createdAt: string;
}

export interface OfflineCacheItem {
  key: string;
  value: unknown;
  cachedAt: number;
}

export class SaktiOfflineDB extends Dexie {
  profile!: Table<OfflineProfileRecord, string>;
  transactions!: Table<OfflineTransactionRecord, string>;
  debts!: Table<OfflineDebtRecord, string>;
  lands!: Table<OfflineLandRecord, string>;
  cropCycles!: Table<OfflineCycleRecord, string>;
  farmAssets!: Table<OfflineAssetRecord, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  cache!: Table<OfflineCacheItem, string>;

  constructor() {
    super('SaktiOfflineDB');
    this.version(1).stores({
      profile: 'id',
      transactions: 'clientId, serverId, isoDate, categoryCode, type, synced, updatedAt, deletedAt',
      debts: 'clientId, serverId, type, status, dueDateIso, synced, updatedAt, deletedAt',
      lands: 'id, name, synced, updatedAt, deletedAt',
      cropCycles: 'id, landId, status, synced, updatedAt, deletedAt',
      farmAssets: 'id, category, synced, updatedAt, deletedAt',
      syncQueue: '++id, type, status, retryCount, createdAt',
      cache: 'key, cachedAt',
    });
  }
}

let dbInstance: SaktiOfflineDB | null = null;

export function getOfflineDb(): SaktiOfflineDB | null {
  if (typeof window === 'undefined') return null;
  if (!dbInstance) {
    dbInstance = new SaktiOfflineDB();
  }
  return dbInstance;
}

export async function clearOfflineUserData(): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;

  await db.transaction(
    'rw',
    [db.profile, db.lands, db.cropCycles, db.transactions, db.debts, db.farmAssets, db.syncQueue, db.cache],
    async () => {
      await Promise.all([
        db.profile.clear(),
        db.lands.clear(),
        db.cropCycles.clear(),
        db.transactions.clear(),
        db.debts.clear(),
        db.farmAssets.clear(),
        db.syncQueue.clear(),
        db.cache.delete('issued_reports'),
        db.cache.delete('owner_user_id'),
      ]);
    }
  );
}
