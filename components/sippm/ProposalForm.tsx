'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Save,
  FileText,
  Upload,
  UserPlus,
  Trash2,
  FlaskConical,
  HeartHandshake,
  BookOpen,
  Plus,
  ShieldAlert,
  ArrowLeft,
  Building2,
  Award,
  Wallet,
  Download,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { ProposalLokasiPengabdianCard } from '@/components/sippm/ProposalLokasiPengabdianCard';
import { SdgGoalSelector } from '@/components/sippm/SdgGoalPicker';
import { sippmService } from '@/services/sippm.service';
import { KELOMPOK_ILMU_OPTIONS } from '@/lib/sippm/constants';
import { JENIS_TIM_OPTIONS, PERAN_TIM_OPTIONS, TKT_OPTIONS } from '@/lib/sippm/constants';
import type { JenisKegiatan, JenisTim, MasterTemplateDokumen, ProposalKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

function buildProposalSchema(jenis: JenisKegiatan) {
  return z
    .object({
      periode_id: z.number({ message: 'Pilih periode hibah' }).min(1, 'Pilih periode hibah'),
      skema_id:
        jenis === 'penelitian'
          ? z.number({ message: 'Pilih skema penelitian' }).min(1, 'Pilih skema penelitian')
          : z.number().optional().nullable(),
      ketua_pegawai_id: z.number({ message: 'Pilih ketua pengusul' }).min(1, 'Pilih ketua pengusul'),
      program_studi_id: z.number({ message: 'Pilih program studi' }).min(1, 'Program studi wajib dipilih'),
      judul: z.string().min(5, 'Judul proposal minimal 5 karakter'),
      rumpun_ilmu:
        jenis === 'penelitian'
          ? z.string().min(2, 'Rumpun ilmu wajib diisi')
          : z.string().optional(),
      kelompok_ilmu: z.enum(['sains', 'soshum']).optional().nullable(),
      sdg_goals: z.array(z.number().min(1).max(17)).optional(),
      target_tkt: z.number().min(1).max(9).optional(),
      anggaran_diajukan: z.number({ message: 'Masukkan nominal dana' }).min(0, 'Dana tidak boleh negatif'),
      tgl_mulai: z.string().optional(),
      tgl_selesai: z.string().optional(),
      abstrak: z.string().min(20, 'Ringkasan / abstrak minimal 20 karakter'),
      tempat_pengabdian:
        jenis === 'pengabdian'
          ? z.string().min(2, 'Nama tempat pengabdian wajib diisi')
          : z.string().optional(),
      alamat_pengabdian:
        jenis === 'pengabdian'
          ? z.string().min(3, 'Alamat pengabdian wajib diisi')
          : z.string().optional(),
      provinsi: z.string().optional(),
      kabupaten_kota: z.string().optional(),
      kecamatan: z.string().optional(),
      kelurahan_desa: z.string().optional(),
      anggota: z
        .array(
          z.object({
            jenis_tim: z.enum(['dosen', 'tendik', 'mahasiswa', 'alumni', 'dosen_eksternal', 'eksternal'] as const),
            pegawai_id: z.number().optional().nullable(),
            mahasiswa_id: z.number().optional().nullable(),
            nim_mahasiswa: z.string().optional(),
            nama_mahasiswa: z.string().optional(),
            program_studi_id: z.number().optional().nullable(),
            mata_kuliah_id: z.number().optional().nullable(),
            nama_eksternal: z.string().optional(),
            instansi_eksternal: z.string().optional(),
            nidn_eksternal: z.string().optional(),
            nik_eksternal: z.string().optional(),
            alamat_eksternal: z.string().optional(),
            email_eksternal: z.string().optional(),
            telepon_eksternal: z.string().optional(),
            whatsapp_eksternal: z.string().optional(),
            file_ktm_path: z.string().optional(),
            peran_dalam_tim: z.string().optional(),
            tugas_kegiatan: z.string().optional(),
            _label: z.string().optional(),
            _prodiLabel: z.string().optional(),
          })
        )
        .optional(),
      mitra: z
        .array(
          z.object({
            tipe_mitra_id: z.number({ message: 'Pilih tipe mitra' }).min(1, 'Pilih tipe mitra'),
            jenis_mitra_id: z.number({ message: 'Pilih jenis mitra' }).min(1, 'Pilih jenis mitra'),
            nama_mitra: z.string().min(2, 'Nama mitra wajib diisi'),
            nama_pimpinan: z.string().optional(),
            jabatan_pimpinan: z.string().optional(),
            alamat_mitra: z.string().optional(),
            jarak_mitra_pt: z.union([z.number(), z.string()]).optional(),
            kontribusi_pendanaan: z.string().optional(),
            bidang_masalah: z.string().optional(),
            file_surat_permintaan_path: z.string().optional(),
            file_surat_pernyataan_path: z.string().optional(),
            _tipeLabel: z.string().optional(),
            _jenisLabel: z.string().optional(),
          })
        )
        .optional(),
      target_luaran: z
        .array(
          z.object({
            kategori_luaran_id: z.number({ message: 'Pilih kategori luaran' }).min(1, 'Pilih kategori luaran'),
            jenis_luaran_id: z.number().optional().nullable(),
            deskripsi: z.string().min(3, 'Deskripsi luaran wajib diisi'),
            _kategoriLabel: z.string().optional(),
            _jenisLabel: z.string().optional(),
          })
        )
        .optional(),
      sumber_dana: z
        .array(
          z.object({
            sumber_dana_id: z.number({ message: 'Pilih sumber dana' }).min(1, 'Pilih sumber dana'),
            jumlah: z.number({ message: 'Masukkan nominal' }).min(0, 'Nominal tidak boleh negatif'),
            keterangan: z.string().optional(),
            _sumberLabel: z.string().optional(),
          })
        )
        .optional(),
      mata_kuliah_integrasi: z
        .array(
          z.object({
            mata_kuliah_id: z.number().optional().nullable(),
            program_studi_id: z.number().optional().nullable(),
            kode_mata_kuliah: z.string().optional(),
            nama_mata_kuliah: z.string().optional(),
            deskripsi: z.string().optional(),
            _mkLabel: z.string().optional(),
            _prodiLabel: z.string().optional(),
          })
        )
        .optional(),
    })
    .superRefine((val, ctx) => {
      if (jenis === 'pengabdian' && (!val.mitra || val.mitra.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mitra'],
          message: 'Proposal pengabdian wajib mencantumkan minimal 1 mitra kegiatan.',
        });
      }
    });
}

