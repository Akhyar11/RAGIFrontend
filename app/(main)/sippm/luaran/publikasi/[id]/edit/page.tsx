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
import {
  INDEXING_PUBLIKASI_OPTIONS,
  JENIS_PUBLIKASI_OPTIONS,
} from '@/lib/sippm-luaran-constants';
import type { PublikasiIlmiah } from '@/types/sippm.types';

const editPublikasiSchema = z.object({
  judul_artikel: z.string().min(5, 'Judul artikel minimal 5 karakter'),
  nama_jurnal_prosiding: z.string().min(3, 'Nama jurnal / prosiding wajib diisi'),
  jenis_publikasi: z.string().min(1, 'Jenis publikasi wajib dipilih'),
  indexing: z.string().optional(),
  volume_issue_tahun: z.string().min(1, 'Volume / Issue / Tahun wajib diisi'),
  tgl_terbit: z.string().optional(),
  doi: z.string().optional(),
  url_artikel: z.string().optional(),
  publisher: z.string().optional(),
  citation_count: z.string().optional(),
  scopus_eid: z.string().optional(),
  sinta_article_id: z.string().optional(),
  keterangan: z.string().optional(),
  proposal_id: z.string().nullable().optional(),
  pegawai_id: z.string().nullable().optional(),
});

type EditPublikasiFormValues = z.infer<typeof editPublikasiSchema>;

