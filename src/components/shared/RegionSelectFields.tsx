'use client';

import { useEffect, useRef, useState } from 'react';

export interface RegionSelectionValue {
  province: string;
  regency: string;
  district: string;
  villageName: string;
  adm4: string;
}

interface RegionOption {
  code: string;
  name: string;
}

interface RegionHierarchyDto {
  provinceCode: string;
  regencyCode: string;
  districtCode: string;
  adm4: string;
  provinceName: string;
  regencyName: string;
  districtName: string;
  villageName: string;
  provinces: RegionOption[];
  regencies: RegionOption[];
  districts: RegionOption[];
  villages: RegionOption[];
}

interface RegionSelectFieldsProps {
  value: RegionSelectionValue;
  onChange: (next: RegionSelectionValue) => void;
  idPrefix?: string;
}

const SELECT_CLASS =
  'min-h-[49px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink transition focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none disabled:cursor-wait disabled:opacity-65';

const hierarchyCache = new Map<string, RegionHierarchyDto>();

async function fetchRegionHierarchy(query: URLSearchParams): Promise<RegionHierarchyDto> {
  const key = query.toString();
  const cached = hierarchyCache.get(key);
  if (cached) return cached;

  const res = await fetch(`/api/regions?${key}`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as RegionHierarchyDto & { ok?: boolean };
  hierarchyCache.set(key, data);
  return data;
}

export function RegionSelectFields({ value, onChange, idPrefix = 'reg' }: RegionSelectFieldsProps) {
  const [hierarchy, setHierarchy] = useState<RegionHierarchyDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const requestSeqRef = useRef(0);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let active = true;
    const seq = ++requestSeqRef.current;

    const params = new URLSearchParams();
    if (value.adm4) params.set('adm4', value.adm4);
    if (value.province) params.set('province', value.province);
    if (value.regency) params.set('regency', value.regency);
    if (value.district) params.set('district', value.district);

    fetchRegionHierarchy(params)
      .then((data) => {
        if (!active || seq !== requestSeqRef.current) return;
        setHierarchy(data);
        setLoadFailed(false);
        if (data.adm4 && data.adm4 !== value.adm4) {
          onChangeRef.current({
            province: data.provinceName,
            regency: data.regencyName,
            district: data.districtName,
            villageName: data.villageName,
            adm4: data.adm4,
          });
        }
      })
      .catch(() => {
        if (!active || seq !== requestSeqRef.current) return;
        setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, [value.adm4, value.province, value.regency, value.district]);

  const applyCascade = async (params: URLSearchParams) => {
    const seq = ++requestSeqRef.current;
    setBusy(true);
    setLoadFailed(false);
    try {
      const data = await fetchRegionHierarchy(params);
      if (seq !== requestSeqRef.current) return;
      setHierarchy(data);
      onChange({
        province: data.provinceName,
        regency: data.regencyName,
        district: data.districtName,
        villageName: data.villageName,
        adm4: data.adm4,
      });
    } catch {
      if (seq === requestSeqRef.current) {
        setLoadFailed(true);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setBusy(false);
      }
    }
  };

  const provinces = hierarchy?.provinces.length
    ? hierarchy.provinces
    : [{ code: 'fallback-prov', name: value.province || 'Jawa Tengah' }];
  const regencies = hierarchy?.regencies.length
    ? hierarchy.regencies
    : [{ code: 'fallback-reg', name: value.regency || 'Kab. Sragen' }];
  const districts = hierarchy?.districts.length
    ? hierarchy.districts
    : [{ code: 'fallback-dist', name: value.district || 'Karangmalang' }];
  const villages = hierarchy?.villages.length
    ? hierarchy.villages
    : [{ code: value.adm4 || '33.14.09.2001', name: value.villageName || 'Karangmalang' }];

  const selectedProvinceCode = hierarchy?.provinceCode ?? provinces[0].code;
  const selectedRegencyCode = hierarchy?.regencyCode ?? regencies[0].code;
  const selectedDistrictCode = hierarchy?.districtCode ?? districts[0].code;
  const selectedAdm4 = hierarchy?.adm4 ?? villages[0].code;

  return (
    <div>
      <div className="grid grid-cols-2 gap-[14px] max-[760px]:grid-cols-1 max-[760px]:gap-3">
        <div>
          <label htmlFor={`${idPrefix}-prov`} className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Provinsi
          </label>
          <select
            id={`${idPrefix}-prov`}
            className={SELECT_CLASS}
            value={selectedProvinceCode}
            disabled={busy || !hierarchy}
            onChange={(e) => {
              const params = new URLSearchParams({ provinceCode: e.target.value });
              void applyCascade(params);
            }}
          >
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-regency`} className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Kabupaten / Kota
          </label>
          <select
            id={`${idPrefix}-regency`}
            className={SELECT_CLASS}
            value={selectedRegencyCode}
            disabled={busy || !hierarchy}
            onChange={(e) => {
              const params = new URLSearchParams({
                provinceCode: selectedProvinceCode,
                regencyCode: e.target.value,
              });
              void applyCascade(params);
            }}
          >
            {regencies.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-district`} className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Kecamatan
          </label>
          <select
            id={`${idPrefix}-district`}
            className={SELECT_CLASS}
            value={selectedDistrictCode}
            disabled={busy || !hierarchy}
            onChange={(e) => {
              const params = new URLSearchParams({
                provinceCode: selectedProvinceCode,
                regencyCode: selectedRegencyCode,
                districtCode: e.target.value,
              });
              void applyCascade(params);
            }}
          >
            {districts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-village`} className="mb-[6px] block text-[13px] font-extrabold text-ink">
            Desa / Kelurahan
          </label>
          <select
            id={`${idPrefix}-village`}
            className={SELECT_CLASS}
            value={selectedAdm4}
            disabled={busy || !hierarchy}
            onChange={(e) => {
              const nextVillage = villages.find((v) => v.code === e.target.value);
              if (!nextVillage || !hierarchy) return;
              const nextHierarchy: RegionHierarchyDto = {
                ...hierarchy,
                adm4: nextVillage.code,
                villageName: nextVillage.name,
              };
              setHierarchy(nextHierarchy);
              onChange({
                province: hierarchy.provinceName,
                regency: hierarchy.regencyName,
                district: hierarchy.districtName,
                villageName: nextVillage.name,
                adm4: nextVillage.code,
              });
            }}
          >
            {villages.map((v) => (
              <option key={v.code} value={v.code}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(busy || (!hierarchy && !loadFailed)) && (
        <p className="mt-2 mb-0 text-[12px] font-bold text-muted" role="status">
          Memuat daftar wilayah Indonesia...
        </p>
      )}
      {loadFailed && (
        <p className="mt-2 mb-0 text-[12px] font-bold text-gold-ink" role="status">
          Daftar wilayah lengkap butuh koneksi ke server; memakai lokasi tersimpan sementara.
        </p>
      )}
    </div>
  );
}
