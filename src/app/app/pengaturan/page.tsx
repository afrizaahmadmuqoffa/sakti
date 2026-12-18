'use client';

import { useState } from 'react';
import {
  Check,
  CloudSun,
  Info,
  MapPin,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useSaktiApp, type ToastTone } from '@/components/app/SaktiAppProvider';
import {
  RegionSelectFields,
  type RegionSelectionValue,
} from '@/components/shared/RegionSelectFields';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import { COMMODITY_OPTIONS } from '@/lib/regions';
import { getInitials } from '@/lib/calculations';
import type { FarmerProfile } from '@/lib/demo-data';

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

function ProfileSettingsForm({
  profile,
  isOffline,
  updateProfile,
  showToast,
}: {
  profile: FarmerProfile;
  isOffline: boolean;
  updateProfile: (next: FarmerProfile) => void;
  showToast: (msg: string, tone?: ToastTone) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [commodity, setCommodity] = useState(profile.commodity);
  const [region, setRegion] = useState<RegionSelectionValue>({
    province: profile.province,
    regency: profile.regency,
    district: profile.district,
    villageName: profile.villageName,
    adm4: profile.adm4,
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      showToast('Nama lengkap minimal 2 karakter.', 'error');
      return;
    }

    const nextProfile: FarmerProfile = {
      ...profile,
      fullName: cleanName,
      phone: phone.trim() || '-',
      commodity,
      province: region.province,
      regency: region.regency,
      district: region.district,
      villageName: region.villageName,
      adm4: region.adm4,
    };
    updateProfile(nextProfile);

    if (!isOffline) {
      setSaving(true);
      try {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: cleanName,
            phoneNumber: nextProfile.phone,
            primaryCommodity: commodity,
            provinceName: region.province,
            regencyName: region.regency,
            districtName: region.district,
            villageName: region.villageName,
            bmkgAdm4Code: region.adm4,
          }),
        });
      } catch {
        // Saved locally in Dexie
      } finally {
        setSaving(false);
      }
    }

    showToast(`Profil "${cleanName}" & lokasi ${region.villageName} (ADM4: ${region.adm4}) berhasil disimpan.`);
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-[14px] grid grid-cols-2 gap-[14px] max-[620px]:grid-cols-1">
        <div>
          <label htmlFor="farmerName" className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Nama Lengkap
          </label>
          <input
            id="farmerName"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="farmerPhone" className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Nomor HP / WhatsApp
          </label>
          <input
            id="farmerPhone"
            type="text"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label htmlFor="mainCommodity" className="mb-[6px] block text-[13px] font-extrabold text-ink">
          Komoditas Utama
        </label>
        <select
          id="mainCommodity"
          value={commodity}
          onChange={(e) => setCommodity(e.target.value)}
          className={INPUT_CLASS}
        >
          {COMMODITY_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-[22px] mb-4 flex flex-wrap items-center justify-between gap-[10px] border-t-[1.5px] border-line pt-5">
        <h3 className="m-0 inline-flex items-center gap-2 text-[15px] font-black text-ink">
          <MapPin className="h-4 w-4 text-brand-dark" strokeWidth={2.25} aria-hidden="true" /> Lokasi Desa (BMKG
          ADM4)
        </h3>
        <span className="inline-flex items-center gap-[6px] rounded-full border border-[#b5d8bf] bg-brand-pale px-[11px] py-[5px] font-mono text-[11.5px] font-extrabold text-brand-dark tabular-nums">
          <CloudSun className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> ADM4: {region.adm4}
        </span>
      </div>

      <RegionSelectFields value={region} onChange={setRegion} idPrefix="settings" />

      <div className="mt-[14px] flex items-start gap-[9px] rounded-[13px] border-[1.5px] border-line bg-[#f8faf7] px-[13px] py-[11px] text-[12.5px] leading-[1.55] font-bold text-muted">
        <Info className="mt-0.5 h-4 w-4 flex-none text-brand-dark" strokeWidth={2.25} aria-hidden="true" />
        <span>
          Kode wilayah ADM4 digunakan untuk menarik prakiraan cuaca 3 harian dari API Publik BMKG serta referensi
          harga komoditas sekitar.
        </span>
      </div>

      <div className="mt-[22px] flex items-center justify-end gap-3 border-t-[1.5px] border-line pt-[18px] max-[620px]:flex-col max-[620px]:items-stretch">
        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          className="btn-tactile btn-tactile-primary max-[620px]:w-full"
        >
          {saving ? (
            <ButtonSpinner />
          ) : (
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          )}{' '}
          {saving ? 'Menyimpan...' : 'Simpan Profil & Lokasi'}
        </button>
      </div>
    </form>
  );
}