export default function EditPublikasiPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();
  const canCreate = hasPermission('sippm.luaran.create');
  const canVerify = hasPermission('sippm.luaran.verify');
  const isLppmAdmin = isAdmin || isSuperAdmin || hasRole('admin_lppm') || canVerify;

  const [item, setItem] = useState<PublikasiIlmiah | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);

  const [selectedProposalOption, setSelectedProposalOption] = useState<{ value: string; label: string } | null>(null);
  const [selectedDosenOption, setSelectedDosenOption] = useState<{ value: string; label: string } | null>(null);

  const [fileArtikel, setFileArtikel] = useState<File | null>(null);
  const [fileProposal, setFileProposal] = useState<File | null>(null);
  const [fileLaporan, setFileLaporan] = useState<File | null>(null);
  const [filePendukung, setFilePendukung] = useState<File | null>(null);
  const [sdgGoals, setSdgGoals] = useState<number[]>([]);

  const [removeArtikel, setRemoveArtikel] = useState(false);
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
  } = useForm<EditPublikasiFormValues>({
    resolver: zodResolver(editPublikasiSchema),
    defaultValues: {
      judul_artikel: '',
      nama_jurnal_prosiding: '',
      jenis_publikasi: 'jurnal_nasional_terakreditasi',
      indexing: 'lainnya',
      volume_issue_tahun: '',
      tgl_terbit: '',
      doi: '',
      url_artikel: '',
      publisher: '',
      citation_count: '0',
      scopus_eid: '',
      sinta_article_id: '',
      keterangan: '',
      proposal_id: null,
      pegawai_id: null,
    },
  });

  const watchedSdgFields = useWatch({
    control,
    name: ['judul_artikel', 'nama_jurnal_prosiding', 'publisher', 'keterangan'],
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!id || Number.isNaN(id)) return;
      setLoading(true);
      setAccessDenied(null);
      try {
        const res = await sippmService.getPublikasiDetail(id);
        if (!active) return;
        const pub = res.data;
        if (!pub) {
          setAccessDenied('Data publikasi ilmiah tidak ditemukan.');
          return;
        }

        const ownPegawaiId = user?.pegawai?.id ? Number(user.pegawai.id) : null;
        const allowed =
          isLppmAdmin || (canCreate && ownPegawaiId !== null && Number(pub.pegawai_id) === ownPegawaiId);

        if (!allowed) {
          setAccessDenied('Hanya Admin LPPM atau pegawai pemilik publikasi yang dapat mengubah data ini.');
          return;
        }

        setItem(pub);
        setSdgGoals(Array.isArray(pub.sdg_goals) ? pub.sdg_goals : []);
        reset({
          judul_artikel: pub.judul_artikel || '',
          nama_jurnal_prosiding: pub.nama_jurnal_prosiding || pub.nama_jurnal || '',
          jenis_publikasi: pub.jenis_publikasi || 'jurnal_nasional_terakreditasi',
          indexing: pub.indexing || 'lainnya',
          volume_issue_tahun: pub.volume_issue_tahun || '',
          tgl_terbit: pub.tgl_terbit ? String(pub.tgl_terbit).slice(0, 10) : '',
          doi: pub.doi || '',
          url_artikel: pub.url_artikel || '',
          publisher: pub.publisher || '',
          citation_count: String(pub.citation_count ?? 0),
          scopus_eid: pub.scopus_eid || '',
          sinta_article_id: pub.sinta_article_id || '',
          keterangan: pub.keterangan || '',
          proposal_id: pub.proposal_id ? String(pub.proposal_id) : null,
          pegawai_id: pub.pegawai_id ? String(pub.pegawai_id) : null,
        });

        if (pub.proposal) {
          setSelectedProposalOption({
            value: String(pub.proposal.id),
            label: `${pub.proposal.kode_proposal || `ID-${pub.proposal.id}`} · ${pub.proposal.judul}`,
          });
        }
        if (pub.pegawai) {
          setSelectedDosenOption({
            value: String(pub.pegawai.id),
            label: `${pub.pegawai.nama_lengkap}${pub.pegawai.nidn ? ` · NIDN ${pub.pegawai.nidn}` : ''}`,
          });
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal memuat data publikasi untuk diedit.';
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

  const onSubmit = async (values: EditPublikasiFormValues) => {
    if (!item) return;
    setSaving(true);
    try {
      await sippmService.updatePublikasi(item.id, {
        judul_artikel: values.judul_artikel.trim(),
        nama_jurnal_prosiding: values.nama_jurnal_prosiding.trim(),
        jenis_publikasi: values.jenis_publikasi,
        indexing: values.indexing || 'lainnya',
        volume_issue_tahun: values.volume_issue_tahun.trim(),
        tgl_terbit: values.tgl_terbit?.trim() || null,
        doi: values.doi?.trim() || null,
        url_artikel: values.url_artikel?.trim() || null,
        publisher: values.publisher?.trim() || null,
        citation_count: values.citation_count ? Number(values.citation_count) || 0 : 0,
        scopus_eid: values.scopus_eid?.trim() || null,
        sinta_article_id: values.sinta_article_id?.trim() || null,
        keterangan: values.keterangan?.trim() || null,
        sdg_goals: sdgGoals,
        proposal_id: values.proposal_id ? Number(values.proposal_id) : null,
        pegawai_id: isLppmAdmin && values.pegawai_id ? Number(values.pegawai_id) : item.pegawai_id,
        file_artikel: fileArtikel,
        file_proposal: fileProposal,
        file_laporan: fileLaporan,
        file_pendukung: filePendukung,
        remove_file_artikel: removeArtikel,
        remove_file_proposal: removeProposal,
        remove_file_laporan: removeLaporan,
        remove_file_pendukung: removePendukung,
      });

      toast.success('Data publikasi & dokumen berhasil diperbarui.');
      router.push(`/sippm/luaran/publikasi/${item.id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui data publikasi ilmiah.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Edit Publikasi Ilmiah & Dokumen"
        description="Perbarui metadata artikel, tautkan proposal penelitian/pengabdian, dan lengkapi berkas dokumen."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Publikasi Ilmiah', href: '/sippm/luaran/publikasi' },
          { label: item ? `#${item.id}` : 'Detail', href: item ? `/sippm/luaran/publikasi/${item.id}` : undefined },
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
          Memuat formulir edit publikasi ilmiah...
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
              Metadata Publikasi Ilmiah
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <Input
                  label="Judul Artikel / Karya Ilmiah"
                  required
                  placeholder="Masukkan judul lengkap artikel"
                  error={errors.judul_artikel?.message}
                  {...register('judul_artikel')}
                />
              </div>

              <Input
                label="Nama Jurnal / Prosiding"
                required
                placeholder="Misal: IEEE Access / JTIIK"
                error={errors.nama_jurnal_prosiding?.message}
                {...register('nama_jurnal_prosiding')}
              />

              <Controller
                control={control}
                name="jenis_publikasi"
                render={({ field }) => (
                  <Select
                    label="Jenis Publikasi"
                    required
                    value={field.value}
                    onChange={(val) => field.onChange(String(val))}
                    options={JENIS_PUBLIKASI_OPTIONS}
                    error={errors.jenis_publikasi?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="indexing"
                render={({ field }) => (
                  <Select
                    label="Kategori Indeksasi"
                    value={field.value || 'lainnya'}
                    onChange={(val) => field.onChange(String(val))}
                    options={INDEXING_PUBLIKASI_OPTIONS}
                    error={errors.indexing?.message}
                  />
                )}
              />

              <Input
                label="Volume / Issue / Tahun Terbit"
                required
                placeholder="Misal: Vol. 14 No. 2 (2026)"
                error={errors.volume_issue_tahun?.message}
                {...register('volume_issue_tahun')}
              />

              <Input
                label="Tanggal Terbit (Opsional)"
                type="date"
                hint="Menentukan periode akademik & bundle IKU 5 tanpa tumpang tindih"
                error={errors.tgl_terbit?.message}
                {...register('tgl_terbit')}
              />

              <Input
                label="Penerbit (Publisher)"
                placeholder="Misal: Elsevier / IEEE / LPPM"
                error={errors.publisher?.message}
                {...register('publisher')}
              />

              <Input
                label="Nomor DOI"
                placeholder="10.1016/j.xxx"
                error={errors.doi?.message}
                {...register('doi')}
              />

              <Input
                label="URL Artikel"
                placeholder="https://..."
                error={errors.url_artikel?.message}
                {...register('url_artikel')}
              />

              <Input
                label="Jumlah Sitasi"
                type="number"
                min={0}
                error={errors.citation_count?.message}
                {...register('citation_count')}
              />

              <Input
                label="Scopus EID (Opsional)"
                placeholder="2-s2.0-..."
                error={errors.scopus_eid?.message}
                {...register('scopus_eid')}
              />

              <Input
                label="SINTA Article ID (Opsional)"
                placeholder="ID artikel SINTA jika ada"
                error={errors.sinta_article_id?.message}
                {...register('sinta_article_id')}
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
                  placeholder="Catatan tambahan mengenai luaran, status LoA, atau keterkaitan hibah..."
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
                Lengkapi naskah artikel, dokumen proposal, laporan kegiatan, dan dokumen pendukung bila ada (PDF/DOC/Gambar, maks 10MB).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <LuaranFilePicker
                label="Naskah / Bukti Publikasi Artikel"
                hint="PDF artikel terbit atau surat penerimaan (LoA)"
                existingUrl={item.file_artikel_url}
                selectedFile={fileArtikel}
                markedForRemoval={removeArtikel}
                onSelectFile={setFileArtikel}
                onToggleRemove={setRemoveArtikel}
              />

              <LuaranFilePicker
                label="Dokumen Proposal Terkait"
                hint="File proposal penelitian/pengabdian yang relevan (jika ada)"
                existingUrl={item.file_proposal_url}
                selectedFile={fileProposal}
                markedForRemoval={removeProposal}
                onSelectFile={setFileProposal}
                onToggleRemove={setRemoveProposal}
              />

              <LuaranFilePicker
                label="Dokumen Laporan Kegiatan"
                hint="Laporan kemajuan / laporan akhir kegiatan penelitian/pengabdian"
                existingUrl={item.file_laporan_url}
                selectedFile={fileLaporan}
                markedForRemoval={removeLaporan}
                onSelectFile={setFileLaporan}
                onToggleRemove={setRemoveLaporan}
              />

              <LuaranFilePicker
                label="Dokumen Pendukung Lainnya"
                hint="Surat tugas, bukti korespondensi, hasil plagiasi, atau berkas lain"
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