interface ProposalFormProps {
  mode: 'create' | 'edit';
  jenis: JenisKegiatan;
  initialData?: ProposalKegiatan | null;
}

export function ProposalForm({ mode, jenis, initialData }: ProposalFormProps) {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();

  const canAccess =
    mode === 'create'
      ? hasPermission('sippm.proposal.create') || hasPermission('sippm.proposal.manage')
      : hasPermission('sippm.proposal.update') || hasPermission('sippm.proposal.create') || hasPermission('sippm.proposal.manage');

  const isLppmAdmin =
    isAdmin ||
    isSuperAdmin ||
    hasRole('admin_lppm') ||
    hasPermission('sippm.proposal.assign_reviewer') ||
    hasPermission('sippm.proposal.finalize');

  const schema = useMemo(() => buildProposalSchema(jenis), [jenis]);
  type FormValues = z.infer<typeof schema>;

  const [fileProposal, setFileProposal] = useState<File | null>(null);
  const [ktmFiles, setKtmFiles] = useState<Record<number, File>>({});
  const [suratPermintaanFiles, setSuratPermintaanFiles] = useState<Record<number, File>>({});
  const [suratPernyataanFiles, setSuratPernyataanFiles] = useState<Record<number, File>>({});
  const [templates, setTemplates] = useState<MasterTemplateDokumen[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Selected AsyncSelect option previews (needed for Edit mode & auto-fill)
  const [selectedPeriode, setSelectedPeriode] = useState<any>(null);
  const [selectedSkema, setSelectedSkema] = useState<any>(null);
  const [selectedKetua, setSelectedKetua] = useState<any>(null);
  const [selectedProdi, setSelectedProdi] = useState<any>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      periode_id: undefined as any,
      skema_id: undefined as any,
      ketua_pegawai_id: undefined as any,
      program_studi_id: undefined as any,
      judul: '',
      rumpun_ilmu: '',
      kelompok_ilmu: 'sains',
      target_tkt: 1,
      anggaran_diajukan: 10000000,
      tgl_mulai: '',
      tgl_selesai: '',
      abstrak: '',
      tempat_pengabdian: '',
      alamat_pengabdian: '',
      provinsi: '',
      kabupaten_kota: '',
      kecamatan: '',
      kelurahan_desa: '',
      anggota: [],
      mitra: [],
      target_luaran: [],
      sumber_dana: [],
      mata_kuliah_integrasi: [],
    },
  });

  const { fields: anggotaFields, append: appendAnggota, remove: removeAnggota } = useFieldArray({
    control,
    name: 'anggota',
  });
  const { fields: mitraFields, append: appendMitra, remove: removeMitra } = useFieldArray({
    control,
    name: 'mitra',
  });
  const { fields: luaranFields, append: appendLuaran, remove: removeLuaran } = useFieldArray({
    control,
    name: 'target_luaran',
  });
  const { fields: danaFields, append: appendDana, remove: removeDana } = useFieldArray({
    control,
    name: 'sumber_dana',
  });
  const { fields: mkFields, append: appendMk, remove: removeMk } = useFieldArray({
    control,
    name: 'mata_kuliah_integrasi',
  });

  const anggotaWatch = watch('anggota');
  const mitraWatch = watch('mitra');
  const luaranWatch = watch('target_luaran');
  const danaWatch = watch('sumber_dana');
  const mkWatch = watch('mata_kuliah_integrasi');

  // Fetch templates for this jenis_kegiatan
  useEffect(() => {
    sippmService
      .indexMaster<MasterTemplateDokumen>('template-dokumen', {
        jenis_kegiatan: jenis,
        tipe_dokumen: 'proposal',
        is_active: true,
        per_page: 20,
      })
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setTemplates(list);
      })
      .catch(() => setTemplates([]));
  }, [jenis]);

  // Pre-fill initialData in Edit mode
  useEffect(() => {
    if (mode === 'edit' && initialData) {
      reset({
        periode_id: initialData.periode_id,
        skema_id: initialData.skema_id ?? undefined,
        ketua_pegawai_id: initialData.ketua_pegawai_id,
        program_studi_id: initialData.program_studi_id ?? undefined,
        judul: initialData.judul || '',
        rumpun_ilmu: initialData.rumpun_ilmu || '',
        kelompok_ilmu: initialData.kelompok_ilmu || undefined,
        sdg_goals: Array.isArray(initialData.sdg_goals) ? initialData.sdg_goals : [],
        target_tkt: initialData.target_tkt || 1,
        anggaran_diajukan: Number(initialData.anggaran_diajukan ?? initialData.dana_diusulkan ?? 0),
        tgl_mulai: initialData.tgl_mulai || '',
        tgl_selesai: initialData.tgl_selesai || '',
        abstrak: initialData.abstrak || '',
        tempat_pengabdian: initialData.tempat_pengabdian || '',
        alamat_pengabdian: initialData.alamat_pengabdian || '',
        provinsi: initialData.provinsi || '',
        kabupaten_kota: initialData.kabupaten_kota || '',
        kecamatan: initialData.kecamatan || '',
        kelurahan_desa: initialData.kelurahan_desa || '',
        anggota: (initialData.anggota || []).map((a) => ({
          jenis_tim: a.jenis_tim,
          pegawai_id: a.pegawai_id,
          mahasiswa_id: a.mahasiswa_id,
          nim_mahasiswa: a.nim_mahasiswa || a.mahasiswa?.nim || '',
          nama_mahasiswa: a.nama_mahasiswa || a.mahasiswa?.nama_lengkap || '',
          program_studi_id: a.program_studi_id,
          mata_kuliah_id: a.mata_kuliah_id,
          nama_eksternal: a.nama_eksternal || '',
          instansi_eksternal: a.instansi_eksternal || '',
          nidn_eksternal: a.nidn_eksternal || '',
          nik_eksternal: a.nik_eksternal || '',
          alamat_eksternal: a.alamat_eksternal || '',
          email_eksternal: a.email_eksternal || '',
          telepon_eksternal: a.telepon_eksternal || '',
          whatsapp_eksternal: a.whatsapp_eksternal || '',
          file_ktm_path: a.file_ktm_path || '',
          peran_dalam_tim: a.peran_dalam_tim || 'Anggota',
          tugas_kegiatan: a.tugas_kegiatan || '',
          _label: a.pegawai?.nama_lengkap || a.mahasiswa?.nama_lengkap || a.nama || '',
          _prodiLabel: a.program_studi?.nama || '',
        })),
        mitra: (initialData.mitra || []).map((m) => ({
          tipe_mitra_id: m.tipe_mitra_id,
          jenis_mitra_id: m.jenis_mitra_id,
          nama_mitra: m.nama_mitra || '',
          nama_pimpinan: m.nama_pimpinan || '',
          jabatan_pimpinan: m.jabatan_pimpinan || '',
          alamat_mitra: m.alamat_mitra || '',
          jarak_mitra_pt: m.jarak_mitra_pt ?? '',
          kontribusi_pendanaan: m.kontribusi_pendanaan || '',
          bidang_masalah: m.bidang_masalah || '',
          file_surat_permintaan_path: m.file_surat_permintaan_path || '',
          file_surat_pernyataan_path: m.file_surat_pernyataan_path || '',
          _tipeLabel: m.tipe_mitra?.nama || '',
          _jenisLabel: m.jenis_mitra?.nama || '',
        })),
        target_luaran: (initialData.target_luaran || []).map((l) => ({
          kategori_luaran_id: l.kategori_luaran_id,
          jenis_luaran_id: l.jenis_luaran_id,
          deskripsi: l.deskripsi || '',
          _kategoriLabel: l.kategori_luaran?.nama || '',
          _jenisLabel: l.jenis_luaran?.nama || '',
        })),
        sumber_dana: (initialData.sumber_dana || []).map((d) => ({
          sumber_dana_id: d.sumber_dana_id,
          jumlah: Number(d.jumlah || 0),
          keterangan: d.keterangan || '',
          _sumberLabel: d.sumber_dana?.nama || '',
        })),
        mata_kuliah_integrasi: (initialData.mata_kuliah_integrasi || []).map((mk) => ({
          mata_kuliah_id: mk.mata_kuliah_id,
          program_studi_id: mk.program_studi_id,
          kode_mata_kuliah: mk.kode_mata_kuliah || mk.mata_kuliah?.kode_mk || '',
          nama_mata_kuliah: mk.nama_mata_kuliah || mk.mata_kuliah?.nama || '',
          deskripsi: mk.deskripsi || '',
          _mkLabel: mk.mata_kuliah
            ? `${mk.mata_kuliah.nama} [${mk.mata_kuliah.kode_mk}]`
            : mk.nama_mata_kuliah || '',
          _prodiLabel: mk.program_studi?.nama || '',
        })),
      });

      if (initialData.periode) {
        setSelectedPeriode({
          value: initialData.periode_id,
          label: `${initialData.periode.tahun_anggaran} - ${initialData.periode.nama_gelombang || initialData.periode.nama_periode || ''}`,
        });
      }
      if (initialData.skema) {
        setSelectedSkema({
          value: initialData.skema_id,
          label: initialData.skema.nama || initialData.skema.nama_skema,
        });
      }
      if (initialData.ketua_pegawai || initialData.ketua) {
        const k = initialData.ketua_pegawai || initialData.ketua;
        setSelectedKetua({
          value: initialData.ketua_pegawai_id,
          label: `${k?.nama_lengkap} (NIP: ${k?.nip || '-'})`,
        });
      }
      if (initialData.program_studi) {
        setSelectedProdi({
          value: initialData.program_studi_id,
          label: `${initialData.program_studi.jenjang ? `${initialData.program_studi.jenjang} ` : ''}${initialData.program_studi.nama}`,
        });
      }
    }
  }, [mode, initialData, reset]);

  // Auto-fill Ketua Pengusul in Create mode when user has linked Pegawai
  useEffect(() => {
    if (mode !== 'create' || !user?.pegawai?.id) return;
    const peg = user.pegawai;
    setValue('ketua_pegawai_id', peg.id);
    setSelectedKetua({
      value: peg.id,
      label: `${peg.nama_lengkap} (NIP: ${peg.nip || '-'})`,
    });

    // Try matching prodi automatically
    sippmService.getDosenReference(peg.nama_lengkap).then((res) => {
      const matched = (res.data || []).find((d: any) => Number(d.id) === Number(peg.id));
      if (matched?.program_studi_id) {
        setValue('program_studi_id', Number(matched.program_studi_id));
        setSelectedProdi({ value: matched.program_studi_id, label: matched.prodi });
      }
    }).catch(() => {});
  }, [mode, user, setValue]);

  // AsyncSelect Loaders
  const loadPeriodeOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexPeriode({ search: inputValue || undefined, per_page: 50 });
      const list = Array.isArray(res?.data) ? res.data : [];
      return list.map((p: any) => ({
        value: p.id,
        label: `${p.tahun_anggaran} - ${p.nama_gelombang || p.nama_periode || `Periode ${p.id}`}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadSkemaOptions = useCallback(
    async (inputValue: string) => {
      try {
        const res: any = await sippmService.indexSkema({
          search: inputValue || undefined,
          tipe: jenis,
          is_active: true,
          per_page: 50,
        });
        const list = Array.isArray(res?.data) ? res.data : [];
        return list.map((s: any) => ({
          value: s.id,
          label: `${s.nama || s.nama_skema} (${s.kode || s.kode_skema || ''})`,
        }));
      } catch {
        return [];
      }
    },
    [jenis]
  );

  const loadDosenOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getDosenReference(inputValue || undefined);
      return (res.data || []).map((d: any) => ({
        value: d.id,
        label: `${d.nama_lengkap} (NIP: ${d.nip || '-'})`,
        program_studi_id: d.program_studi_id,
        prodi: d.prodi,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadTendikOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getTendikReference(inputValue || undefined);
      return (res.data || []).map((t: any) => ({
        value: t.id,
        label: `${t.nama_lengkap} (NIP: ${t.nip || '-'})`,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadProdiOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getProgramStudiReference(inputValue || undefined);
      return (res.data || []).map((p: any) => ({
        value: p.id,
        label: `${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadMahasiswaOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getMahasiswaReference(inputValue || undefined);
      return (res.data || []).map((m: any) => ({
        value: m.id,
        label: `${m.nama_lengkap} (NIM: ${m.nim || '-'})`,
        nim: m.nim,
        nama_lengkap: m.nama_lengkap,
        program_studi_id: m.program_studi_id,
        program_studi_nama: m.program_studi_nama,
        email: m.email,
        telepon: m.telepon,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadMatkulOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getMataKuliahReference(inputValue || undefined);
      return (res.data || []).map((mk: any) => ({
        value: mk.id,
        label: `${mk.nama_mk} [${mk.kode_mk}] (${mk.total_sks || 0} SKS)`,
        kode_mk: mk.kode_mk,
        nama_mk: mk.nama_mk,
        program_studi_id: mk.program_studi_id,
        program_studi_nama: mk.program_studi_nama,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadTipeMitraOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexMaster('tipe-mitra', { search: inputValue || undefined, is_active: true, per_page: 50 });
      return (res?.data || []).map((item: any) => ({ value: item.id, label: item.nama }));
    } catch {
      return [];
    }
  }, []);

  const loadJenisMitraOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexMaster('jenis-mitra', { search: inputValue || undefined, is_active: true, per_page: 50 });
      return (res?.data || []).map((item: any) => ({ value: item.id, label: item.nama }));
    } catch {
      return [];
    }
  }, []);

  const loadKategoriLuaranOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexMaster('kategori-luaran', { search: inputValue || undefined, is_active: true, per_page: 50 });
      return (res?.data || []).map((item: any) => ({ value: item.id, label: item.nama }));
    } catch {
      return [];
    }
  }, []);

  const loadJenisLuaranOptions = useCallback(async (kategoriId: number | undefined, inputValue: string) => {
    try {
      const res: any = await sippmService.indexMaster('jenis-luaran', {
        search: inputValue || undefined,
        kategori_luaran_id: kategoriId || undefined,
        is_active: true,
        per_page: 50,
      });
      return (res?.data || []).map((item: any) => ({ value: item.id, label: item.nama }));
    } catch {
      return [];
    }
  }, []);

  const loadSumberDanaOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexMaster('sumber-dana', { search: inputValue || undefined, is_active: true, per_page: 50 });
      return (res?.data || []).map((item: any) => ({ value: item.id, label: item.nama }));
    } catch {
      return [];
    }
  }, []);

  const onSubmit = async (data: FormValues, targetStatus: 'draft' | 'diajukan' = 'diajukan') => {
    try {
      setSubmitting(true);

      const payload: any = {
        ...data,
        jenis_kegiatan: jenis,
        status: targetStatus,
        skema_id: data.skema_id || undefined,
        program_studi_id: data.program_studi_id || undefined,
        file_proposal: fileProposal || undefined,
        anggota: (data.anggota || []).map((a, idx) => ({
          ...a,
          file_ktm: ktmFiles[idx] || null,
        })),
        mitra: (data.mitra || []).map((m, idx) => ({
          ...m,
          file_surat_permintaan: suratPermintaanFiles[idx] || null,
          file_surat_pernyataan: suratPernyataanFiles[idx] || null,
        })),
      };

      if (mode === 'edit' && initialData) {
        await sippmService.updateProposal(initialData.id, payload);
        toast.success(
          targetStatus === 'diajukan'
            ? 'Proposal diperbarui & diajukan ke Evaluasi Reviewer Prodi'
            : 'Perubahan draf proposal berhasil disimpan'
        );
        router.push(`/sippm/proposal/${initialData.id}`);
      } else {
        await sippmService.createProposal(payload);
        toast.success(
          targetStatus === 'diajukan'
            ? `Proposal ${jenis === 'pengabdian' ? 'Pengabdian' : 'Penelitian'} disimpan & masuk ke Evaluasi Reviewer Prodi`
            : `Draf proposal ${jenis === 'pengabdian' ? 'Pengabdian' : 'Penelitian'} berhasil disimpan`
        );
        router.push('/sippm/proposal');
      }
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Validasi gagal, periksa input Anda'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal menyimpan proposal');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const titleLabel =
    mode === 'edit'
      ? `Edit Proposal ${jenis === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}`
      : `Buat Proposal ${jenis === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}`;

  if (!canAccess) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title={titleLabel}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.back()}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Anda tidak memiliki permission untuk mengelola proposal SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title={titleLabel}
        description={
          jenis === 'pengabdian'
            ? 'Lengkapi identitas usulan, lokasi pengabdian, tim pelaksana, mitra, target luaran, pendanaan, dan berkas proposal.'
            : 'Lengkapi identitas usulan, skema penelitian, tim pelaksana, target luaran, pendanaan, integrasi mata kuliah, dan berkas proposal.'
        }
        action={
          <Button
            variant="outline"
            size="sm"
            icon={<ArrowLeft size={16} />}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            onClick={() => router.back()}
          >
            Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit((data) => onSubmit(data, 'diajukan'))} noValidate className="space-y-6">
        {/* CARD 1: IDENTITAS USULAN PROPOSAL */}
        <div className="card">
          <div className="card-header border-b px-6 py-4">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              {jenis === 'pengabdian' ? (
                <HeartHandshake size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
              ) : (
                <FlaskConical size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
              )}
              Identitas Usulan {jenis === 'pengabdian' ? 'Pengabdian' : 'Penelitian'}
            </h2>
          </div>
          <div className="card-body p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <AsyncSelect
                label="Periode Hibah / Tahun Akademik"
                required
                placeholder="Pilih periode hibah..."
                value={selectedPeriode}
                error={errors.periode_id?.message as string | undefined}
                loadOptions={loadPeriodeOptions}
                onChange={(val: any) => {
                  setSelectedPeriode(val);
                  setValue('periode_id', val ? Number(val.value) : (undefined as any));
                }}
              />

              <AsyncSelect
                label={jenis === 'penelitian' ? 'Skema Penelitian' : 'Skema Pengabdian (Opsional)'}
                required={jenis === 'penelitian'}
                isClearable={jenis === 'pengabdian'}
                placeholder="Pilih skema..."
                value={selectedSkema}
                error={errors.skema_id?.message as string | undefined}
                loadOptions={loadSkemaOptions}
                onChange={(val: any) => {
                  setSelectedSkema(val);
                  setValue('skema_id', val ? Number(val.value) : undefined);
                }}
              />

              <AsyncSelect
                label="Ketua Pengusul (Dosen SIMPEG)"
                required
                isDisabled={!isLppmAdmin && Boolean(user?.pegawai?.id)}
                placeholder="Cari dosen pengusul..."
                value={selectedKetua}
                error={errors.ketua_pegawai_id?.message as string | undefined}
                loadOptions={loadDosenOptions}
                onChange={(val: any) => {
                  setSelectedKetua(val);
                  setValue('ketua_pegawai_id', val ? Number(val.value) : (undefined as any));
                  if (val?.program_studi_id) {
                    setValue('program_studi_id', Number(val.program_studi_id));
                    setSelectedProdi({ value: val.program_studi_id, label: val.prodi });
                  }
                }}
              />

              <AsyncSelect
                label="Program Studi (Tujuan Evaluasi Reviewer)"
                required
                placeholder="Pilih program studi..."
                value={selectedProdi}
                isClearable={false}
                error={errors.program_studi_id?.message as string | undefined}
                loadOptions={loadProdiOptions}
                onChange={(val: any) => {
                  setSelectedProdi(val);
                  setValue('program_studi_id', val ? Number(val.value) : (undefined as any));
                }}
              />

              <Input
                label="Waktu Mulai Pelaksanaan"
                type="date"
                error={errors.tgl_mulai?.message as string | undefined}
                {...register('tgl_mulai')}
              />

              <Input
                label="Waktu Selesai Pelaksanaan"
                type="date"
                error={errors.tgl_selesai?.message as string | undefined}
                {...register('tgl_selesai')}
              />

              <Input
                label="Usulan Dana Total (Rp)"
                type="number"
                required
                placeholder="10000000"
                error={errors.anggaran_diajukan?.message as string | undefined}
                {...register('anggaran_diajukan', { valueAsNumber: true })}
              />

              <Input
                label="Rumpun Ilmu / Bidang Fokus"
                required={jenis === 'penelitian'}
                placeholder="Misal: Ilmu Komputer, Kesehatan, Manajemen..."
                error={errors.rumpun_ilmu?.message as string | undefined}
                {...register('rumpun_ilmu')}
              />

              <Select
                label="Kelompok Ilmu Reviewer Eksternal"
                value={watch('kelompok_ilmu') || 'sains'}
                options={KELOMPOK_ILMU_OPTIONS}
                onChange={(val) => setValue('kelompok_ilmu', val === 'soshum' ? 'soshum' : 'sains')}
              />

              {jenis === 'penelitian' && (
                <Select
                  label="Target TKT (Tingkat Kesiapterapan Teknologi)"
                  options={TKT_OPTIONS}
                  value={watch('target_tkt') ?? 1}
                  onChange={(val) => setValue('target_tkt', Number(val))}
                />
              )}

              <div className="col-span-full">
                <Input
                  label={`Judul ${jenis === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}`}
                  required
                  placeholder="Ketik judul usulan proposal secara lengkap..."
                  error={errors.judul?.message as string | undefined}
                  {...register('judul')}
                />
              </div>

              <div className="col-span-full">
                <Textarea
                  label="Ringkasan / Abstrak Proposal"
                  required
                  rows={4}
                  placeholder="Tuliskan latar belakang, urgensi kegiatan, metode pelaksanaan, dan ringkasan luaran..."
                  error={errors.abstrak?.message as string | undefined}
                  {...register('abstrak')}
                />
              </div>

              <div className="col-span-full">
                <SdgGoalSelector
                  value={watch('sdg_goals') || []}
                  onChange={(goals) => setValue('sdg_goals', goals)}
                  suggestionTexts={[watch('judul'), watch('abstrak'), watch('rumpun_ilmu'), jenis]}
                />
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: LOKASI PENGABDIAN (KHUSUS PROPOSAL PENGABDIAN) */}
        {jenis === 'pengabdian' && (
          <ProposalLokasiPengabdianCard
            register={register}
            setValue={setValue}
            errors={errors}
            provinsiValue={watch('provinsi')}
            kabupatenValue={watch('kabupaten_kota')}
            kecamatanValue={watch('kecamatan')}
            kelurahanValue={watch('kelurahan_desa')}
          />
        )}

        {/* CARD 3: TIM PELAKSANA */}
        <div className="card">
          <div className="card-header border-b px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
                Tim Pelaksana (Dosen, Tendik, Mahasiswa, Alumni &amp; Eksternal)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ketua pengusul otomatis tercatat dalam tim. Tambahkan anggota tim lainnya di bawah ini.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() =>
                appendAnggota({
                  jenis_tim: 'dosen',
                  peran_dalam_tim: 'Anggota',
                  tugas_kegiatan: '',
                })
              }
            >
              Tambah Anggota Tim
            </Button>
          </div>
          <div className="card-body p-6 space-y-4">
            {anggotaFields.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada anggota tambahan. Klik &ldquo;Tambah Anggota Tim&rdquo; jika melibatkan rekan dosen, mahasiswa, alumni, atau eksternal.
              </p>
            )}

            {anggotaFields.map((field, index) => {
              const currentJenisTim: JenisTim = anggotaWatch?.[index]?.jenis_tim || 'dosen';
              const currentMember = anggotaWatch?.[index];

              return (
                <div key={field.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <Select
                      label="Kelompok / Jenis Tim"
                      required
                      options={JENIS_TIM_OPTIONS}
                      value={currentJenisTim}
                      onChange={(val) => setValue(`anggota.${index}.jenis_tim`, val as JenisTim)}
                    />

                    <Select
                      label="Jabatan Dalam Tim"
                      options={PERAN_TIM_OPTIONS}
                      value={currentMember?.peran_dalam_tim || 'Anggota'}
                      onChange={(val) => setValue(`anggota.${index}.peran_dalam_tim`, String(val))}
                    />

                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          label="Tugas / Peran"
                          placeholder="Misal: Pengolahan data / Pendampingan"
                          {...register(`anggota.${index}.tugas_kegiatan` as const)}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={<Trash2 size={16} className="text-rose-600" />}
                        onClick={() => removeAnggota(index)}
                      />
                    </div>
                  </div>

                  {currentJenisTim === 'dosen' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <AsyncSelect
                        label="Pilih Dosen (SIMPEG)"
                        required
                        placeholder="Cari nama / NIP dosen..."
                        value={currentMember?.pegawai_id ? { value: currentMember.pegawai_id, label: currentMember._label || `Dosen #${currentMember.pegawai_id}` } : null}
                        loadOptions={loadDosenOptions}
                        onChange={(val: any) => {
                          setValue(`anggota.${index}.pegawai_id`, val ? Number(val.value) : undefined);
                          setValue(`anggota.${index}._label`, val?.label || '');
                        }}
                      />
                    </div>
                  )}

                  {currentJenisTim === 'tendik' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <AsyncSelect
                        label="Pilih Laboran / Tendik (SIMPEG)"
                        required
                        placeholder="Cari nama / NIP tendik..."
                        value={currentMember?.pegawai_id ? { value: currentMember.pegawai_id, label: currentMember._label || `Tendik #${currentMember.pegawai_id}` } : null}
                        loadOptions={loadTendikOptions}
                        onChange={(val: any) => {
                          setValue(`anggota.${index}.pegawai_id`, val ? Number(val.value) : undefined);
                          setValue(`anggota.${index}._label`, val?.label || '');
                        }}
                      />
                    </div>
                  )}

                  {currentJenisTim === 'mahasiswa' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <AsyncSelect
                        label="Pilih Mahasiswa (SIAKAD)"
                        placeholder="Cari NIM / nama mahasiswa..."
                        isClearable
                        value={currentMember?.mahasiswa_id ? { value: currentMember.mahasiswa_id, label: currentMember._label || `Mahasiswa #${currentMember.mahasiswa_id}` } : null}
                        loadOptions={loadMahasiswaOptions}
                        onChange={(opt: any) => {
                          setValue(`anggota.${index}.mahasiswa_id`, opt ? Number(opt.value) : undefined);
                          setValue(`anggota.${index}._label`, opt?.label || '');
                          if (opt) {
                            setValue(`anggota.${index}.nim_mahasiswa`, opt.nim || '');
                            setValue(`anggota.${index}.nama_mahasiswa`, opt.nama_lengkap || '');
                            setValue(`anggota.${index}.program_studi_id`, opt.program_studi_id || undefined);
                            setValue(`anggota.${index}._prodiLabel`, opt.program_studi_nama || '');
                            setValue(`anggota.${index}.email_eksternal`, opt.email || '');
                            setValue(`anggota.${index}.telepon_eksternal`, opt.telepon || '');
                          }
                        }}
                      />
                      <Input label="NIM" placeholder="NIM Mahasiswa" {...register(`anggota.${index}.nim_mahasiswa` as const)} />
                      <Input label="Nama Mahasiswa" placeholder="Nama lengkap" {...register(`anggota.${index}.nama_mahasiswa` as const)} />
                      <AsyncSelect
                        label="Program Studi Mahasiswa"
                        placeholder="Pilih prodi..."
                        isClearable
                        value={currentMember?.program_studi_id ? { value: currentMember.program_studi_id, label: currentMember._prodiLabel || `Prodi #${currentMember.program_studi_id}` } : null}
                        loadOptions={loadProdiOptions}
                        onChange={(val: any) => {
                          setValue(`anggota.${index}.program_studi_id`, val ? Number(val.value) : undefined);
                          setValue(`anggota.${index}._prodiLabel`, val?.label || '');
                        }}
                      />
                      <Input label="Email" type="email" placeholder="email@mahasiswa..." {...register(`anggota.${index}.email_eksternal` as const)} />
                      <Input label="No. Telepon / WhatsApp" placeholder="08..." {...register(`anggota.${index}.whatsapp_eksternal` as const)} />
                      <div className="col-span-full">
                        <Input
                          label="Upload KTM (Opsional - JPG/PNG/PDF)"
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setKtmFiles((prev) => ({ ...prev, [index]: f }));
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {currentJenisTim === 'alumni' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <Input label="Nama Alumni" required placeholder="Nama lengkap alumni" {...register(`anggota.${index}.nama_eksternal` as const)} />
                      <Input label="NIK" placeholder="Nomor Induk Kependudukan" {...register(`anggota.${index}.nik_eksternal` as const)} />
                      <Input label="Institusi / Tempat Kerja" placeholder="Nama instansi" {...register(`anggota.${index}.instansi_eksternal` as const)} />
                      <Input label="Alamat Institusi" placeholder="Alamat instansi" {...register(`anggota.${index}.alamat_eksternal` as const)} />
                      <Input label="Email" type="email" placeholder="Email alumni" {...register(`anggota.${index}.email_eksternal` as const)} />
                      <Input label="Telepon / WhatsApp" placeholder="08..." {...register(`anggota.${index}.whatsapp_eksternal` as const)} />
                    </div>
                  )}

                  {currentJenisTim === 'dosen_eksternal' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Input label="Nama Dosen Eksternal" required placeholder="Nama & gelar" {...register(`anggota.${index}.nama_eksternal` as const)} />
                      <Input label="NIDN / NUPTK" placeholder="NIDN eksternal" {...register(`anggota.${index}.nidn_eksternal` as const)} />
                      <Input label="Perguruan Tinggi Asal" placeholder="Nama kampus asal" {...register(`anggota.${index}.instansi_eksternal` as const)} />
                    </div>
                  )}

                  {currentJenisTim === 'eksternal' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Input label="Nama Perwakilan" required placeholder="Nama lengkap" {...register(`anggota.${index}.nama_eksternal` as const)} />
                      <Input label="Nama Instansi / Mitra" placeholder="Perusahaan / instansi" {...register(`anggota.${index}.instansi_eksternal` as const)} />
                      <Input label="Email / Kontak" placeholder="Email atau no. HP" {...register(`anggota.${index}.telepon_eksternal` as const)} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD 4: MITRA KEGIATAN */}
        <div className="card">
          <div className="card-header border-b px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
                Mitra Kegiatan {jenis === 'pengabdian' ? '(Wajib Minimal 1)' : '(Opsional)'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Data mitra sasaran atau mitra kerjasama beserta surat kesediaan mitra.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() =>
                appendMitra({
                  tipe_mitra_id: undefined as any,
                  jenis_mitra_id: undefined as any,
                  nama_mitra: '',
                })
              }
            >
              Tambah Mitra
            </Button>
          </div>
          <div className="card-body p-6 space-y-4">
            {errors.mitra?.message && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {errors.mitra.message as string}
              </div>
            )}
            {mitraFields.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada mitra ditambahkan. Klik &ldquo;Tambah Mitra&rdquo; untuk melengkapi data mitra.
              </p>
            )}

            {mitraFields.map((field, index) => {
              const currentMitra = mitraWatch?.[index];
              const rowErr = (errors.mitra as any)?.[index];

              return (
                <div key={field.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Mitra #{index + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={16} className="text-rose-600" />}
                      onClick={() => removeMitra(index)}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <AsyncSelect
                      label="Tipe Mitra"
                      required
                      placeholder="Pilih tipe mitra..."
                      value={currentMitra?.tipe_mitra_id ? { value: currentMitra.tipe_mitra_id, label: currentMitra._tipeLabel || `Tipe #${currentMitra.tipe_mitra_id}` } : null}
                      error={rowErr?.tipe_mitra_id?.message}
                      loadOptions={loadTipeMitraOptions}
                      onChange={(val: any) => {
                        setValue(`mitra.${index}.tipe_mitra_id`, val ? Number(val.value) : (undefined as any));
                        setValue(`mitra.${index}._tipeLabel`, val?.label || '');
                      }}
                    />
                    <AsyncSelect
                      label="Jenis Mitra"
                      required
                      placeholder="Pilih jenis mitra..."
                      value={currentMitra?.jenis_mitra_id ? { value: currentMitra.jenis_mitra_id, label: currentMitra._jenisLabel || `Jenis #${currentMitra.jenis_mitra_id}` } : null}
                      error={rowErr?.jenis_mitra_id?.message}
                      loadOptions={loadJenisMitraOptions}
                      onChange={(val: any) => {
                        setValue(`mitra.${index}.jenis_mitra_id`, val ? Number(val.value) : (undefined as any));
                        setValue(`mitra.${index}._jenisLabel`, val?.label || '');
                      }}
                    />
                    <Input
                      label="Nama Mitra"
                      required
                      placeholder="Nama lembaga / kelompok mitra"
                      error={rowErr?.nama_mitra?.message}
                      {...register(`mitra.${index}.nama_mitra` as const)}
                    />
                    <Input label="Nama Pimpinan Mitra" placeholder="Nama pimpinan" {...register(`mitra.${index}.nama_pimpinan` as const)} />
                    <Input label="Jabatan Pimpinan" placeholder="Ketua / Direktur / Lurah" {...register(`mitra.${index}.jabatan_pimpinan` as const)} />
                    <Input label="Jarak Mitra dari PT (km)" type="number" step="0.1" placeholder="Contoh: 12.5" {...register(`mitra.${index}.jarak_mitra_pt` as const)} />
                    <Input label="Kontribusi Mitra (Cash / In-Kind)" placeholder="Misal: Rp 2.500.000 / Ruang pelatihan" {...register(`mitra.${index}.kontribusi_pendanaan` as const)} />
                    <div className="md:col-span-2">
                      <Input label="Alamat Mitra" placeholder="Alamat lengkap mitra" {...register(`mitra.${index}.alamat_mitra` as const)} />
                    </div>
                    <div className="col-span-full">
                      <Textarea label="Bidang Masalah Mitra" rows={2} placeholder="Ringkasan permasalahan mitra yang ditangani..." {...register(`mitra.${index}.bidang_masalah` as const)} />
                    </div>
                    <Input
                      label="Upload Surat Permintaan Mitra (PDF/DOCX/IMG)"
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setSuratPermintaanFiles((prev) => ({ ...prev, [index]: f }));
                      }}
                    />
                    <Input
                      label="Upload Surat Pernyataan Mitra (PDF/DOCX/IMG)"
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setSuratPernyataanFiles((prev) => ({ ...prev, [index]: f }));
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD 5: TARGET LUARAN PROPOSAL */}
        <div className="card">
          <div className="card-header border-b px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Award size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
                Target Luaran Proposal
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rencana luaran wajib dan tambahan (publikasi jurnal, prosiding, HKI, buku).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() =>
                appendLuaran({
                  kategori_luaran_id: undefined as any,
                  jenis_luaran_id: undefined,
                  deskripsi: '',
                })
              }
            >
              Tambah Target Luaran
            </Button>
          </div>
          <div className="card-body p-6 space-y-4">
            {luaranFields.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada target luaran ditambahkan.
              </p>
            )}

            {luaranFields.map((field, index) => {
              const currentLuaran = luaranWatch?.[index];
              const rowErr = (errors.target_luaran as any)?.[index];

              return (
                <div key={field.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-3">
                    <AsyncSelect
                      label="Kategori Luaran"
                      required
                      placeholder="Pilih kategori..."
                      value={currentLuaran?.kategori_luaran_id ? { value: currentLuaran.kategori_luaran_id, label: currentLuaran._kategoriLabel || `Kategori #${currentLuaran.kategori_luaran_id}` } : null}
                      error={rowErr?.kategori_luaran_id?.message}
                      loadOptions={loadKategoriLuaranOptions}
                      onChange={(val: any) => {
                        setValue(`target_luaran.${index}.kategori_luaran_id`, val ? Number(val.value) : (undefined as any));
                        setValue(`target_luaran.${index}._kategoriLabel`, val?.label || '');
                        setValue(`target_luaran.${index}.jenis_luaran_id`, undefined);
                        setValue(`target_luaran.${index}._jenisLabel`, '');
                      }}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <AsyncSelect
                      key={`jl-${index}-${currentLuaran?.kategori_luaran_id || 0}`}
                      label="Jenis Luaran"
                      placeholder="Pilih jenis luaran..."
                      isClearable
                      isDisabled={!currentLuaran?.kategori_luaran_id}
                      value={currentLuaran?.jenis_luaran_id ? { value: currentLuaran.jenis_luaran_id, label: currentLuaran._jenisLabel || `Jenis #${currentLuaran.jenis_luaran_id}` } : null}
                      loadOptions={(q) => loadJenisLuaranOptions(currentLuaran?.kategori_luaran_id, q)}
                      onChange={(val: any) => {
                        setValue(`target_luaran.${index}.jenis_luaran_id`, val ? Number(val.value) : undefined);
                        setValue(`target_luaran.${index}._jenisLabel`, val?.label || '');
                      }}
                    />
                  </div>
                  <div className="md:col-span-5">
                    <Input
                      label="Deskripsi Target Luaran"
                      required
                      placeholder="Misal: Artikel terbit di Jurnal SINTA 3"
                      error={rowErr?.deskripsi?.message}
                      {...register(`target_luaran.${index}.deskripsi` as const)}
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={16} className="text-rose-600" />}
                      onClick={() => removeLuaran(index)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD 6: RINCIAN SUMBER DANA */}
        <div className="card">
          <div className="card-header border-b px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Wallet size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
                Rincian Sumber Dana
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rincian sumber pendanaan kegiatan (Internal PT, Kemendikbudristek, Mitra, atau Mandiri).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() =>
                appendDana({
                  sumber_dana_id: undefined as any,
                  jumlah: 0,
                  keterangan: '',
                })
              }
            >
              Tambah Sumber Dana
            </Button>
          </div>
          <div className="card-body p-6 space-y-4">
            {danaFields.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada rincian sumber dana. Klik &ldquo;Tambah Sumber Dana&rdquo; bila ingin merinci sumber pendanaan.
              </p>
            )}

            {danaFields.map((field, index) => {
              const currentDana = danaWatch?.[index];
              const rowErr = (errors.sumber_dana as any)?.[index];

              return (
                <div key={field.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-4">
                    <AsyncSelect
                      label="Sumber Dana"
                      required
                      placeholder="Pilih sumber dana..."
                      value={currentDana?.sumber_dana_id ? { value: currentDana.sumber_dana_id, label: currentDana._sumberLabel || `Sumber #${currentDana.sumber_dana_id}` } : null}
                      error={rowErr?.sumber_dana_id?.message}
                      loadOptions={loadSumberDanaOptions}
                      onChange={(val: any) => {
                        setValue(`sumber_dana.${index}.sumber_dana_id`, val ? Number(val.value) : (undefined as any));
                        setValue(`sumber_dana.${index}._sumberLabel`, val?.label || '');
                      }}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <Input
                      label="Jumlah (Rp)"
                      type="number"
                      required
                      error={rowErr?.jumlah?.message}
                      {...register(`sumber_dana.${index}.jumlah` as const, { valueAsNumber: true })}
                    />
                  </div>
                  <div className="md:col-span-4">
                    <Input
                      label="Keterangan (Opsional)"
                      placeholder="Catatan pendanaan"
                      {...register(`sumber_dana.${index}.keterangan` as const)}
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={16} className="text-rose-600" />}
                      onClick={() => removeDana(index)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD 7: INTEGRASI MATA KULIAH SIAKAD */}
        <div className="card">
          <div className="card-header border-b px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
                Integrasi Mata Kuliah (SIAKAD)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rencana pemanfaatan hasil kegiatan untuk bahan ajar mata kuliah atau konversi nilai/SKS mahasiswa.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() =>
                appendMk({
                  mata_kuliah_id: undefined,
                  program_studi_id: undefined,
                  deskripsi: '',
                })
              }
            >
              Tambah Mata Kuliah
            </Button>
          </div>
          <div className="card-body p-6 space-y-4">
            {mkFields.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada integrasi mata kuliah ditambahkan.
              </p>
            )}

            {mkFields.map((field, index) => {
              const currentMk = mkWatch?.[index];

              return (
                <div key={field.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-4">
                    <AsyncSelect
                      label="Mata Kuliah SIAKAD"
                      placeholder="Cari kode / nama mata kuliah..."
                      isClearable
                      value={currentMk?.mata_kuliah_id ? { value: currentMk.mata_kuliah_id, label: currentMk._mkLabel || currentMk.nama_mata_kuliah || `MK #${currentMk.mata_kuliah_id}` } : null}
                      loadOptions={loadMatkulOptions}
                      onChange={(val: any) => {
                        setValue(`mata_kuliah_integrasi.${index}.mata_kuliah_id`, val ? Number(val.value) : undefined);
                        setValue(`mata_kuliah_integrasi.${index}._mkLabel`, val?.label || '');
                        if (val) {
                          setValue(`mata_kuliah_integrasi.${index}.kode_mata_kuliah`, val.kode_mk || '');
                          setValue(`mata_kuliah_integrasi.${index}.nama_mata_kuliah`, val.nama_mk || '');
                          if (val.program_studi_id) {
                            setValue(`mata_kuliah_integrasi.${index}.program_studi_id`, Number(val.program_studi_id));
                            setValue(`mata_kuliah_integrasi.${index}._prodiLabel`, val.program_studi_nama || '');
                          }
                        }
                      }}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <AsyncSelect
                      label="Program Studi"
                      placeholder="Pilih prodi..."
                      isClearable
                      value={currentMk?.program_studi_id ? { value: currentMk.program_studi_id, label: currentMk._prodiLabel || `Prodi #${currentMk.program_studi_id}` } : null}
                      loadOptions={loadProdiOptions}
                      onChange={(val: any) => {
                        setValue(`mata_kuliah_integrasi.${index}.program_studi_id`, val ? Number(val.value) : undefined);
                        setValue(`mata_kuliah_integrasi.${index}._prodiLabel`, val?.label || '');
                      }}
                    />
                  </div>
                  <div className="md:col-span-4">
                    <Input
                      label="Deskripsi Pemanfaatan / Konversi"
                      placeholder="Contoh: Bahan kajian RPS & konversi 3 SKS"
                      {...register(`mata_kuliah_integrasi.${index}.deskripsi` as const)}
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={16} className="text-rose-600" />}
                      onClick={() => removeMk(index)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD 8: TEMPLATE & UPLOAD BERKAS PROPOSAL */}
        <div className="card">
          <div className="card-header border-b px-6 py-4">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Upload size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
              Template &amp; Berkas Proposal (PDF)
            </h2>
          </div>
          <div className="card-body p-6 space-y-4">
            {templates.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">Unduh Template Proposal Resmi:</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {templates.map((tpl) => (
                    <a
                      key={tpl.id}
                      href={tpl.file_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 hover:border-[var(--module-primary,#0d9488)] transition-colors"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800">{tpl.nama}</div>
                        {tpl.kategori && <div className="text-2xs text-slate-500">{tpl.kategori}</div>}
                      </div>
                      <Download size={16} style={{ color: 'var(--module-primary, #0d9488)' }} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {mode === 'edit' && initialData?.file_proposal_url && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-700 font-medium">Berkas Proposal Saat Ini Tersimpan</span>
                <a
                  href={initialData.file_proposal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold underline"
                  style={{ color: 'var(--module-primary, #0d9488)' }}
                >
                  Lihat PDF Proposal
                </a>
              </div>
            )}

            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center bg-slate-50">
              <FileText className="mx-auto mb-2" size={32} style={{ color: 'var(--module-primary, #0d9488)' }} />
              <div className="text-sm font-bold text-slate-800 mb-1">
                {fileProposal ? fileProposal.name : 'Pilih File PDF Proposal'}
              </div>
              <p className="text-xs text-slate-400 mb-4">Format PDF sesuai panduan hibah (Maksimal 10 MB)</p>
              <Input
                type="file"
                accept=".pdf"
                className="max-w-xs mx-auto"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    setFileProposal(e.target.files[0]);
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={() => router.back()}>
            Batal
          </Button>
          <Button
            type="button"
            variant="outline"
            isLoading={submitting}
            icon={<Save size={16} />}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            onClick={() => handleSubmit((data) => onSubmit(data, 'draft'))()}
          >
            Simpan Sebagai Draf
          </Button>
          <Button type="submit" isLoading={submitting} icon={<Send size={16} />}>
            {mode === 'edit' ? 'Simpan & Ajukan ke Evaluasi Reviewer' : 'Simpan & Ajukan ke Evaluasi Reviewer'}
          </Button>
        </div>
      </form>
    </div>
  );
}