export default function PengaturanPage() {
  const { isOffline, isHydrated, isSyncing, profile, updateProfile, syncNow, clearLocalCache, showToast } =
    useSaktiApp();
  const [reloading, setReloading] = useState(false);

  const handleReloadServer = async () => {
    setReloading(true);
    try {
      await clearLocalCache();
    } finally {
      setReloading(false);
    }
  };

  const shortRegency = profile.regency.replace(/^Kab\.\s*/i, '');

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat Pengaturan">
        <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex gap-[10px]">
            <Skeleton className="h-11 w-44 rounded-[14px]" />
            <Skeleton className="h-11 w-44 rounded-[14px]" />
          </div>
        </div>
        <div className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5 space-y-5">
          <Skeleton className="h-5 w-48" />
          <div className="flex items-center gap-[14px] rounded-2xl border-[1.5px] border-[#c3e4cd] bg-brand-pale px-4 py-[14px]">
            <Skeleton className="h-[54px] w-[54px] rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-52" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-[14px] max-[620px]:grid-cols-1">
            <Skeleton className="h-12 w-full rounded-[13px]" />
            <Skeleton className="h-12 w-full rounded-[13px]" />
            <Skeleton className="h-12 w-full rounded-[13px]" />
            <Skeleton className="h-12 w-full rounded-[13px]" />
          </div>
          <Skeleton className="h-12 w-52 ml-auto rounded-[14px]" />
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <header className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Akun &amp;
            Preferensi
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Pengaturan
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            Kelola profil petani dan lokasi desa untuk prakiraan cuaca BMKG dalam satu tempat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <button
            type="button"
            disabled={isSyncing || reloading}
            aria-busy={isSyncing}
            onClick={() => void syncNow(false)}
            className="btn-tactile btn-tactile-outline btn-tactile-sm"
          >
            {isSyncing ? (
              <ButtonSpinner />
            ) : (
              <RefreshCw className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            )}{' '}
            {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
          </button>
          <button
            type="button"
            disabled={reloading || isSyncing}
            aria-busy={reloading}
            onClick={() => void handleReloadServer()}
            className="btn-tactile btn-tactile-outline btn-tactile-sm"
          >
            {reloading ? (
              <ButtonSpinner />
            ) : (
              <RotateCcw className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            )}{' '}
            {reloading ? 'Memuat Ulang...' : 'Muat Ulang dari Server'}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-[18px]">
        <section
          className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5"
          aria-labelledby="profileCardTitle"
        >
          <div className="mb-[14px] flex items-center justify-between gap-3">
            <h2 id="profileCardTitle" className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
              Profil Petani &amp; Lokasi Desa
            </h2>
          </div>

          <div className="mb-5 flex items-center gap-[14px] rounded-2xl border-[1.5px] border-[#c3e4cd] bg-brand-pale px-4 py-[14px]">
            <div className="grid h-[54px] w-[54px] flex-none place-items-center rounded-2xl bg-brand-nav text-[20px] font-black text-white">
              {getInitials(profile.fullName)}
            </div>
            <div>
              <h3 className="mb-0.5 text-[17px] font-black text-ink">{profile.fullName}</h3>
              <p className="m-0 text-[12.5px] font-bold text-brand-dark">
                {profile.commodity} | {profile.villageName}, {shortRegency}
              </p>
            </div>
          </div>

          <ProfileSettingsForm
            key={`${profile.fullName}|${profile.adm4}|${profile.phone}|${profile.commodity}`}
            profile={profile}
            isOffline={isOffline}
            updateProfile={updateProfile}
            showToast={showToast}
          />
        </section>
      </div>
    </div>
  );
}
