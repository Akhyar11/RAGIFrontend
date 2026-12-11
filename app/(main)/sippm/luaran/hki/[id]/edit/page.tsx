'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { LuaranFilePicker } from '@/components/sippm/LuaranDocumentSection';
import { SdgGoalSelector } from '@/components/sippm/SdgGoalPicker';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import { JENIS_LUARAN_HKI_OPTIONS } from '@/lib/sippm-luaran-constants';
import type { HkiDanBuku } from '@/types/sippm.types';

const editHkiSchema = z.object({
  judul: z.string().min(4, 'Judul karya HKI / buku minimal 4 karakter'),
  jenis_luaran: z.string().min(1, 'Kategori HKI / luaran wajib dipilih'),
  nomor_pencatatan_isbn: z.string().min(3, 'Nomor pencatatan / paten / ISBN wajib diisi'),
  penerbit_lembaga: z.string().min(2, 'Lembaga pencatat / penerbit wajib diisi'),
  tgl_terbit_catat: z.string().min(1, 'Tanggal terbit / catat wajib diisi'),
  keterangan: z.string().optional(),
  proposal_id: z.string().nullable().optional(),
  pegawai_id: z.string().nullable().optional(),
});

type EditHkiFormValues = z.infer<typeof editHkiSchema>;

