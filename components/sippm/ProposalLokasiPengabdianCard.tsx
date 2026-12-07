'use client';

import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { spmbReferenceService } from '@/services/spmb-reference.service';

interface ProposalLokasiPengabdianCardProps {
  register: UseFormRegister<any>;
  setValue: UseFormSetValue<any>;
  errors: FieldErrors<any>;
  provinsiValue?: string;
  kabupatenValue?: string;
  kecamatanValue?: string;
  kelurahanValue?: string;
}

export function ProposalLokasiPengabdianCard({
  register,
  setValue,
  errors,
  provinsiValue = '',
  kabupatenValue = '',
  kecamatanValue = '',
  kelurahanValue = '',
}: ProposalLokasiPengabdianCardProps) {
  const [provinces, setProvinces] = useState<SelectOption[]>([]);
  const [regencyResult, setRegencyResult] = useState<{ parentId: string; options: SelectOption[] }>({ parentId: '', options: [] });
  const [districtResult, setDistrictResult] = useState<{ parentId: string; options: SelectOption[] }>({ parentId: '', options: [] });
  const [villageResult, setVillageResult] = useState<{ parentId: string; options: SelectOption[] }>({ parentId: '', options: [] });

  const [provinceId, setProvinceId] = useState('');
  const [regencyId, setRegencyId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [villageId, setVillageId] = useState('');

  const regencies = regencyResult.parentId === provinceId ? regencyResult.options : [];
  const districts = districtResult.parentId === regencyId ? districtResult.options : [];
  const villages = villageResult.parentId === districtId ? villageResult.options : [];

  useEffect(() => {
    spmbReferenceService.getProvinces().then((items) => {
      setProvinces(items);
      if (provinsiValue) {
        const matched = items.find((p) => p.label.toLowerCase() === provinsiValue.toLowerCase());
        if (matched) setProvinceId(String(matched.value));
      }
    }).catch(() => setProvinces([]));
  }, [provinsiValue]);

  useEffect(() => {
    if (!provinceId) return;
    spmbReferenceService.getRegencies(provinceId).then((items) => {
      setRegencyResult({ parentId: provinceId, options: items });
      if (kabupatenValue) {
        const matched = items.find((r) => r.label.toLowerCase() === kabupatenValue.toLowerCase());
        if (matched) setRegencyId(String(matched.value));
      }
    }).catch(() => setRegencyResult({ parentId: provinceId, options: [] }));
  }, [provinceId, kabupatenValue]);

  useEffect(() => {
    if (!regencyId) return;
    spmbReferenceService.getDistricts(regencyId).then((items) => {
      setDistrictResult({ parentId: regencyId, options: items });
      if (kecamatanValue) {
        const matched = items.find((d) => d.label.toLowerCase() === kecamatanValue.toLowerCase());
        if (matched) setDistrictId(String(matched.value));
      }
    }).catch(() => setDistrictResult({ parentId: regencyId, options: [] }));
  }, [regencyId, kecamatanValue]);

  useEffect(() => {
    if (!districtId) return;
    spmbReferenceService.getVillages(districtId).then((items) => {
      const mapped = items.map((v) => ({ value: v.value, label: v.label }));
      setVillageResult({ parentId: districtId, options: mapped });
      if (kelurahanValue) {
        const matched = mapped.find((v) => v.label.toLowerCase() === kelurahanValue.toLowerCase());
        if (matched) setVillageId(String(matched.value));
      }
    }).catch(() => setVillageResult({ parentId: districtId, options: [] }));
  }, [districtId, kelurahanValue]);

  return (
    <div className="card">
      <div className="card-header border-b px-6 py-4">
        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <MapPin size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
          Lokasi Pengabdian Masyarakat
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Tentukan lokasi pelaksanaan kegiatan pengabdian beserta wilayah administratifnya.
        </p>
      </div>
      <div className="card-body p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Nama Tempat Pengabdian"
            required
            placeholder="Misal: Balai Desa Sukamaju / UMKM Batik"
            error={errors.tempat_pengabdian?.message as string | undefined}
            {...register('tempat_pengabdian')}
          />

          <div className="md:col-span-2">
            <Input
              label="Alamat Lengkap Lokasi"
              required
              placeholder="Jalan, RT/RW, Dusun..."
              error={errors.alamat_pengabdian?.message as string | undefined}
              {...register('alamat_pengabdian')}
            />
          </div>

          <Select
            label="Provinsi"
            placeholder="Pilih Provinsi..."
            options={provinces}
            value={provinceId}
            isClearable
            onChange={(val: string) => {
              const selected = provinces.find((p) => String(p.value) === String(val));
              setProvinceId(String(val || ''));
              setRegencyId('');
              setDistrictId('');
              setVillageId('');
              setValue('provinsi', selected?.label || '');
              setValue('kabupaten_kota', '');
              setValue('kecamatan', '');
              setValue('kelurahan_desa', '');
            }}
          />

          <Select
            label="Kabupaten / Kota"
            placeholder="Pilih Kabupaten / Kota..."
            options={regencies}
            value={regencyId}
            isDisabled={!provinceId}
            isClearable
            onChange={(val: string) => {
              const selected = regencies.find((r) => String(r.value) === String(val));
              setRegencyId(String(val || ''));
              setDistrictId('');
              setVillageId('');
              setValue('kabupaten_kota', selected?.label || '');
              setValue('kecamatan', '');
              setValue('kelurahan_desa', '');
            }}
          />

          <Select
            label="Kecamatan"
            placeholder="Pilih Kecamatan..."
            options={districts}
            value={districtId}
            isDisabled={!regencyId}
            isClearable
            onChange={(val: string) => {
              const selected = districts.find((d) => String(d.value) === String(val));
              setDistrictId(String(val || ''));
              setVillageId('');
              setValue('kecamatan', selected?.label || '');
              setValue('kelurahan_desa', '');
            }}
          />

          <Select
            label="Kelurahan / Desa"
            placeholder="Pilih Kelurahan / Desa..."
            options={villages}
            value={villageId}
            isDisabled={!districtId}
            isClearable
            onChange={(val: string) => {
              const selected = villages.find((v) => String(v.value) === String(val));
              setVillageId(String(val || ''));
              setValue('kelurahan_desa', selected?.label || '');
            }}
          />
        </div>
      </div>
    </div>
  );
}
