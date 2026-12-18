import { getDistricts, getProvinces, getRegencies, getVillages } from 'idn-area-data';

export interface RegionOption {
  code: string;
  name: string;
}

export interface ResolvedRegionHierarchy {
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

interface IndexedRegency extends RegionOption {
  provinceCode: string;
}

interface IndexedDistrict extends RegionOption {
  regencyCode: string;
}

interface IndexedVillage extends RegionOption {
  districtCode: string;
}

interface RegionIndex {
  provinces: RegionOption[];
  provinceByCode: Map<string, RegionOption>;
  provinceByNorm: Map<string, RegionOption>;
  regencyByCode: Map<string, IndexedRegency>;
  regenciesByProvince: Map<string, RegionOption[]>;
  districtByCode: Map<string, IndexedDistrict>;
  districtsByRegency: Map<string, RegionOption[]>;
  villageByCode: Map<string, IndexedVillage>;
  villagesByDistrict: Map<string, RegionOption[]>;
}

const globalRegions = globalThis as unknown as {
  saktiRegionIndexPromise?: Promise<RegionIndex>;
};

const collator = new Intl.Collator('id-ID');

function normalizeRegencyName(raw: string): string {
  return raw.trim().replace(/^Kabupaten\s+/i, 'Kab. ');
}

function normKey(raw: string, stripPrefix?: RegExp): string {
  const cleaned = stripPrefix ? raw.replace(stripPrefix, '') : raw;
  return cleaned.trim().toLowerCase();
}

async function buildRegionIndex(): Promise<RegionIndex> {
  const [rawProvinces, rawRegencies, rawDistricts, rawVillages] = await Promise.all([
    getProvinces(),
    getRegencies(),
    getDistricts(),
    getVillages(),
  ]);

  const provinces: RegionOption[] = [];
  const provinceByCode = new Map<string, RegionOption>();
  const provinceByNorm = new Map<string, RegionOption>();

  for (const row of rawProvinces) {
    if (!row.code || !row.name) continue;
    const item: RegionOption = { code: row.code.trim(), name: row.name.trim() };
    provinces.push(item);
    provinceByCode.set(item.code, item);
    provinceByNorm.set(normKey(item.name), item);
  }
  provinces.sort((a, b) => collator.compare(a.name, b.name));

  const regencyByCode = new Map<string, IndexedRegency>();
  const regenciesByProvince = new Map<string, RegionOption[]>();

  for (const row of rawRegencies) {
    if (!row.code || !row.name || !row.province_code) continue;
    const code = row.code.trim();
    const provinceCode = row.province_code.trim();
    const name = normalizeRegencyName(row.name);
    const item: IndexedRegency = { code, name, provinceCode };
    regencyByCode.set(code, item);
    const bucket = regenciesByProvince.get(provinceCode);
    if (bucket) bucket.push({ code, name });
    else regenciesByProvince.set(provinceCode, [{ code, name }]);
  }
  for (const list of regenciesByProvince.values()) {
    list.sort((a, b) => collator.compare(a.name, b.name));
  }

  const districtByCode = new Map<string, IndexedDistrict>();
  const districtsByRegency = new Map<string, RegionOption[]>();

  for (const row of rawDistricts) {
    if (!row.code || !row.name || !row.regency_code) continue;
    const code = row.code.trim();
    const regencyCode = row.regency_code.trim();
    const name = row.name.trim();
    const item: IndexedDistrict = { code, name, regencyCode };
    districtByCode.set(code, item);
    const bucket = districtsByRegency.get(regencyCode);
    if (bucket) bucket.push({ code, name });
    else districtsByRegency.set(regencyCode, [{ code, name }]);
  }
  for (const list of districtsByRegency.values()) {
    list.sort((a, b) => collator.compare(a.name, b.name));
  }

  const villageByCode = new Map<string, IndexedVillage>();
  const villagesByDistrict = new Map<string, RegionOption[]>();

  for (const row of rawVillages) {
    if (!row.code || !row.name || !row.district_code) continue;
    const code = row.code.trim();
    const districtCode = row.district_code.trim();
    const name = row.name.trim();
    const item: IndexedVillage = { code, name, districtCode };
    villageByCode.set(code, item);
    const bucket = villagesByDistrict.get(districtCode);
    if (bucket) bucket.push({ code, name });
    else villagesByDistrict.set(districtCode, [{ code, name }]);
  }
  for (const list of villagesByDistrict.values()) {
    list.sort((a, b) => collator.compare(a.name, b.name));
  }

  return {
    provinces,
    provinceByCode,
    provinceByNorm,
    regencyByCode,
    regenciesByProvince,
    districtByCode,
    districtsByRegency,
    villageByCode,
    villagesByDistrict,
  };
}

export function getRegionIndex(): Promise<RegionIndex> {
  if (!globalRegions.saktiRegionIndexPromise) {
    globalRegions.saktiRegionIndexPromise = buildRegionIndex();
  }
  return globalRegions.saktiRegionIndexPromise;
}

export async function resolveRegionHierarchy(params: {
  provinceCode?: string;
  regencyCode?: string;
  districtCode?: string;
  adm4?: string;
  province?: string;
  regency?: string;
  district?: string;
}): Promise<ResolvedRegionHierarchy> {
  const idx = await getRegionIndex();

  const hasExplicitParent = Boolean(
    params.provinceCode || params.regencyCode || params.districtCode
  );

  // Fast reverse lookup when resolving an existing profile by ADM4 code
  if (!hasExplicitParent && params.adm4) {
    const village = idx.villageByCode.get(params.adm4.trim());
    if (village) {
      const district = idx.districtByCode.get(village.districtCode);
      const regency = district ? idx.regencyByCode.get(district.regencyCode) : undefined;
      const province = regency ? idx.provinceByCode.get(regency.provinceCode) : undefined;
      if (province && regency && district) {
        return {
          provinceCode: province.code,
          regencyCode: regency.code,
          districtCode: district.code,
          adm4: village.code,
          provinceName: province.name,
          regencyName: regency.name,
          districtName: district.name,
          villageName: village.name,
          provinces: idx.provinces,
          regencies: idx.regenciesByProvince.get(province.code) ?? [],
          districts: idx.districtsByRegency.get(regency.code) ?? [],
          villages: idx.villagesByDistrict.get(district.code) ?? [],
        };
      }
    }
  }

  let province: RegionOption | undefined;
  if (params.provinceCode) {
    province = idx.provinceByCode.get(params.provinceCode.trim());
  } else if (params.province) {
    province = idx.provinceByNorm.get(normKey(params.province));
  }
  province ??= idx.provinceByCode.get('33') ?? idx.provinces[0];

  const regencies = idx.regenciesByProvince.get(province.code) ?? [];
  let regency: RegionOption | undefined;
  if (params.regencyCode) {
    const candidate = idx.regencyByCode.get(params.regencyCode.trim());
    if (candidate && candidate.provinceCode === province.code) {
      regency = { code: candidate.code, name: candidate.name };
    }
  } else if (!params.provinceCode && params.regency) {
    const target = normKey(params.regency, /^(kabupaten|kab\.?|kota)\s+/i);
    regency = regencies.find(
      (r) => normKey(r.name, /^(kabupaten|kab\.?|kota)\s+/i) === target
    );
  }
  regency ??= regencies[0];

  const districts = regency ? (idx.districtsByRegency.get(regency.code) ?? []) : [];
  let district: RegionOption | undefined;
  if (params.districtCode && regency) {
    const candidate = idx.districtByCode.get(params.districtCode.trim());
    if (candidate && candidate.regencyCode === regency.code) {
      district = { code: candidate.code, name: candidate.name };
    }
  } else if (!params.provinceCode && !params.regencyCode && params.district) {
    const target = normKey(params.district, /^(kecamatan|kec\.?)\s+/i);
    district = districts.find(
      (d) => normKey(d.name, /^(kecamatan|kec\.?)\s+/i) === target
    );
  }
  district ??= districts[0];

  const villages = district ? (idx.villagesByDistrict.get(district.code) ?? []) : [];
  const adm4Target = params.adm4?.trim();
  const village =
    (adm4Target ? villages.find((v) => v.code === adm4Target) : undefined) ??
    villages[0];

  return {
    provinceCode: province.code,
    regencyCode: regency?.code ?? '',
    districtCode: district?.code ?? '',
    adm4: village?.code ?? '',
    provinceName: province.name,
    regencyName: regency?.name ?? '',
    districtName: district?.name ?? '',
    villageName: village?.name ?? '',
    provinces: idx.provinces,
    regencies,
    districts,
    villages,
  };
}
