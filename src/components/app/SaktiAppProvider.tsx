'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  EMPTY_PROFILE,
  type CashFlowEffect,
  type CropCycleItem,
  type DebtItem,
  type DebtKind,
  type TransactionIconKey,
  type FarmAssetItem,
  type FarmerProfile,
  type LandItem,
  type TransactionItem,
} from '@/lib/demo-data';
import {
  clearOfflineUserData,
  getOfflineDb,
  type OfflineCycleRecord,
  type OfflineDebtRecord,
  type OfflineTransactionRecord,
  type SyncQueueItem,
} from '@/lib/offline/db';
import { runOfflineSync, type SyncRunSummary } from '@/lib/offline/sync-manager';

const OFFLINE_KEY = 'sakti_proto_offline';
const OFFLINE_EVENT = 'sakti-offline-change';

function subscribeOffline(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(OFFLINE_EVENT, callback);
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(OFFLINE_EVENT, callback);
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOfflineSnapshot(): boolean {
  try {
    const manualOffline = window.localStorage.getItem(OFFLINE_KEY) === '1';
    const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return manualOffline || browserOffline;
  } catch {
    return false;
  }
}

function setOfflineStored(next: boolean) {
  try {
    window.localStorage.setItem(OFFLINE_KEY, next ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(OFFLINE_EVENT));
}

export type ToastTone = 'success' | 'error';

interface SaktiAppContextValue {
  isOffline: boolean;
  isHydrated: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  pendingQueueCount: number;
  pendingTxQueueCount: number;
  needsConfirmationCount: number;
  pendingMediaItems: SyncQueueItem[];
  toggleOffline: () => void;
  syncNow: (silent?: boolean) => Promise<SyncRunSummary | null>;
  queueOfflineMedia: (input: {
    type: 'media_receipt' | 'media_voice';
    blob: Blob;
    mimeType: string;
    transcript?: string;
  }) => Promise<number | null>;
  resolveMediaQueueItem: (queueId: number) => Promise<void>;
  quickSheetOpen: boolean;
  setQuickSheetOpen: (open: boolean) => void;
  toastMessage: string | null;
  toastTone: ToastTone;
  showToast: (msg: string, tone?: ToastTone) => void;
  profile: FarmerProfile;
  updateProfile: (next: FarmerProfile) => void;
  transactions: TransactionItem[];
  addTransaction: (
    tx: Omit<TransactionItem, 'id'>,
    meta?: {
      isoDate?: string;
      categoryCode?: string;
      landId?: string;
      cropCycleId?: string;
      quantity?: number | null;
      unit?: string | null;
      cashFlowEffect?: CashFlowEffect;
    }
  ) => void;
  updateTransaction: (
    id: string,
    patch: Partial<
      Pick<
        TransactionItem,
        | 'description'
        | 'amountIdr'
        | 'dateLabel'
        | 'isoDate'
        | 'monthKey'
        | 'landId'
        | 'landName'
        | 'cropCycleId'
        | 'cycleLabel'
        | 'categoryCode'
        | 'cashFlowEffect'
        | 'quantity'
        | 'unit'
        | 'iconKey'
      >
    >
  ) => void;
  deleteTransaction: (id: string) => void;
  lands: LandItem[];
  addLand: (land: Omit<LandItem, 'id'>) => void;
  updateLand: (
    id: string,
    patch: Partial<Pick<LandItem, 'name' | 'areaSqm' | 'ownershipLabel' | 'ownershipTone' | 'locationNote'>>
  ) => void;
  archiveLand: (id: string) => void;
  cycles: CropCycleItem[];
  addCycle: (
    cycle: Omit<CropCycleItem, 'id'>,
    meta?: { landId?: string; commodityCode?: string; startDateIso?: string }
  ) => void;
  updateCycle: (
    id: string,
    patch: Partial<
      Pick<
        CropCycleItem,
        | 'landId'
        | 'landName'
        | 'name'
        | 'commodityCode'
        | 'startDateIso'
        | 'expectedHarvestDate'
        | 'actualHarvestDate'
        | 'estimatedKg'
        | 'actualKg'
        | 'status'
        | 'periodNote'
      >
    >
  ) => void;
  deleteCycle: (id: string) => void;
  closeCycleHarvest: (id: string, actualKg: number, actualHarvestDate?: string) => void;
  debts: DebtItem[];
  addDebt: (
    debt: Omit<DebtItem, 'id'>,
    meta?: {
      dueDateIso?: string;
      isoDate?: string;
      categoryCode?: string;
      cropCycleId?: string;
      landId?: string;
      landName?: string;
      cycleLabel?: string;
      txDescription?: string;
      iconKey?: TransactionIconKey;
    }
  ) => void;
  payDebt: (id: string, amountIdr: number, dateLabel: string) => void;
  deleteDebt: (id: string) => void;
  assets: FarmAssetItem[];
  addAsset: (asset: Omit<FarmAssetItem, 'id'>) => void;
  clearLocalCache: () => Promise<void>;
}

const SaktiAppContext = createContext<SaktiAppContextValue | null>(null);

export function SaktiAppProvider({ children }: { children: ReactNode }) {
  const isOffline = useSyncExternalStore(subscribeOffline, getOfflineSnapshot, () => false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [pendingTxQueueCount, setPendingTxQueueCount] = useState(0);
  const [pendingMediaItems, setPendingMediaItems] = useState<SyncQueueItem[]>([]);

  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>('success');
  const [profile, setProfile] = useState<FarmerProfile>(EMPTY_PROFILE);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [lands, setLands] = useState<LandItem[]>([]);
  const [cycles, setCycles] = useState<CropCycleItem[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [assets, setAssets] = useState<FarmAssetItem[]>([]);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string, tone: ToastTone = 'success') => {
    setToastMessage(msg);
    setToastTone(tone);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3600);
  }, []);

  const refreshQueueMetrics = useCallback(async () => {
    const db = getOfflineDb();
    if (!db) return;
    const [unsyncedTx, unsyncedDebts, unsyncedLands, unsyncedCycles, unsyncedAssets, queueItems] =
      await Promise.all([
        db.transactions.where('synced').equals(0).count(),
        db.debts.where('synced').equals(0).count(),
        db.lands.where('synced').equals(0).count(),
        db.cropCycles.where('synced').equals(0).count(),
        db.farmAssets.where('synced').equals(0).count(),
        db.syncQueue.where('status').anyOf(['pending', 'needs_confirmation', 'processing']).toArray(),
      ]);
    const totalPending =
      unsyncedTx + unsyncedDebts + unsyncedLands + unsyncedCycles + unsyncedAssets + queueItems.length;
    setPendingQueueCount(totalPending);
    setPendingTxQueueCount(unsyncedTx + queueItems.length);
    setPendingMediaItems(queueItems);
    return totalPending;
  }, []);

  const syncNow = useCallback(
    async (silent = false): Promise<SyncRunSummary | null> => {
      if (getOfflineSnapshot()) {
        if (!silent) showToast('Perangkat sedang Offline. Perubahan tetap aman tersimpan di perangkat.');
        return null;
      }
      setIsSyncing(true);
      try {
        const summary = await runOfflineSync();
        await refreshQueueMetrics();
        setLastSyncedAt(new Date().toISOString());
        if (!silent) {
          if (summary.needsConfirmationCount > 0) {
            showToast(
              `Sinkron selesai! ${summary.needsConfirmationCount} hasil foto/suara siap dikonfirmasi di menu Catat.`
            );
          } else {
            showToast(
              summary.syncedRecords > 0
                ? `${summary.syncedRecords} catatan berhasil disinkronkan.`
                : 'Semua data lokal sudah tersinkron dengan server.'
            );
          }
        }
        return summary;
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshQueueMetrics, showToast]
  );

  const scheduleBackgroundSync = useCallback(() => {
    if (getOfflineSnapshot()) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void syncNow(true);
    }, 250);
  }, [syncNow]);

  const loadFromServerAndDexie = useCallback(async () => {
    const db = getOfflineDb();
    if (!db) return;

    try {
      const syncRes = await fetch('/api/sync');
      if (syncRes.ok) {
        const syncJson = (await syncRes.json()) as {
          userId?: string;
          serverHydrated?: boolean;
          profile?: FarmerProfile | null;
          lands?: LandItem[];
          cropCycles?: Array<CropCycleItem & { landId?: string }>;
          transactions?: Array<OfflineTransactionRecord>;
          debts?: Array<OfflineDebtRecord>;
          farmAssets?: FarmAssetItem[];
        };

        const ownerRow = await db.cache.get('owner_user_id');
        if (syncJson.userId && ownerRow?.value && ownerRow.value !== syncJson.userId) {
          await clearOfflineUserData();
        }
        if (syncJson.userId) {
          await db.cache.put({
            key: 'owner_user_id',
            value: syncJson.userId,
            cachedAt: Date.now(),
          });
        }

        const now = new Date().toISOString();
        if (syncJson.profile) {
          await db.profile.put({
            ...syncJson.profile,
            id: 'active',
            userId: syncJson.userId,
            updatedAt: now,
          });
        }

        if (syncJson.serverHydrated) {
          await db.transaction(
            'rw',
            [db.lands, db.cropCycles, db.transactions, db.debts, db.farmAssets, db.cache],
            async () => {
              // Replace server-synced records (preserve only unsynced local pending items)
              const keepUnsyncedLands = await db.lands.where('synced').equals(0).toArray();
              await db.lands.clear();
              if (syncJson.lands?.length) {
                await db.lands.bulkPut(
                  syncJson.lands.map((l) => ({ ...l, synced: 1, updatedAt: now, deletedAt: null }))
                );
              }
              if (keepUnsyncedLands.length) await db.lands.bulkPut(keepUnsyncedLands);

              const keepUnsyncedCycles = await db.cropCycles.where('synced').equals(0).toArray();
              await db.cropCycles.clear();
              if (syncJson.cropCycles?.length) {
                await db.cropCycles.bulkPut(
                  syncJson.cropCycles.map((c) => ({
                    ...c,
                    synced: 1,
                    updatedAt: now,
                    deletedAt: null,
                  }))
                );
              }
              if (keepUnsyncedCycles.length) await db.cropCycles.bulkPut(keepUnsyncedCycles);

              const keepUnsyncedTx = await db.transactions.where('synced').equals(0).toArray();
              await db.transactions.clear();
              if (syncJson.transactions?.length) {
                await db.transactions.bulkPut(
                  syncJson.transactions.map((t) => ({
                    ...t,
                    clientId: t.clientId || t.id,
                    synced: 1,
                    updatedAt: now,
                    deletedAt: null,
                  }))
                );
              }
              if (keepUnsyncedTx.length) await db.transactions.bulkPut(keepUnsyncedTx);

              const keepUnsyncedDebts = await db.debts.where('synced').equals(0).toArray();
              await db.debts.clear();
              if (syncJson.debts?.length) {
                await db.debts.bulkPut(
                  syncJson.debts.map((d) => ({
                    ...d,
                    clientId: d.clientId || d.id,
                    synced: 1,
                    updatedAt: now,
                    deletedAt: null,
                  }))
                );
              }
              if (keepUnsyncedDebts.length) await db.debts.bulkPut(keepUnsyncedDebts);

              const keepUnsyncedAssets = await db.farmAssets.where('synced').equals(0).toArray();
              await db.farmAssets.clear();
              if (syncJson.farmAssets?.length) {
                await db.farmAssets.bulkPut(
                  syncJson.farmAssets.map((a) => ({
                    ...a,
                    synced: 1,
                    updatedAt: now,
                    deletedAt: null,
                  }))
                );
              }
              if (keepUnsyncedAssets.length) await db.farmAssets.bulkPut(keepUnsyncedAssets);
            }
          );
        }
      }
    } catch {
      // Offline fallback: read local Dexie state
    }

    const [prof, txRows, landRows, cycleRows, debtRows, assetRows] = await Promise.all([
      db.profile.get('active'),
      db.transactions.filter((t) => !t.deletedAt).reverse().toArray(),
      db.lands.filter((l) => !l.deletedAt).toArray(),
      db.cropCycles.filter((c) => !c.deletedAt).toArray(),
      db.debts.filter((d) => !d.deletedAt).toArray(),
      db.farmAssets.filter((a) => !a.deletedAt).toArray(),
    ]);

    if (prof) setProfile(prof);
    setTransactions(txRows);
    setLands(landRows);
    setCycles(cycleRows);
    setDebts(debtRows);
    setAssets(assetRows);

    const pendingTotal = await refreshQueueMetrics();
    setIsHydrated(true);
    if (pendingTotal && pendingTotal > 0 && !getOfflineSnapshot()) {
      window.setTimeout(() => {
        void syncNow(true);
      }, 250);
    }
  }, [refreshQueueMetrics, syncNow]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadFromServerAndDexie();
    }, 0);
    return () => {
      window.clearTimeout(id);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [loadFromServerAndDexie]);

  // Auto-sync when browser reconnects online
  useEffect(() => {
    const onOnline = () => {
      if (!getOfflineSnapshot()) {
        void syncNow(true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [syncNow]);

  const toggleOffline = useCallback(() => {
    const next = !getOfflineSnapshot();
    setOfflineStored(next);
    if (next) {
      showToast('Mode Offline aktif. Catatan manual, foto & suara disimpan lokal ke antrean perangkat.');
    } else {
      showToast('Koneksi kembali Online. Memeriksa antrean sinkronisasi otomatis...');
      void syncNow(false);
    }
  }, [showToast, syncNow]);

  const queueOfflineMedia = useCallback(
    async (input: {
      type: 'media_receipt' | 'media_voice';
      blob: Blob;
      mimeType: string;
      transcript?: string;
    }) => {
      const db = getOfflineDb();
      if (!db) return null;
      const id = await db.syncQueue.add({
        type: input.type,
        payload: input.transcript ? { transcript: input.transcript } : {},
        mediaBlob: input.blob,
        mediaMimeType: input.mimeType,
        status: 'pending',
        retryCount: 0,
        createdAt: new Date().toISOString(),
      });
      await refreshQueueMetrics();
      return id ?? null;
    },
    [refreshQueueMetrics]
  );

  const resolveMediaQueueItem = useCallback(
    async (queueId: number) => {
      const db = getOfflineDb();
      if (!db) return;
      await db.syncQueue.delete(queueId);
      await refreshQueueMetrics();
    },
    [refreshQueueMetrics]
  );

  const updateProfile = useCallback((next: FarmerProfile) => {
    setProfile(next);
    const db = getOfflineDb();
    if (db) {
      void db.profile.put({ ...next, id: 'active', updatedAt: new Date().toISOString() });
    }
  }, []);

  const recalculateCyclesFromDexie = useCallback(async () => {
    const db = getOfflineDb();
    if (!db) return;
    const txRows = await db.transactions.filter((t) => !t.deletedAt).toArray();
    setCycles((prev) =>
      prev.map((c) => {
        const labelDash = `${c.landName} - ${c.name}`;
        const labelComma = `${c.landName}, ${c.name}`;
        const matched = txRows.filter(
          (t) =>
            t.cropCycleId === c.id ||
            (!t.cropCycleId && (t.cycleLabel === labelDash || t.cycleLabel === labelComma))
        );
        const totalCostIdr = matched
          .filter((t) => t.type === 'expense')
          .reduce((sum, t) => sum + t.amountIdr, 0);
        const revenueIdr = matched
          .filter((t) => t.type === 'income')
          .reduce((sum, t) => sum + t.amountIdr, 0);
        return { ...c, totalCostIdr, revenueIdr };
      })
    );
  }, []);

  const addTransaction = useCallback(
    (
      tx: Omit<TransactionItem, 'id'>,
      meta?: {
        isoDate?: string;
        categoryCode?: string;
        landId?: string;
        cropCycleId?: string;
        quantity?: number | null;
        unit?: string | null;
        cashFlowEffect?: CashFlowEffect;
      }
    ) => {
      const clientId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tx-${Date.now()}`;
      const matchedLandId =
        meta?.landId ?? lands.find((l) => l.name === tx.landName)?.id;
      const now = new Date().toISOString();
      const isoDate = meta?.isoDate ?? now.slice(0, 10);
      const categoryCode =
        meta?.categoryCode ?? (tx.type === 'income' ? 'REVENUE_HARVEST' : 'OPEX_OTHER');
      const quantity = meta?.quantity ?? tx.quantity ?? null;
      const unit = meta?.unit ?? tx.unit ?? null;
      const newTx: TransactionItem = {
        ...tx,
        id: clientId,
        isoDate,
        categoryCode,
        cashFlowEffect: meta?.cashFlowEffect,
        quantity,
        unit,
        landId: matchedLandId,
        cropCycleId: meta?.cropCycleId,
      };
      setTransactions((prev) =>
        prev.some((item) => item.id === clientId) ? prev : [newTx, ...prev]
      );

      if (meta?.cropCycleId) {
        setCycles((prev) =>
          prev.map((c) =>
            c.id === meta.cropCycleId
              ? {
                  ...c,
                  totalCostIdr:
                    tx.type === 'expense' ? c.totalCostIdr + tx.amountIdr : c.totalCostIdr,
                  revenueIdr:
                    tx.type === 'income' ? c.revenueIdr + tx.amountIdr : c.revenueIdr,
                }
              : c
          )
        );
      }

      const db = getOfflineDb();
      if (db) {
        void db.transactions
          .put({
            ...newTx,
            clientId,
            isoDate,
            categoryCode,
            landId: matchedLandId,
            cropCycleId: meta?.cropCycleId,
            synced: 0,
            updatedAt: now,
            deletedAt: null,
          })
          .then(() => recalculateCyclesFromDexie())
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [lands, recalculateCyclesFromDexie, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const updateTransaction = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          TransactionItem,
          | 'description'
          | 'amountIdr'
          | 'dateLabel'
          | 'isoDate'
          | 'monthKey'
          | 'landId'
          | 'landName'
          | 'cropCycleId'
          | 'cycleLabel'
          | 'categoryCode'
          | 'cashFlowEffect'
          | 'quantity'
          | 'unit'
          | 'iconKey'
        >
      >
    ) => {
      setTransactions((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      const db = getOfflineDb();
      if (db) {
        void db.transactions
          .update(id, { ...patch, synced: 0, updatedAt: new Date().toISOString() })
          .then(() => recalculateCyclesFromDexie())
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [recalculateCyclesFromDexie, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setTransactions((prev) => prev.filter((item) => item.id !== id));
      const db = getOfflineDb();
      if (db) {
        void db.transactions
          .update(id, {
            deletedAt: new Date().toISOString(),
            synced: 0,
            updatedAt: new Date().toISOString(),
          })
          .then(() => recalculateCyclesFromDexie())
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [recalculateCyclesFromDexie, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const addLand = useCallback(
    (land: Omit<LandItem, 'id'>) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `land-${Date.now()}`;
      const nextLand: LandItem = { ...land, id };
      setLands((prev) => [...prev, nextLand]);
      const db = getOfflineDb();
      if (db) {
        void db.lands
          .put({ ...nextLand, synced: 0, updatedAt: new Date().toISOString(), deletedAt: null })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const updateLand = useCallback(
    (
      id: string,
      patch: Partial<Pick<LandItem, 'name' | 'areaSqm' | 'ownershipLabel' | 'ownershipTone' | 'locationNote'>>
    ) => {
      const oldLand = lands.find((l) => l.id === id);
      const nextName = patch.name;
      setLands((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      if (nextName && oldLand && nextName !== oldLand.name) {
        setCycles((prev) =>
          prev.map((c) =>
            c.landId === id || c.landName === oldLand.name
              ? {
                  ...c,
                  landName: nextName,
                  periodNote: c.periodNote.startsWith(`${oldLand.name},`)
                    ? `${nextName}${c.periodNote.slice(oldLand.name.length)}`
                    : c.periodNote,
                }
              : c
          )
        );
        setTransactions((prev) =>
          prev.map((t) =>
            t.landId === id || t.landName === oldLand.name
              ? { ...t, landName: nextName }
              : t
          )
        );
      }
      const db = getOfflineDb();
      if (db) {
        void db.lands
          .update(id, { ...patch, synced: 0, updatedAt: new Date().toISOString() })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [lands, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const archiveLand = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setLands((prev) => prev.map((item) => (item.id === id ? { ...item, archived: true } : item)));
      const db = getOfflineDb();
      if (db) {
        void db.lands
          .update(id, { archived: true, deletedAt: now, synced: 0, updatedAt: now })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const addCycle = useCallback(
    (
      cycle: Omit<CropCycleItem, 'id'>,
      meta?: { landId?: string; commodityCode?: string; startDateIso?: string }
    ) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `cycle-${Date.now()}`;
      const resolvedLandId =
        meta?.landId ?? lands.find((l) => l.name === cycle.landName)?.id;
      const nextCycle: OfflineCycleRecord = {
        ...cycle,
        id,
        landId: resolvedLandId,
        commodityCode: meta?.commodityCode ?? 'gabah_gkp',
        startDateIso: meta?.startDateIso ?? new Date().toISOString().slice(0, 10),
        synced: 0,
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      };
      setCycles((prev) => [nextCycle, ...prev]);
      const db = getOfflineDb();
      if (db) {
        void db.cropCycles
          .put(nextCycle)
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [lands, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const updateCycle = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          CropCycleItem,
          | 'landId'
          | 'landName'
          | 'name'
          | 'commodityCode'
          | 'startDateIso'
          | 'expectedHarvestDate'
          | 'actualHarvestDate'
          | 'estimatedKg'
          | 'actualKg'
          | 'status'
          | 'periodNote'
        >
      >
    ) => {
      const now = new Date().toISOString();
      setCycles((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const nextLandName = patch.landName ?? c.landName;
          const nextStart = patch.startDateIso ?? c.startDateIso;
          return {
            ...c,
            ...patch,
            periodNote:
              patch.periodNote ??
              (nextStart ? `${nextLandName}, Tanam ${nextStart}` : c.periodNote),
          };
        })
      );
      const db = getOfflineDb();
      if (db) {
        void db.cropCycles
          .update(id, { ...patch, synced: 0, updatedAt: now })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const deleteCycle = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setCycles((prev) => prev.filter((c) => c.id !== id));
      setTransactions((prev) =>
        prev.map((t) =>
          t.cropCycleId === id
            ? { ...t, cropCycleId: undefined, cycleLabel: t.landName }
            : t
        )
      );
      const db = getOfflineDb();
      if (db) {
        void db.cropCycles
          .update(id, { deletedAt: now, synced: 0, updatedAt: now })
          .then(async () => {
            const linked = await db.transactions.filter((t) => t.cropCycleId === id).toArray();
            await Promise.all(
              linked.map((t) =>
                db.transactions.update(t.clientId, {
                  cropCycleId: undefined,
                  cycleLabel: t.landName,
                  synced: 0,
                  updatedAt: now,
                })
              )
            );
          })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const closeCycleHarvest = useCallback(
    (id: string, actualKg: number, actualHarvestDate?: string) => {
      setCycles((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'harvested', actualKg } : c))
      );
      const db = getOfflineDb();
      if (db) {
        void db.cropCycles
          .update(id, {
            status: 'harvested',
            actualKg,
            ...(actualHarvestDate ? { actualHarvestDate } : {}),
            synced: 0,
            updatedAt: new Date().toISOString(),
          })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const addDebt = useCallback(
    (
      debt: Omit<DebtItem, 'id'>,
      meta?: {
        dueDateIso?: string;
        isoDate?: string;
        categoryCode?: string;
        cropCycleId?: string;
        landId?: string;
        landName?: string;
        cycleLabel?: string;
        txDescription?: string;
        iconKey?: TransactionIconKey;
      }
    ) => {
      const clientId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `debt-${Date.now()}`;
      const kind: DebtKind =
        debt.kind ?? (debt.type === 'payable' ? 'credit_purchase' : 'credit_sale');
      const nextDebt: DebtItem = { ...debt, kind, id: clientId };
      const isoDate = meta?.isoDate ?? new Date().toISOString().slice(0, 10);
      const linkedCycle = meta?.cropCycleId
        ? cycles.find((c) => c.id === meta.cropCycleId)
        : undefined;
      const landName =
        meta?.landName ??
        linkedCycle?.landName ??
        lands.find((l) => l.name === debt.footnote)?.name ??
        'Arus Kas Umum';

      if (kind === 'cash_loan') {
        addTransaction(
          {
            description: meta?.txDescription ?? `Pinjaman Tunai ${debt.counterparty}`,
            amountIdr: debt.totalAmountIdr,
            type: 'income',
            dateLabel: isoDate,
            monthKey: isoDate.slice(0, 7),
            landName: 'Arus Kas Umum',
            cycleLabel: 'Pembiayaan (Bukan Pendapatan)',
            methodLabel: 'Kasbon',
            methodTone: 'green',
            iconKey: 'coins',
          },
          {
            isoDate,
            categoryCode: 'DEBT_PROCEEDS',
            cashFlowEffect: 'in',
          }
        );
      } else if (kind === 'credit_purchase') {
        addTransaction(
          {
            description: meta?.txDescription ?? `Beli Tempo ${debt.counterparty}`,
            amountIdr: debt.totalAmountIdr,
            type: 'expense',
            dateLabel: isoDate,
            monthKey: isoDate.slice(0, 7),
            landName,
            cycleLabel: meta?.cycleLabel ?? 'Arus Kas Umum (Tanpa Siklus)',
            methodLabel: 'Kasbon',
            methodTone: 'gold',
            iconKey: meta?.iconKey ?? 'receipt',
          },
          {
            isoDate,
            categoryCode: meta?.categoryCode ?? 'OPEX_OTHER',
            cashFlowEffect: 'none',
            landId: meta?.landId,
            cropCycleId: meta?.cropCycleId,
          }
        );
      } else {
        addTransaction(
          {
            description: meta?.txDescription ?? `Penjualan Tempo ${debt.counterparty}`,
            amountIdr: debt.totalAmountIdr,
            type: 'income',
            dateLabel: isoDate,
            monthKey: isoDate.slice(0, 7),
            landName,
            cycleLabel: meta?.cycleLabel ?? 'Arus Kas Umum (Tanpa Siklus)',
            methodLabel: 'Kasbon',
            methodTone: 'gold',
            iconKey: meta?.iconKey ?? 'wheat',
          },
          {
            isoDate,
            categoryCode: meta?.categoryCode ?? 'REVENUE_HARVEST',
            cashFlowEffect: 'none',
            landId: meta?.landId,
            cropCycleId: meta?.cropCycleId,
          }
        );
      }

      setDebts((prev) => [nextDebt, ...prev]);
      const db = getOfflineDb();
      if (db) {
        const dueDateIso =
          meta?.dueDateIso ??
          (/^\d{4}-\d{2}-\d{2}$/.test(debt.dueDateLabel)
            ? debt.dueDateLabel
            : new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10));
        void db.debts
          .put({
            ...nextDebt,
            clientId,
            dueDateIso,
            status:
              debt.paidAmountIdr >= debt.totalAmountIdr
                ? 'paid'
                : debt.paidAmountIdr > 0
                  ? 'partial'
                  : 'unpaid',
            synced: 0,
            updatedAt: new Date().toISOString(),
            deletedAt: null,
          })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [addTransaction, cycles, lands, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const payDebt = useCallback(
    (id: string, amountIdr: number, dateLabel: string) => {
      const target = debts.find((d) => d.id === id);
      if (!target) return;

      const settlementId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tx-debt-${Date.now()}`;
      const defaultLandName = lands.find((l) => !l.archived)?.name ?? 'Arus Kas Umum';
      const nextPaid = Math.min(target.totalAmountIdr, target.paidAmountIdr + amountIdr);

      const settlementCategoryCode =
        target.type === 'payable' ? 'DEBT_PAYMENT' : 'RECEIVABLE_COLLECTION';
      const settlementTx: TransactionItem = {
        id: settlementId,
        description:
          target.type === 'payable'
            ? `Bayar Pokok Kasbon ${target.counterparty}`
            : `Terima Pelunasan Piutang ${target.counterparty}`,
        amountIdr,
        type: target.type === 'payable' ? 'expense' : 'income',
        categoryCode: settlementCategoryCode,
        cashFlowEffect: target.type === 'payable' ? 'out' : 'in',
        dateLabel,
        monthKey: /^\d{4}-\d{2}/.test(dateLabel)
          ? dateLabel.slice(0, 7)
          : new Date().toISOString().slice(0, 7),
        landName: defaultLandName,
        cycleLabel: 'Pelunasan Kasbon',
        methodLabel: 'Pelunasan Kasbon',
        methodTone: 'neutral',
        iconKey: target.type === 'payable' ? 'receipt' : 'coins',
      };

      setDebts((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, paidAmountIdr: Math.min(d.totalAmountIdr, d.paidAmountIdr + amountIdr) }
            : d
        )
      );
      setTransactions((txs) =>
        txs.some((item) => item.id === settlementId) ? txs : [settlementTx, ...txs]
      );

      const db = getOfflineDb();
      if (db) {
        const now = new Date().toISOString();
        void db.transactions.put({
          ...settlementTx,
          clientId: settlementId,
          isoDate: /^\d{4}-\d{2}-\d{2}$/.test(dateLabel) ? dateLabel : now.slice(0, 10),
          categoryCode: settlementCategoryCode,
          synced: 0,
          updatedAt: now,
          deletedAt: null,
        });
        void db.debts
          .update(id, {
            paidAmountIdr: nextPaid,
            status: nextPaid >= target.totalAmountIdr ? 'paid' : 'partial',
            synced: 0,
            updatedAt: now,
          })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [debts, lands, refreshQueueMetrics, scheduleBackgroundSync]
  );

  const deleteDebt = useCallback(
    (id: string) => {
      setDebts((prev) => prev.filter((d) => d.id !== id));
      const db = getOfflineDb();
      if (db) {
        void db.debts
          .update(id, {
            deletedAt: new Date().toISOString(),
            synced: 0,
            updatedAt: new Date().toISOString(),
          })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const addAsset = useCallback(
    (asset: Omit<FarmAssetItem, 'id'>) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `asset-${Date.now()}`;
      const nextAsset: FarmAssetItem = { ...asset, id };
      setAssets((prev) => [...prev, nextAsset]);
      const db = getOfflineDb();
      if (db) {
        void db.farmAssets
          .put({ ...nextAsset, synced: 0, updatedAt: new Date().toISOString(), deletedAt: null })
          .then(() => refreshQueueMetrics())
          .then(() => scheduleBackgroundSync());
      }
    },
    [refreshQueueMetrics, scheduleBackgroundSync]
  );

  const clearLocalCache = useCallback(async () => {
    await clearOfflineUserData();
    await loadFromServerAndDexie();
    showToast('Cache lokal diperbarui dari server.');
  }, [loadFromServerAndDexie, showToast]);

  const needsConfirmationCount = pendingMediaItems.filter(
    (m) => m.status === 'needs_confirmation'
  ).length;

  return (
    <SaktiAppContext.Provider
      value={{
        isOffline,
        isHydrated,
        isSyncing,
        lastSyncedAt,
        pendingQueueCount,
        pendingTxQueueCount,
        needsConfirmationCount,
        pendingMediaItems,
        toggleOffline,
        syncNow,
        queueOfflineMedia,
        resolveMediaQueueItem,
        quickSheetOpen,
        setQuickSheetOpen,
        toastMessage,
        toastTone,
        showToast,
        profile,
        updateProfile,
        transactions,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        lands,
        addLand,
        updateLand,
        archiveLand,
        cycles,
        addCycle,
        updateCycle,
        deleteCycle,
        closeCycleHarvest,
        debts,
        addDebt,
        payDebt,
        deleteDebt,
        assets,
        addAsset,
        clearLocalCache,
      }}
    >
      {children}
    </SaktiAppContext.Provider>
  );
}

export function useSaktiApp() {
  const ctx = useContext(SaktiAppContext);
  if (!ctx) {
    throw new Error('useSaktiApp must be used inside SaktiAppProvider');
  }
  return ctx;
}