export default function EditHkiPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();
  const canCreate = hasPermission('sippm.luaran.create');
  const canVerify = hasPermission('sippm.luaran.verify');
  const isLppmAdmin = isAdmin || isSuperAdmin || hasRole('admin_lppm') || canVerify;

  const [item, setItem] = useState<HkiDanBuku | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);

  const [selectedProposalOption, setSelectedProposalOption] = useState<{ value: string; label: string } | null>(null);
  const [selectedDosenOption, setSelectedDosenOption] = useState<{ value: string; label: string } | null>(null);

  const [fileSertifikat, setFileSertifikat] = useState<File | null>(null);
  const [fileProposal, setFileProposal] = useState<File | null>(null);
  const [fileLaporan, setFileLaporan] = useState<File | null>(null);
  const [filePendukung, setFilePendukung] = useState<File | null>(null);
  const [sdgGoals, setSdgGoals] = useState<number[]>([]);

  const [removeSertifikat, setRemoveSertifikat] = useState(false);
  const [removeProposal, setRemoveProposal] = useState(false);
  const [removeLaporan, setRemoveLaporan] = useState(false);
  const [removePendukung, setRemovePendukung] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<EditHkiFormValues>({
    resolver: zodResolver(editHkiSchema),
    defaultValues: {
      judul: '',
      jenis_luaran: 'hak_cipta',
      nomor_pencatatan_isbn: '',
      penerbit_lembaga: '',
      tgl_terbit_catat: '',
      keterangan: '',
      proposal_id: null,
      pegawai_id: null,
    },
  });

  const watchedSdgFields = useWatch({
    control,
    name: ['judul', 'jenis_luaran', 'penerbit_lembaga', 'keterangan'],
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!id || Number.isNaN(id)) return;
      setLoading(true);
      setAccessDenied(null);
      try {
        const res = await sippmService.getHkiDetail(id);
        if (!active) return;
        const hki = res.data;
        if (!hki) {
          setAccessDenied('Data HKI / Paten tidak ditemukan.');
          return;
        }

        const ownPegawaiId = user?.pegawai?.id ? Number(user.pegawai.id) : null;
        const allowed =
          isLppmAdmin || (canCreate && ownPegawaiId !== null && Number(hki.pegawai_id) === ownPegawaiId);

        if (!allowed) {
          setAccessDenied('Hanya Admin LPPM atau pegawai pemilik HKI yang dapat mengubah data ini.');
          return;
        }

        setItem(hki);
        setSdgGoals(Array.isArray(hki.sdg_goals) ? hki.sdg_goals : []);
        reset({
          judul: hki.judul || hki.judul_hki || '',
          jenis_luaran: hki.jenis_luaran || 'hak_cipta',
          nomor_pencatatan_isbn: hki.nomor_pencatatan_isbn || hki.nomor_pendaftaran || '',
          penerbit_lembaga: hki.penerbit_lembaga || '',
          tgl_terbit_catat: hki.tgl_terbit_catat ? String(hki.tgl_terbit_catat).slice(0, 10) : '',
          keterangan: hki.keterangan || '',
          proposal_id: hki.proposal_id ? String(hki.proposal_id) : null,
          pegawai_id: hki.pegawai_id ? String(hki.pegawai_id) : null,
        });

        if (hki.proposal) {
          setSelectedProposalOption({
            value: String(hki.proposal.id),
            label: `${hki.proposal.kode_proposal || `ID-${hki.proposal.id}`} · ${hki.proposal.judul}`,
          });
        }
        if (hki.pegawai) {
          setSelectedDosenOption({
            value: String(hki.pegawai.id),
            label: `${hki.pegawai.nama_lengkap}${hki.pegawai.nidn ? ` · NIDN ${hki.pegawai.nidn}` : ''}`,
          });
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal memuat data HKI / Paten untuk diedit.';
        setAccessDenied(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id, user?.pegawai?.id, isLppmAdmin, canCreate, reset]);

  const itemPegawaiId = item?.pegawai_id ?? null;
  const loadProposalOptions = useCallback(
    async (search: string) => {
      try {
        const res = await sippmService.getLuaranProposalOptions(search, itemPegawaiId);
        const list = Array.isArray(res.data) ? res.data : [];
        return list.map((p) => ({
          value: String(p.id),
          label: `${p.kode_proposal || `ID-${p.id}`} · ${p.judul}${p.tahun_anggaran ? ` (${p.tahun_anggaran})` : ''}`,
        }));
      } catch {
        return [];
      }
    },
    [itemPegawaiId]
  );

  const loadDosenOptions = useCallback(async (search: string) => {
    try {
      const res = await sippmService.getDosenReference(search);
      const list = Array.isArray(res.data) ? res.data : [];
      return list.map((d: { id: number; nama_lengkap: string; nidn?: string | null }) => ({
        value: String(d.id),
        label: `${d.nama_lengkap}${d.nidn ? ` · NIDN ${d.nidn}` : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const onSubmit = async (values: EditHkiFormValues) => {
    if (!item) return;
    setSaving(true);
    try {
      await sippmService.updateHki(item.id, {
        judul: values.judul.trim(),
        jenis_luaran: values.jenis_luaran,
        nomor_pencatatan_isbn: values.nomor_pencatatan_isbn.trim(),
        penerbit_lembaga: values.penerbit_lembaga.trim(),
        tgl_terbit_catat: values.tgl_terbit_catat,
        keterangan: values.keterangan?.trim() || null,
        sdg_goals: sdgGoals,
        proposal_id: values.proposal_id ? Number(values.proposal_id) : null,
        pegawai_id: isLppmAdmin && values.pegawai_id ? Number(values.pegawai_id) : item.pegawai_id,
        file_sertifikat_buku: fileSertifikat,
        file_proposal: fileProposal,
        file_laporan: fileLaporan,
        file_pendukung: filePendukung,
        remove_file_sertifikat_buku: removeSertifikat,
        remove_file_proposal: removeProposal,
        remove_file_laporan: removeLaporan,
        remove_file_pendukung: removePendukung,
      });

      toast.success('Data HKI / Paten & dokumen berhasil diperbarui.');
      router.push(`/sippm/luaran/hki/${item.id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui data HKI / Paten.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Edit HKI, Paten & Buku"
        description="Perbarui metadata sertifikat HKI/paten/buku, tautkan proposal kegiatan, dan lengkapi berkas dokumen."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'HKI & Paten', href: '/sippm/luaran/hki' },
          { label: item ? `#${item.id}` : 'Detail', href: item ? `/sippm/luaran/hki/${item.id}` : undefined },
          { label: 'Edit' },
        ]}
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.back()}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            Kembali
          </Button>
        }
      />

      {loading ? (
        <div className="card p-8 text-center text-xs text-slate-500">
          Memuat formulir edit HKI &amp; Paten...
        </div>
      ) : accessDenied || !item ? (
        <div className="card p-6 text-center space-y-2">
          <ShieldAlert size={48} className="mx-auto text-rose-500 opacity-60" />
          <div className="text-sm font-bold text-slate-800">Tidak Dapat Membuka Halaman Edit</div>
          <p className="text-xs text-slate-500">{accessDenied || 'Data tidak ditemukan.'}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="card p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
              Metadata HKI / Paten / Buku
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <Input
                  label="Judul Karya Intelektual / Paten / Buku"
                  required
                  placeholder="Masukkan judul karya HKI / paten / buku"
                  error={errors.judul?.message}
                  {...register('judul')}
                />
              </div>

              <Controller
                control={control}
                name="jenis_luaran"
                render={({ field }) => (
                  <Select
                    label="Kategori Luaran HKI / Buku"
                    required
                    value={field.value}
                    onChange={(val) => field.onChange(String(val))}
                    options={JENIS_LUARAN_HKI_OPTIONS}
                    error={errors.jenis_luaran?.message}
                  />
                )}
              />

              <Input
                label="Nomor Pencatatan / Paten / ISBN"
                required
                placeholder="Misal: EC00202612345 / IDS000012345"
                error={errors.nomor_pencatatan_isbn?.message}
                {...register('nomor_pencatatan_isbn')}
              />

              <Input
                label="Lembaga Pencatat / Penerbit"
                required
                placeholder="Misal: DJKI Kemenkumham"
                error={errors.penerbit_lembaga?.message}
                {...register('penerbit_lembaga')}
              />

              <Input
                label="Tanggal Terbit / Catat"
                type="date"
                required
                error={errors.tgl_terbit_catat?.message}
                {...register('tgl_terbit_catat')}
              />

              <div className="md:col-span-2">
                <AsyncSelect
                  label="Tautkan ke Proposal Penelitian / Pengabdian (Opsional)"
                  placeholder="Cari kode atau judul proposal..."
                  isClearable
                  loadOptions={loadProposalOptions}
                  value={selectedProposalOption}
                  onChange={(opt) => {
                    const next = (opt as { value: string; label: string } | null) || null;
                    setSelectedProposalOption(next);
                    setValue('proposal_id', next ? next.value : null);
                  }}
                />
              </div>

              {isLppmAdmin && (
                <div>
                  <AsyncSelect
                    label="Pegawai / Dosen Pemilik Data"
                    placeholder="Cari nama dosen..."
                    loadOptions={loadDosenOptions}
                    value={selectedDosenOption}
                    onChange={(opt) => {
                      const next = (opt as { value: string; label: string } | null) || null;
                      setSelectedDosenOption(next);
                      setValue('pegawai_id', next ? next.value : null);
                    }}
                  />
                </div>
              )}

              <div className="md:col-span-2 lg:col-span-3">
                <Textarea
                  label="Keterangan / Catatan Tambahan (Opsional)"
                  placeholder="Catatan tambahan mengenai sertifikat HKI, klaim paten, atau keterkaitan hibah..."
                  error={errors.keterangan?.message}
                  {...register('keterangan')}
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <SdgGoalSelector
                  value={sdgGoals}
                  onChange={setSdgGoals}
                  suggestionTexts={watchedSdgFields}
                />
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Kelengkapan Berkas Dokumen
              </h3>
              <p className="text-2xs text-slate-500">
                Lengkapi sertifikat HKI/paten/buku, dokumen proposal, laporan kegiatan, dan dokumen pendukung bila ada (PDF/DOC/Gambar, maks 10MB).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <LuaranFilePicker
                label="Sertifikat HKI / Paten / Buku"
                hint="Scan sertifikat DJKI Kemenkumham atau naskah cover & ISBN buku"
                existingUrl={item.file_sertifikat_buku_url}
                selectedFile={fileSertifikat}
                markedForRemoval={removeSertifikat}
                onSelectFile={setFileSertifikat}
                onToggleRemove={setRemoveSertifikat}
              />

              <LuaranFilePicker
                label="Dokumen Proposal Terkait"
                hint="File proposal penelitian/pengabdian yang menghasilkan luaran ini"
                existingUrl={item.file_proposal_url}
                selectedFile={fileProposal}
                markedForRemoval={removeProposal}
                onSelectFile={setFileProposal}
                onToggleRemove={setRemoveProposal}
              />

              <LuaranFilePicker
                label="Dokumen Laporan Kegiatan"
                hint="Laporan kemajuan / laporan akhir kegiatan penelitian atau pengabdian"
                existingUrl={item.file_laporan_url}
                selectedFile={fileLaporan}
                markedForRemoval={removeLaporan}
                onSelectFile={setFileLaporan}
                onToggleRemove={setRemoveLaporan}
              />

              <LuaranFilePicker
                label="Dokumen Pendukung Lainnya"
                hint="Deskripsi invensi, surat pengalihan hak cipta, atau lampiran lain"
                existingUrl={item.file_pendukung_url}
                selectedFile={filePendukung}
                markedForRemoval={removePendukung}
                onSelectFile={setFilePendukung}
                onToggleRemove={setRemovePendukung}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                icon={<Save size={16} />}
                isLoading={saving}
              >
                Simpan Perubahan
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
