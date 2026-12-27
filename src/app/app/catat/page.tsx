'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  Clock,
  HandCoins,
  Info,
  Lightbulb,
  Mic,
  Receipt,
  SquarePen,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge } from '@/components/app/AppIcons';
import { DateInputDmy } from '@/components/shared/DateInputDmy';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import {
  formatIdr,
  IDR_INPUT_MAX,
  isIdrInputOverflow,
  normalizeIdrInput,
  parseIdrInput,
} from '@/lib/calculations';
import type { TransactionIconKey } from '@/lib/demo-data';
import { compressImageForUpload } from '@/lib/offline/media-compress';
import type { AiExtractedTransaction } from '@/lib/validators/schemas';

type TabMode = 'manual' | 'foto' | 'suara';
type TxKind = 'out' | 'in' | 'debt';

interface CategoryOption {
  code: string;
  label: string;
  iconKey: TransactionIconKey;
}

interface SpeechRecognitionResultItem {
  0?: { transcript?: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const CATEGORIES: Record<TxKind, CategoryOption[]> = {
  out: [
    { code: 'COGS_FERTILIZER', label: 'Beli Pupuk', iconKey: 'fertilizer' },
    { code: 'COGS_SEED', label: 'Beli Bibit', iconKey: 'seedling' },
    { code: 'COGS_PESTICIDE', label: 'Pestisida', iconKey: 'fertilizer' },
    { code: 'COGS_LABOR', label: 'Upah Buruh', iconKey: 'labor' },
    { code: 'OPEX_RENT', label: 'Sewa Lahan', iconKey: 'receipt' },
    { code: 'OPEX_TRANSPORT', label: 'Ongkos Angkut', iconKey: 'receipt' },
    { code: 'ASSET_PURCHASE', label: 'Beli Alat Usaha', iconKey: 'receipt' },
    { code: 'OPEX_OTHER', label: 'Lainnya', iconKey: 'receipt' },
  ],
  in: [
    { code: 'REVENUE_HARVEST', label: 'Jual Hasil Panen', iconKey: 'wheat' },
    { code: 'REVENUE_OTHER', label: 'Pemasukan Lainnya', iconKey: 'coins' },
  ],
  debt: [
    { code: 'COGS_FERTILIZER', label: 'Kasbon Pupuk & Bibit', iconKey: 'fertilizer' },
    { code: 'COGS_LABOR', label: 'Kasbon Olah Lahan', iconKey: 'labor' },
    { code: 'REVENUE_HARVEST', label: 'Piutang Jual Panen', iconKey: 'wheat' },
    { code: 'OPEX_OTHER', label: 'Kasbon Lainnya', iconKey: 'receipt' },
  ],
};

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

const IDR_INPUT_ERROR = `Nominal maksimal ${formatIdr(IDR_INPUT_MAX)}.`;

function updateIdrField(
  raw: string,
  setValue: (value: string) => void,
  setError: (message: string | null) => void
) {
  if (isIdrInputOverflow(raw)) {
    setError(IDR_INPUT_ERROR);
    return;
  }
  setError(null);
  setValue(normalizeIdrInput(raw));
}

function CatatInner({ initialMode }: { initialMode: string | null }) {
  const router = useRouter();
  const {
    isOffline,
    isHydrated,
    lands,
    cycles,
    pendingMediaItems,
    queueOfflineMedia,
    resolveMediaQueueItem,
    addTransaction,
    addDebt,
    showToast,
  } = useSaktiApp();

  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultCycle = cycles.find((c) => c.status === 'active') ?? cycles[0];
  const defaultCycleOption =
    defaultCycle ? `${defaultCycle.landName} - ${defaultCycle.name}` : 'Arus Kas Umum (Tanpa Siklus)';

  const [activeTab, setActiveTab] = useState<TabMode>(
    initialMode === 'foto' || initialMode === 'suara' ? initialMode : 'manual'
  );
  const [showConfirm, setShowConfirm] = useState(initialMode === 'confirm');
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [showReceiptRef, setShowReceiptRef] = useState(initialMode === 'confirm');
  const [aiBusy, setAiBusy] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiConfidenceLabel, setAiConfidenceLabel] = useState('Perlu Pemeriksaan');
  const [activeQueueId, setActiveQueueId] = useState<number | null>(null);

  // Manual form state
  const [txKind, setTxKind] = useState<TxKind>(initialMode === 'kasbon' ? 'debt' : 'out');
  const [manualAmt, setManualAmt] = useState('');
  const [manualAmtError, setManualAmtError] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState(
    initialMode === 'kasbon' ? CATEGORIES.debt[0].code : 'COGS_FERTILIZER'
  );
  const [debtType, setDebtType] = useState<'payable' | 'receivable'>('payable');
  const [debtKind, setDebtKind] = useState<'cash_loan' | 'credit_purchase' | 'credit_sale'>(
    'credit_purchase'
  );
  const [debtParty, setDebtParty] = useState('');
  const [debtDue, setDebtDue] = useState('');
  const [manualQty, setManualQty] = useState('');
  const [manualUnit, setManualUnit] = useState('sak');
  const [manualDate, setManualDate] = useState(todayIso);
  const [manualNote, setManualNote] = useState('');
  const [manualCycleOverride, setManualCycleOverride] = useState<string | null>(null);

  // Photo AI state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedReceiptFile, setSelectedReceiptFile] = useState<File | null>(null);
  const [uploadedReceiptUrl, setUploadedReceiptUrl] = useState<string | null>(null);
  const [receiptHelper, setReceiptHelper] = useState(
    'Pilih atau ambil foto nota transaksi (dikompresi <= 1MB) lalu ekstrak otomatis dengan AI.'
  );

  // Voice AI state
  const [isRecording, setIsRecording] = useState(false);
  const [voiceTitle, setVoiceTitle] = useState('Ketuk mikrofon untuk mulai merekam');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const recordedBlobRef = useRef<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Confirm 1-Click form state
  const [cfType, setCfType] = useState<TxKind>('out');
  const [cfAmount, setCfAmount] = useState('');
  const [cfAmountError, setCfAmountError] = useState<string | null>(null);
  const [cfDate, setCfDate] = useState(todayIso);
  const [cfCategory, setCfCategory] = useState('COGS_FERTILIZER');
  const [cfQty, setCfQty] = useState('');
  const [cfUnit, setCfUnit] = useState('sak');
  const [cfCycleOverride, setCfCycleOverride] = useState<string | null>(null);
  const [cfDesc, setCfDesc] = useState('');
  const [aiSource, setAiSource] = useState<'Foto AI' | 'Suara AI'>('Foto AI');

  const manualCycle = manualCycleOverride ?? defaultCycleOption;
  const cfCycle = cfCycleOverride ?? defaultCycleOption;

  const switchTxKind = (next: TxKind) => {
    setTxKind(next);
    if (next === 'debt') {
      setSelectedCat(
        debtType === 'receivable' ? 'REVENUE_HARVEST' : 'COGS_FERTILIZER'
      );
      return;
    }
    setSelectedCat(CATEGORIES[next][0].code);
  };

  const handleDebtTypeChange = (next: 'payable' | 'receivable') => {
    setDebtType(next);
    if (next === 'receivable') {
      setDebtKind('credit_sale');
      setSelectedCat('REVENUE_HARVEST');
    } else {
      setDebtKind('credit_purchase');
      setSelectedCat((prev) => (prev.startsWith('REVENUE') ? 'COGS_FERTILIZER' : prev));
    }
  };

  const manualCategoryOptions =
    txKind === 'debt'
      ? CATEGORIES.debt.filter((cat) =>
          debtType === 'receivable'
            ? cat.code.startsWith('REVENUE')
            : !cat.code.startsWith('REVENUE')
        )
      : CATEGORIES[txKind];

  const handleOpenTab = (tab: TabMode) => {
    setShowConfirm(false);
    setActiveTab(tab);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setCompressing(true);
    try {
      const compressed = await compressImageForUpload(rawFile);
      setSelectedReceiptFile(compressed);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedReceiptUrl(reader.result);
          const kb = Math.max(1, Math.round(compressed.size / 1024));
          setReceiptHelper(`Foto "${compressed.name}" terkompresi (${kb} KB) dan siap dibaca AI.`);
        }
      };
      reader.readAsDataURL(compressed);
    } catch {
      setSelectedReceiptFile(rawFile);
    } finally {
      setCompressing(false);
    }
  };

  const applyAiExtractionToConfirm = (
    extracted: AiExtractedTransaction,
    sourceLabel: 'Foto AI' | 'Suara AI',
    queueId: number | null = null
  ) => {
    const kind: TxKind =
      extracted.type === 'income' ? 'in' : extracted.type === 'debt' ? 'debt' : 'out';
    setCfType(kind);
    setCfAmount(normalizeIdrInput(String(extracted.amountIdr)));
    setCfAmountError(null);
    setCfDate(extracted.transactionDate);
    setCfCategory(extracted.categoryCode);
    setCfQty(extracted.quantity != null ? String(extracted.quantity) : '');
    setCfUnit(extracted.unit ?? 'unit');
    setCfDesc(extracted.description);
    if (extracted.landHint) {
      const hint = extracted.landHint.toLowerCase();
      const matchedCycle = cycles.find((c) => {
        const land = c.landName.toLowerCase();
        const cycleName = c.name.toLowerCase();
        return (
          land.includes(hint) ||
          cycleName.includes(hint) ||
          hint.includes(land) ||
          hint.includes(cycleName)
        );
      });
      if (matchedCycle) {
        setCfCycleOverride(`${matchedCycle.landName} - ${matchedCycle.name}`);
      }
    }
    setAiSource(sourceLabel);
    setAiConfidenceLabel(`Keyakinan AI ${Math.round(extracted.confidenceScore * 100)}%`);
    setActiveQueueId(queueId);
    setIsFallbackMode(false);
    setShowReceiptRef(sourceLabel === 'Foto AI');
    setShowConfirm(true);
  };

  const openConfirmFromAi = (sourceLabel: string, fallback: boolean) => {
    setShowConfirm(true);
    setIsFallbackMode(fallback);
    setShowReceiptRef(sourceLabel.includes('Foto') || fallback);
    setAiSource(sourceLabel.includes('Suara') ? 'Suara AI' : 'Foto AI');
    setAiConfidenceLabel(fallback ? 'Mode Manual Cepat' : 'Keyakinan AI 96%');
    if (!fallback) {
      showToast(`Sakti selesai mengekstrak data dari ${sourceLabel}. Periksa lalu simpan.`);
    }
  };

  const handleAnalyzeReceipt = async () => {
    if (!selectedReceiptFile) {
      if (isOffline) {
        await queueOfflineMedia({
          type: 'media_receipt',
          blob: new Blob(['demo-receipt'], { type: 'image/jpeg' }),
          mimeType: 'image/jpeg',
        });
        showToast('Sedang offline! Contoh foto nota disimpan ke antrean perangkat.');
        return;
      }
      openConfirmFromAi('Foto Nota AI', false);
      return;
    }

    if (isOffline) {
      await queueOfflineMedia({
        type: 'media_receipt',
        blob: selectedReceiptFile,
        mimeType: selectedReceiptFile.type || 'image/jpeg',
      });
      showToast('Mode Offline: Foto nota disimpan aman ke IndexedDB. Otomatis diproses saat online.');
      return;
    }

    setAiBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedReceiptFile);
      const res = await fetch('/api/ai/parse-receipt', { method: 'POST', body: fd });
      const json = (await res.json()) as {
        ok?: boolean;
        fallbackManual?: boolean;
        data?: AiExtractedTransaction | null;
        provider?: string;
        error?: string;
      };

      if (res.ok && json.data) {
        applyAiExtractionToConfirm(json.data, 'Foto AI');
        showToast(`Nota berhasil dibaca (${json.provider ?? 'AI'}). Periksa lalu simpan.`);
      } else {
        openConfirmFromAi('Foto Nota', true);
        showToast(
          json.error ??
            'AI Vision belum aktif atau gagal membaca nota. Lanjutkan isi manual sambil melihat foto.',
          'error'
        );
      }
    } catch {
      openConfirmFromAi('Foto Nota', true);
      showToast('Gagal menghubungi AI Vision. Lanjutkan isi manual sambil melihat foto.', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const stopSpeechRecognition = () => {
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      speechRecognitionRef.current = null;
    }
  };

  const flushVoiceRecording = async (): Promise<Blob | null> => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    stopSpeechRecognition();

    const recorder = mediaRecorderRef.current;
    let blob = recordedBlobRef.current ?? recordedAudioBlob;

    if (recorder && recorder.state !== 'inactive') {
      blob = await new Promise<Blob | null>((resolve) => {
        const prevOnStop = recorder.onstop;
        const fallbackTimer = setTimeout(() => {
          resolve(recordedBlobRef.current);
        }, 500);
        recorder.onstop = (ev) => {
          if (typeof prevOnStop === 'function') prevOnStop.call(recorder, ev);
          clearTimeout(fallbackTimer);
          resolve(recordedBlobRef.current);
        };
        recorder.stop();
      });
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
    setVoiceTitle('Rekaman selesai! Klik tombol ekstrak di bawah.');
    return blob;
  };

  const stopVoiceRecording = () => {
    void flushVoiceRecording();
  };

  const toggleVoiceRecording = async () => {
    if (isRecording) {
      stopVoiceRecording();
      return;
    }

    recordedBlobRef.current = null;
    setRecordedAudioBlob(null);
    setVoiceTranscript('');
    setIsRecording(true);
    setVoiceTitle('Mendengarkan... (maks 45 detik) ketuk lagi untuk selesai');

    let speechStarted = false;
    if (typeof window !== 'undefined') {
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      const SpeechCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.lang = 'id-ID';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (ev) => {
            const text = Array.from({ length: ev.results.length }, (_, i) => ev.results[i]?.[0]?.transcript ?? '')
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            if (text) setVoiceTranscript(text);
          };
          recognition.onerror = () => {
            speechRecognitionRef.current = null;
          };
          recognition.onend = () => {
            speechRecognitionRef.current = null;
          };
          speechRecognitionRef.current = recognition;
          recognition.start();
          speechStarted = true;
        } catch {
          speechRecognitionRef.current = null;
        }
      }
    }

    // Attempt real browser microphone + MediaRecorder if available
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            recordedBlobRef.current = blob;
            setRecordedAudioBlob(blob);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        voiceTimerRef.current = setTimeout(() => stopVoiceRecording(), 45_000);
      } catch {
        if (!speechStarted) {
          setIsRecording(false);
          setVoiceTitle('Mikrofon belum diizinkan atau tidak ditemukan');
          showToast('Izin mikrofon ditolak atau tidak tersedia. Anda tetap bisa mengetik kalimat di kotak transkrip.', 'error');
        }
      }
    } else if (!speechStarted) {
      setIsRecording(false);
      setVoiceTitle('Mikrofon tidak didukung browser ini');
      showToast('Browser tidak mendukung rekam mikrofon. Ketik langsung kalimat transaksi di kotak transkrip.', 'error');
    }
  };

  const handleAnalyzeVoice = async () => {
    const audioBlob = isRecording ? await flushVoiceRecording() : (recordedBlobRef.current ?? recordedAudioBlob);
    const cleanTranscript = voiceTranscript.trim();

    if ((!audioBlob || audioBlob.size <= 100) && cleanTranscript.length < 3) {
      showToast('Rekaman suara atau transkrip masih kosong. Rekam suara atau ketik kalimat terlebih dahulu.', 'error');
      return;
    }

    if (isOffline) {
      await queueOfflineMedia({
        type: 'media_voice',
        blob: audioBlob ?? new Blob([cleanTranscript], { type: 'audio/webm' }),
        mimeType: audioBlob?.type || 'audio/webm',
        transcript: cleanTranscript,
      });
      showToast('Mode Offline: Rekaman suara disimpan ke antrean perangkat untuk diproses saat online.');
      return;
    }

    setAiBusy(true);
    try {
      let res: Response;
      if (cleanTranscript.length >= 3) {
        res = await fetch('/api/ai/parse-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript: cleanTranscript }),
        });
      } else {
        const fd = new FormData();
        fd.append('audio', new File([audioBlob!], 'suara.webm', { type: audioBlob!.type || 'audio/webm' }));
        fd.append('transcript', cleanTranscript);
        res = await fetch('/api/ai/parse-voice', { method: 'POST', body: fd });
      }

      const json = (await res.json()) as {
        ok?: boolean;
        data?: AiExtractedTransaction | null;
        provider?: string;
        error?: string;
      };

      if (res.ok && json.data) {
        if (json.data.transcript && cleanTranscript.length < 3) {
          setVoiceTranscript(json.data.transcript);
        }
        applyAiExtractionToConfirm(json.data, 'Suara AI');
        showToast(`Ucapan berhasil diekstrak (${json.provider ?? 'AI'}). Periksa lalu simpan.`);
      } else {
        openConfirmFromAi('Rekaman Suara', true);
        showToast(json.error ?? 'AI suara belum bisa mengekstrak otomatis. Silakan lengkapi manual.', 'error');
      }
    } catch {
      openConfirmFromAi('Rekaman Suara', true);
      showToast('Gagal menghubungi AI suara. Silakan lengkapi data transaksi secara manual.', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = parseIdrInput(manualAmt);
    if (amount > IDR_INPUT_MAX) {
      setManualAmtError(IDR_INPUT_ERROR);
      showToast(IDR_INPUT_ERROR, 'error');
      return;
    }
    if (amount <= 0) {
      showToast('Masukkan nominal transaksi lebih dari Rp 0.', 'error');
      return;
    }

    if (txKind === 'debt') {
      if (!debtParty.trim() || !debtDue) {
        showToast('Isi nama toko/pembeli dan tanggal jatuh tempo kasbon terlebih dahulu.', 'error');
        return;
      }
      const kind =
        debtType === 'receivable'
          ? ('credit_sale' as const)
          : debtKind === 'cash_loan'
            ? ('cash_loan' as const)
            : ('credit_purchase' as const);
      const activeCatObj =
        manualCategoryOptions.find((c) => c.code === selectedCat) ?? manualCategoryOptions[0];
      const matchedCycle =
        kind === 'cash_loan'
          ? undefined
          : cycles.find((c) => `${c.landName} - ${c.name}` === manualCycle);
      const landName =
        matchedCycle?.landName ??
        lands.find((l) => !l.archived && manualCycle.includes(l.name))?.name ??
        'Arus Kas Umum';
      const txIso = manualDate || todayIso;
      addDebt(
        {
          type: debtType,
          kind,
          counterparty: debtParty.trim(),
          description: `${manualNote.trim() || 'Catatan kasbon baru'}, jatuh tempo ${debtDue}`,
          dueDateLabel: debtDue,
          urgency: 'normal',
          dueBadgeText: 'Baru Dicatat',
          dueBadgeTone: 'green',
          totalAmountIdr: amount,
          paidAmountIdr: 0,
          footnote: manualCycle,
        },
        {
          dueDateIso: debtDue,
          isoDate: txIso,
          categoryCode: activeCatObj?.code,
          cropCycleId: matchedCycle?.id,
          landId: matchedCycle?.landId ?? (matchedCycle ? undefined : lands.find((l) => l.name === landName)?.id),
          landName,
          cycleLabel: manualCycle,
          txDescription: manualNote.trim() || undefined,
          iconKey: activeCatObj?.iconKey,
        }
      );
      showToast(`Kasbon "${debtParty.trim()}" tersimpan dengan pengingat jatuh tempo ${debtDue}.`);
      return;
    }

    const parsedQuantity = manualQty.trim() ? parseFloat(manualQty) : null;
    if (parsedQuantity !== null && (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0)) {
      showToast('Volume transaksi harus lebih besar dari 0 jika diisi.', 'error');
      return;
    }

    const activeCatObj = CATEGORIES[txKind].find((c) => c.code === selectedCat) ?? CATEGORIES[txKind][0];
    const matchedCycle = cycles.find((c) => `${c.landName} - ${c.name}` === manualCycle);
    const landName = matchedCycle?.landName ?? lands.find((l) => !l.archived && manualCycle.includes(l.name))?.name ?? 'Arus Kas Umum';
    const txIso = manualDate || todayIso;

    addTransaction(
      {
        description: manualNote.trim() || activeCatObj.label,
        amountIdr: amount,
        type: txKind === 'in' ? 'income' : 'expense',
        dateLabel: txIso,
        monthKey: txIso.slice(0, 7),
        landName,
        cycleLabel: manualCycle,
        methodLabel: 'Manual',
        methodTone: 'green',
        iconKey: activeCatObj.iconKey,
      },
      {
        isoDate: txIso,
        categoryCode: activeCatObj.code,
        cropCycleId: matchedCycle?.id,
        quantity: parsedQuantity,
        unit: parsedQuantity !== null ? manualUnit : null,
      }
    );
    setManualAmt('');
    setManualAmtError(null);
    setManualNote('');
    setManualQty('');
    showToast('Catatan transaksi tersimpan ke Buku Tani dan saldo diperbarui.');
  };

  const handleConfirmSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = parseIdrInput(cfAmount);
    if (amount > IDR_INPUT_MAX) {
      setCfAmountError(IDR_INPUT_ERROR);
      showToast(IDR_INPUT_ERROR, 'error');
      return;
    }
    if (amount <= 0) {
      showToast('Nominal konfirmasi harus lebih dari Rp 0.', 'error');
      return;
    }

    const parsedQuantity = cfQty.trim() ? parseFloat(cfQty) : null;
    if (parsedQuantity !== null && (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0)) {
      showToast('Volume konfirmasi harus lebih besar dari 0 jika diisi.', 'error');
      return;
    }

    const matchedCycle = cycles.find((c) => `${c.landName} - ${c.name}` === cfCycle);
    const landName = matchedCycle?.landName ?? lands.find((l) => !l.archived && cfCycle.includes(l.name))?.name ?? 'Arus Kas Umum';
    const txIso = cfDate || todayIso;

    setSubmitting(true);
    addTransaction(
      {
        description: cfDesc.trim() || 'Transaksi Terkonfirmasi AI',
        amountIdr: amount,
        type: cfType === 'in' ? 'income' : 'expense',
        dateLabel: txIso,
        monthKey: txIso.slice(0, 7),
        landName,
        cycleLabel: cfCycle,
        methodLabel: aiSource,
        methodTone: aiSource === 'Foto AI' ? 'gold' : 'blue',
        iconKey: cfType === 'in' ? 'wheat' : 'fertilizer',
      },
      {
        isoDate: txIso,
        categoryCode: cfCategory,
        cropCycleId: matchedCycle?.id,
        quantity: parsedQuantity,
        unit: parsedQuantity !== null ? cfUnit : null,
      }
    );
    if (activeQueueId != null) {
      void resolveMediaQueueItem(activeQueueId);
      setActiveQueueId(null);
    }
    showToast('Transaksi terkonfirmasi, tersimpan ke Buku Tani & memperbarui saldo.');
    setCfAmountError(null);
    setTimeout(() => router.push('/app/transaksi'), 450);
  };

  const cycleOptions = [
    ...cycles.map((c) => `${c.landName} - ${c.name}`),
    'Arus Kas Umum (Tanpa Siklus)',
  ];

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat formulir catat transaksi">
        <Skeleton className="mb-[14px] h-5 w-24" />
        <div className="mb-[22px] space-y-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="mb-5 h-12 w-80 max-w-full rounded-[15px]" />
        <div className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5 space-y-4">
          <Skeleton className="h-12 w-full rounded-[14px]" />
          <Skeleton className="h-14 w-full rounded-[13px]" />
          <div className="grid grid-cols-4 gap-2 max-[820px]:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-[14px]" />
            ))}
          </div>
          <Skeleton className="h-12 w-full rounded-[14px]" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-[14px]">
        <Link
          href="/app/transaksi"
          className="inline-flex items-center gap-2 py-1 text-[14px] font-extrabold text-muted transition hover:-translate-x-0.5 hover:text-brand-dark"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Kembali
        </Link>
      </div>

      <div className="mb-[22px]">
        <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
          <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Pencatatan 3 Metode
        </span>
        <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
          Catat Transaksi Cepat
        </h1>
        <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
          Pilih cara paling nyaman: tulis manual, foto nota, atau cukup ceritakan lewat suara.
        </p>
      </div>

      {/* Pending Offline Media Queue Banner */}
      {pendingMediaItems.some((m) => m.status === 'needs_confirmation' && m.aiResult) && (
        <div className="mb-4 rounded-[18px] border-2 border-brand-border bg-brand-pale px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-black text-brand-dark">
              <Clock className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              <span>
                {pendingMediaItems.filter((m) => m.status === 'needs_confirmation').length} Catatan
                Offline Selesai Diproses AI &amp; Menunggu Konfirmasi
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingMediaItems
                .filter((m) => m.status === 'needs_confirmation' && m.aiResult && m.id != null)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      applyAiExtractionToConfirm(
                        item.aiResult!,
                        item.type === 'media_voice' ? 'Suara AI' : 'Foto AI',
                        item.id!
                      )
                    }
                    className="btn-tactile btn-tactile-primary min-h-9 rounded-[10px] px-3 text-[12px]"
                  >
                    Periksa ({item.aiResult!.description.slice(0, 26)})
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div
        className="mb-5 grid w-full grid-cols-3 gap-[4px] rounded-[15px] bg-[#e9efe8] p-[5px] min-[760px]:inline-flex min-[760px]:w-auto min-[760px]:gap-[6px]"
        role="tablist"
      >
        {[
          { id: 'manual' as const, label: 'Manual', Icon: SquarePen },
          { id: 'foto' as const, label: 'Foto Nota AI', Icon: Camera },
          { id: 'suara' as const, label: 'Suara AI', Icon: Mic },
        ].map(({ id, label, Icon }) => {
          const isActive = !showConfirm && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleOpenTab(id)}
              className={`inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[11px] px-1 text-[11px] font-extrabold whitespace-nowrap transition min-[760px]:flex-row min-[760px]:gap-[7px] min-[760px]:px-4 min-[760px]:text-[13px] ${
                isActive
                  ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.08)]'
                  : 'bg-transparent text-muted hover:text-ink'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 min-[760px]:h-4 min-[760px]:w-4 ${isActive ? 'text-brand' : ''}`}
                strokeWidth={2.25}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MANUAL */}
      {!showConfirm && activeTab === 'manual' && (
        <section className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <form onSubmit={handleManualSubmit}>
            <div className="mb-[18px] grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => switchTxKind('out')}
                className={`inline-flex min-h-12 items-center justify-center gap-[7px] rounded-[13px] border-2 text-[13px] font-extrabold whitespace-nowrap transition max-[760px]:flex-col max-[760px]:gap-0.5 max-[760px]:px-1 max-[760px]:text-[11px] ${
                  txKind === 'out'
                    ? 'border-brand bg-brand-pale text-brand-dark'
                    : 'border-line bg-[#fbfdfb] text-muted'
                }`}
              >
                <TrendingDown className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Uang Keluar
              </button>
              <button
                type="button"
                onClick={() => switchTxKind('in')}
                className={`inline-flex min-h-12 items-center justify-center gap-[7px] rounded-[13px] border-2 text-[13px] font-extrabold whitespace-nowrap transition max-[760px]:flex-col max-[760px]:gap-0.5 max-[760px]:px-1 max-[760px]:text-[11px] ${
                  txKind === 'in'
                    ? 'border-brand bg-brand-pale text-brand-dark'
                    : 'border-line bg-[#fbfdfb] text-muted'
                }`}
              >
                <TrendingUp className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Uang Masuk
              </button>
              <button
                type="button"
                onClick={() => switchTxKind('debt')}
                className={`inline-flex min-h-12 items-center justify-center gap-[7px] rounded-[13px] border-2 text-[13px] font-extrabold whitespace-nowrap transition max-[760px]:flex-col max-[760px]:gap-0.5 max-[760px]:px-1 max-[760px]:text-[11px] ${
                  txKind === 'debt'
                    ? 'border-brand bg-brand-pale text-brand-dark'
                    : 'border-line bg-[#fbfdfb] text-muted'
                }`}
              >
                <HandCoins className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Kasbon
              </button>
            </div>

            <div className="mb-[18px]">
              <div
                className={`flex items-center gap-[10px] rounded-2xl border-2 bg-[#fbfdfb] px-4 py-3 focus-within:border-brand focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(46,164,79,0.14)] ${
                  manualAmtError ? 'border-danger' : 'border-line'
                }`}
              >
                <span className="text-[20px] font-black text-muted">Rp</span>
                <label htmlFor="manualAmt" className="sr-only">
                  Nominal transaksi
                </label>
                <input
                  id="manualAmt"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9.]*"
                  autoComplete="off"
                  value={manualAmt}
                  onChange={(e) => updateIdrField(e.target.value, setManualAmt, setManualAmtError)}
                  aria-invalid={manualAmtError ? true : undefined}
                  aria-describedby={manualAmtError ? 'manualAmtError' : undefined}
                  required
                  className="w-full border-0 bg-transparent text-[28px] font-black text-ink tabular-nums focus:outline-none"
                />
              </div>
              {manualAmtError && (
                <p id="manualAmtError" role="alert" className="mt-[6px] mb-0 text-[12px] font-bold text-danger">
                  {manualAmtError}
                </p>
              )}
            </div>

            {/* Panel Dinamis Kasbon */}
            {txKind === 'debt' && (
              <>
                <div className="mb-[18px] grid grid-cols-4 gap-[14px] max-[900px]:grid-cols-2 max-[760px]:grid-cols-1">
                  <div>
                    <label htmlFor="debtType" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                      Jenis Kasbon
                    </label>
                    <select
                      id="debtType"
                      value={debtType}
                      onChange={(e) => handleDebtTypeChange(e.target.value as 'payable' | 'receivable')}
                      className={INPUT_CLASS}
                    >
                      <option value="payable">Utang Saya (Belum Bayar)</option>
                      <option value="receivable">Piutang Pembeli (Belum Dibayar)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="debtKind" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                      Bentuk Kasbon
                    </label>
                    <select
                      id="debtKind"
                      value={debtKind}
                      onChange={(e) =>
                        setDebtKind(e.target.value as 'cash_loan' | 'credit_purchase' | 'credit_sale')
                      }
                      className={INPUT_CLASS}
                    >
                      {debtType === 'receivable' ? (
                        <option value="credit_sale">Penjualan Tempo</option>
                      ) : (
                        <>
                          <option value="credit_purchase">Beli Tempo</option>
                          <option value="cash_loan">Pinjam Uang Tunai</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="debtParty" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                      Nama Toko / Pembeli
                    </label>
                    <input
                      id="debtParty"
                      type="text"
                      value={debtParty}
                      onChange={(e) => setDebtParty(e.target.value)}
                      placeholder="Contoh: Toko Tani Makmur"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="debtDue" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                      Tanggal Jatuh Tempo
                    </label>
                    <DateInputDmy
                      id="debtDue"
                      value={debtDue}
                      onChange={setDebtDue}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <p className="mb-[18px] rounded-[13px] border-[1.5px] border-line bg-[#fbfdfb] px-[14px] py-3 text-[12.5px] font-bold text-muted">
                  {debtKind === 'cash_loan'
                    ? 'Pinjaman tunai menambah kas sebagai pembiayaan, bukan pendapatan. Bayar pokoknya mengurangi kas, bukan biaya usaha.'
                    : debtKind === 'credit_purchase'
                      ? 'Beli tempo dicatat sebagai biaya usaha tanpa mengurangi kas. Kas berkurang saat pokok kasbon dibayar.'
                      : 'Penjualan tempo diakui sebagai pendapatan saat piutang dibuat. Pelunasan nanti hanya menambah kas, bukan laba baru.'}
                </p>
              </>
            )}

            {(txKind !== 'debt' || debtKind !== 'cash_loan') && (
              <div className="mb-[18px]">
                <label htmlFor="manualCategory" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Pilih Kategori
                </label>
                <select
                  id="manualCategory"
                  value={selectedCat}
                  onChange={(e) => setSelectedCat(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {manualCategoryOptions.map((cat) => (
                    <option key={cat.code} value={cat.code}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-[14px] grid grid-cols-3 gap-[14px] max-[760px]:grid-cols-1">
              <div>
                <label htmlFor="manualQty" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Jumlah / Volume (Opsional)
                </label>
                <input
                  id="manualQty"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualQty}
                  onChange={(e) => setManualQty(e.target.value)}
                  placeholder="Contoh: 3 atau 1000"
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="manualUnit" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Satuan
                </label>
                <select
                  id="manualUnit"
                  value={manualUnit}
                  onChange={(e) => setManualUnit(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="kg">Kilogram (kg)</option>
                  <option value="sak">Sak / Karung</option>
                  <option value="liter">Liter</option>
                  <option value="hari_kerja">Hari Kerja (HOK)</option>
                  <option value="unit">Unit / Paket</option>
                </select>
              </div>
              <div>
                <label htmlFor="manualDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Transaksi
                </label>
                <DateInputDmy
                  id="manualDate"
                  value={manualDate}
                  onChange={setManualDate}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[14px] max-[760px]:grid-cols-1">
              <div>
                <label htmlFor="manualNote" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Catatan Singkat
                </label>
                <input
                  id="manualNote"
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Contoh: Beli pupuk urea 3 sak di Toko Makmur"
                  className={INPUT_CLASS}
                />
              </div>
              {!(txKind === 'debt' && debtKind === 'cash_loan') && (
                <div>
                  <label htmlFor="manualCycle" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                    Lahan / Siklus Tanam (Opsional)
                  </label>
                  <select
                    id="manualCycle"
                    value={manualCycle}
                    onChange={(e) => setManualCycleOverride(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {cycleOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => router.push('/app/transaksi')}
                className="btn-tactile btn-tactile-outline btn-tactile-sm"
              >
                Batal
              </button>
              <button type="submit" className="btn-tactile btn-tactile-primary btn-tactile-sm">
                {txKind === 'debt' ? (
                  <>
                    <HandCoins className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Simpan ke Daftar Kasbon
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Simpan ke Buku Tani
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: FOTO NOTA AI */}
      {!showConfirm && activeTab === 'foto' && (
        <section className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <div className="rounded-[18px] border-2 border-dashed border-[#b7d7bc] bg-[#f4faf4] px-5 py-[26px] text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Unggah foto nota"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={compressing || aiBusy}
              aria-label={uploadedReceiptUrl ? 'Ganti foto nota' : 'Pilih atau ambil foto nota'}
              className="mx-auto mb-4 block w-[min(290px,100%)] rounded-[14px] border-2 border-line bg-white px-[18px] py-4 text-left text-[12px] shadow-[0_10px_24px_rgba(20,37,26,0.06)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploadedReceiptUrl ? (
                // Local FileReader preview data URL
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={uploadedReceiptUrl}
                  alt="Pratinjau foto nota"
                  width={260}
                  height={220}
                  className="block max-h-[220px] w-full rounded-[9px] object-cover"
                />
              ) : (
                <div className="py-5 text-center text-muted">
                  <Camera className="mx-auto mb-2 h-8 w-8 text-gold-ink" strokeWidth={2} aria-hidden="true" />
                  <p className="m-0 text-[13px] font-extrabold text-ink">Belum ada foto nota dipilih</p>
                  <p className="mt-1 mb-0 text-[11.5px] font-bold text-muted">Format JPG, PNG, atau WebP</p>
                </div>
              )}
            </button>

            <p className="mb-[14px] text-[14px] font-bold text-muted">{receiptHelper}</p>

            <div className="flex flex-wrap items-center justify-center gap-[10px]">
              <button
                type="button"
                disabled={aiBusy || compressing}
                aria-busy={aiBusy}
                onClick={handleAnalyzeReceipt}
                className="btn-tactile btn-tactile-primary"
              >
                {aiBusy ? (
                  <>
                    <ButtonSpinner /> Membaca Nota...
                  </>
                ) : (
                  <>
                    <Lightbulb className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Baca Nota dengan AI
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: SUARA AI */}
      {!showConfirm && activeTab === 'suara' && (
        <section className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <div className="rounded-[18px] border-2 border-line bg-[#fbfdfb] px-5 py-7 text-center">
            <button
              type="button"
              aria-label={isRecording ? 'Hentikan rekaman suara' : 'Mulai rekam suara'}
              onClick={toggleVoiceRecording}
              className={`inline-grid h-[92px] w-[92px] place-items-center rounded-full border-0 transition active:translate-y-[3px] ${
                isRecording
                  ? 'bg-gold text-brand-deep shadow-[0_0_0_10px_rgba(245,185,66,0.22),0_6px_0_var(--yellow-dark)]'
                  : 'bg-brand text-white shadow-[0_6px_0_var(--green-dark),0_14px_28px_rgba(46,164,79,0.28)]'
              }`}
            >
              <Mic className="h-8 w-8" strokeWidth={2.25} aria-hidden="true" />
            </button>

            <p className="mt-[14px] mb-1 text-[16px] font-black text-ink">{voiceTitle}</p>
            <p className="m-0 text-[13px] font-bold text-muted">
              Durasi maksimal 45 detik, otomatis masuk antrean jika offline
            </p>

            <div className="mx-auto my-4 max-w-[520px] text-left">
              <label htmlFor="voiceTranscriptInput" className="mb-1.5 block text-[12px] font-extrabold text-muted">
                Transkrip / Kalimat Ucapan (dapat disesuaikan langsung)
              </label>
              <textarea
                id="voiceTranscriptInput"
                rows={2}
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder="Ketuk mikrofon lalu ucapkan transaksi Anda (atau ketik langsung di sini)..."
                className="w-full rounded-[14px] border-[1.5px] border-gold-border bg-gold-soft px-4 py-3 text-[13px] leading-[1.55] font-bold text-[#5e4b1f] placeholder:text-[#8c7335]/70 focus:border-brand focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={aiBusy}
              aria-busy={aiBusy}
              onClick={handleAnalyzeVoice}
              className="btn-tactile btn-tactile-primary"
            >
              {aiBusy ? (
                <>
                  <ButtonSpinner /> Mengekstrak Ucapan...
                </>
              ) : (
                <>
                  <Lightbulb className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Ekstrak Ucapan ke
                  Konfirmasi 1-Klik
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* LAYAR KONFIRMASI 1-KLIK */}
      {showConfirm && (
        <section
          className="rounded-[22px] border-2 border-brand bg-white px-6 py-[22px] shadow-[0_16px_36px_rgba(46,164,79,0.1)]"
          aria-label="Layar konfirmasi 1-klik"
        >
          <div
            className={`mb-4 flex flex-wrap items-center justify-between gap-[10px] rounded-[13px] px-[14px] py-3 text-[13px] font-extrabold ${
              isFallbackMode
                ? 'border border-gold-border bg-gold-soft text-gold-ink'
                : 'bg-brand-pale text-brand-dark'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {isFallbackMode ? (
                <Info className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <Lightbulb className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              )}
              {isFallbackMode
                ? 'Lengkapi Manual Sambil Melihat Foto Nota'
                : 'Hasil Pembacaan AI Siap Diperiksa'}
            </span>
            <MethodBadge
              label={isFallbackMode ? 'Mode Manual Cepat' : aiConfidenceLabel}
              tone={isFallbackMode ? 'gold' : 'green'}
            />
          </div>

          {showReceiptRef && (
            <div className="mb-4 flex flex-wrap items-center gap-[14px] rounded-[14px] border-[1.5px] border-line bg-canvas px-[14px] py-3">
              <div className="grid h-[68px] w-[68px] flex-none place-items-center overflow-hidden rounded-[10px] border-[1.5px] border-line bg-white text-brand-dark">
                {uploadedReceiptUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={uploadedReceiptUrl}
                    alt="Lampiran nota"
                    width={68}
                    height={68}
                    className="block h-full w-full object-cover"
                  />
                ) : (
                  <Receipt className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
                )}
              </div>
              <div className="min-w-[200px] flex-1">
                <b className="block text-[14px] font-black text-ink">Lampiran Foto Nota Tersimpan</b>
                <small className="text-[12px] font-bold text-muted">
                  Cocokkan nominal &amp; rincian dari foto nota di samping sebelum menyimpan ke Buku Tani.
                </small>
              </div>
            </div>
          )}

          <form onSubmit={handleConfirmSubmit}>
            <div className="mb-[14px] grid grid-cols-3 gap-[14px] max-[760px]:grid-cols-1">
              <div>
                <label htmlFor="cfType" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Jenis Transaksi
                </label>
                <select
                  id="cfType"
                  value={cfType}
                  onChange={(e) => setCfType(e.target.value as TxKind)}
                  className={INPUT_CLASS}
                >
                  <option value="out">Uang Keluar (Tunai)</option>
                  <option value="in">Uang Masuk (Tunai)</option>
                  <option value="debt">Kasbon / Belum Lunas</option>
                </select>
              </div>
              <div>
                <label htmlFor="cfAmount" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Nominal (Rp)
                </label>
                <input
                  id="cfAmount"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9.]*"
                  autoComplete="off"
                  value={cfAmount}
                  onChange={(e) => updateIdrField(e.target.value, setCfAmount, setCfAmountError)}
                  aria-invalid={cfAmountError ? true : undefined}
                  aria-describedby={cfAmountError ? 'cfAmountError' : undefined}
                  required
                  className={`${INPUT_CLASS} tabular-nums`}
                />
                {cfAmountError && (
                  <p id="cfAmountError" role="alert" className="mt-[6px] mb-0 text-[12px] font-bold text-danger">
                    {cfAmountError}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="cfDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Transaksi
                </label>
                <DateInputDmy
                  id="cfDate"
                  value={cfDate}
                  onChange={setCfDate}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mb-[14px] grid grid-cols-3 gap-[14px] max-[760px]:grid-cols-1">
              <div>
                <label htmlFor="cfCategory" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Kategori Akuntansi
                </label>
                <select
                  id="cfCategory"
                  value={cfCategory}
                  onChange={(e) => setCfCategory(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="COGS_FERTILIZER">Beli Pupuk (Biaya Produksi)</option>
                  <option value="COGS_SEED">Beli Bibit / Benih</option>
                  <option value="COGS_PESTICIDE">Pestisida &amp; Obat</option>
                  <option value="COGS_LABOR">Upah Buruh Tani</option>
                  <option value="OPEX_RENT">Bayar Sewa Lahan</option>
                  <option value="OPEX_TRANSPORT">Ongkos Angkut</option>
                  <option value="ASSET_PURCHASE">Beli Alat / Aset Usaha</option>
                  <option value="REVENUE_HARVEST">Jual Hasil Panen</option>
                </select>
              </div>
              <div>
                <label htmlFor="cfQty" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Jumlah (Opsional)
                </label>
                <input
                  id="cfQty"
                  type="number"
                  step="0.1"
                  value={cfQty}
                  onChange={(e) => setCfQty(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="cfUnit" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Satuan
                </label>
                <select
                  id="cfUnit"
                  value={cfUnit}
                  onChange={(e) => setCfUnit(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="sak">Sak / Karung</option>
                  <option value="kg">Kilogram (kg)</option>
                  <option value="liter">Liter</option>
                  <option value="hari_kerja">Hari Kerja (HOK)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[14px] max-[760px]:grid-cols-1">
              <div>
                <label htmlFor="cfCycle" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Lahan / Siklus Cocok
                </label>
                <select
                  id="cfCycle"
                  value={cfCycle}
                  onChange={(e) => setCfCycleOverride(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {cycleOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cfDesc" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Deskripsi Catatan
                </label>
                <input
                  id="cfDesc"
                  type="text"
                  value={cfDesc}
                  onChange={(e) => setCfDesc(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mt-[18px] flex flex-wrap gap-[10px]">
              <button
                type="button"
                onClick={() => handleOpenTab('manual')}
                className="btn-tactile btn-tactile-outline"
              >
                Ulangi
              </button>
              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                className="btn-tactile btn-tactile-primary flex-1"
              >
                {submitting ? (
                  <>
                    <ButtonSpinner /> Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCheck className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Konfirmasi &amp; Simpan
                    ke Buku Tani
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

function CatatContent() {
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode');
  return <CatatInner key={mode ?? 'manual'} initialMode={mode} />;
}

export default function CatatPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-12 w-80 max-w-full rounded-[15px]" />
          <Skeleton className="h-72 w-full rounded-[20px]" />
        </div>
      }
    >
      <CatatContent />
    </Suspense>
  );
}
