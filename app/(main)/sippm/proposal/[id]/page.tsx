'use client';

import React, { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Edit,
  Send,
  FlaskConical,
  HeartHandshake,
  DollarSign,
  FileText,
  Users,
  ShieldAlert,
  MapPin,
  Building2,
  Award,
  Wallet,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SippmBadge } from '@/components/sippm/SippmBadge';
import { SdgBadgeList } from '@/components/sippm/SdgGoalPicker';
import { sippmService } from '@/services/sippm.service';
import type { ProposalKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

export default function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { hasPermission } = useAuth();

  const canRead = hasPermission('sippm.proposal.read') || hasPermission('sippm.proposal.manage');
  const canEdit =
    hasPermission('sippm.proposal.update') ||
    hasPermission('sippm.proposal.manage');
  const canSubmit =
    hasPermission('sippm.proposal.submit') ||
    hasPermission('sippm.proposal.manage');

  const [proposal, setProposal] = useState<ProposalKegiatan | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submittingProposal, setSubmittingProposal] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    const fetchDetail = async () => {
      try {
        setLoading(true);
        const res = await sippmService.getProposalDetail(Number(resolvedParams.id));
        if (res.data) setProposal(res.data);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Gagal memuat detail proposal');
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [canRead, resolvedParams.id]);

  const executeSubmitProposal = async () => {
    if (!proposal) return;
    try {
      setSubmittingProposal(true);
      await sippmService.submitProposal(proposal.id);
      toast.success('Proposal berhasil diajukan ke LPPM');
      const res = await sippmService.getProposalDetail(proposal.id);
      if (res.data) setProposal(res.data);
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Lengkapi data proposal sebelum mengajukan'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal mengajukan proposal');
      }
    } finally {
      setSubmittingProposal(false);
      setShowSubmitConfirm(false);
    }
  };

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Rincian Proposal Usulan SIPPM"
          action={
            <Button
              variant="outline"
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
            Peran Anda saat ini tidak memiliki permission untuk melihat rincian proposal SIPPM.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="animate-fade-in space-y-6 max-w-5xl mx-auto pb-12">
        <PageHeader
          title="Rincian Proposal Usulan SIPPM"
          description="Memuat detail proposal..."
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.back()}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-12 text-center text-slate-400">Memuat detail proposal usulan...</div>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="animate-fade-in space-y-6 max-w-5xl mx-auto pb-12">
        <PageHeader
          title="Rincian Proposal Usulan SIPPM"
          description="Data proposal tidak ditemukan"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.back()}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-12 text-center text-slate-500">Data proposal tidak ditemukan.</div>
      </div>
    );
  }

  const jenis = proposal.jenis_kegiatan || proposal.skema?.tipe || 'penelitian';
  const isEditable = ['draft', 'revisi', 'revision'].includes(proposal.status);

  return (
    <div className="animate-fade-in space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title={proposal.judul}
        description={`Kode: ${proposal.kode_proposal || `#${proposal.id}`} • ${jenis === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}`}
        action={
          <div className="flex gap-2 items-center">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.back()}
            >
              Kembali
            </Button>
            {isEditable && canEdit && (
              <Button
                variant="outline"
                icon={<Edit size={16} />}
                onClick={() => router.push(`/sippm/proposal/${proposal.id}/edit`)}
              >
                Edit Proposal
              </Button>
            )}
            {isEditable && canSubmit && (
              <Button icon={<Send size={16} />} onClick={() => setShowSubmitConfirm(true)}>
                Ajukan ke LPPM
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SippmBadge status={proposal.status} />
        <Badge variant={jenis === 'pengabdian' ? 'success' : 'blue'}>
          {jenis === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}
        </Badge>
        {proposal.file_proposal_url && (
          <a
            href={proposal.file_proposal_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50"
            style={{ color: 'var(--module-primary, #0d9488)' }}
          >
            <ExternalLink size={13} /> Unduh Berkas Proposal (PDF)
          </a>
        )}
        {(['lolos', 'disetujui_admin', 'approved'].includes(proposal.status) ||
          Boolean(proposal.file_form_penilaian_url)) && (
          <button
            type="button"
            onClick={async () => {
              try {
                const blob = await sippmService.fetchFormPenilaianPdfBlob(proposal.id);
                const url = URL.createObjectURL(blob);
                window.open(url, '_blank');
              } catch (err: any) {
                toast.error(err?.response?.data?.message || 'Gagal membuka Form Penilaian Usulan');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          >
            <FileText size={13} /> Unduh Form Penilaian Usulan (PDF)
          </button>
        )}
      </div>

      {/* Ringkasan Identitas */}
      <div className="card">
        <div className="card-body p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="text-xs text-slate-400 font-semibold mb-1">PERIODE &amp; PELAKSANAAN</div>
            <div className="font-bold text-slate-800 text-sm">
              {proposal.periode?.tahun_anggaran || '-'} ({proposal.periode?.nama_gelombang || '-'})
            </div>
            {(proposal.tgl_mulai || proposal.tgl_selesai) && (
              <div className="text-xs text-slate-500 mt-0.5">
                {proposal.tgl_mulai || '-'} s.d. {proposal.tgl_selesai || '-'}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs text-slate-400 font-semibold mb-1">SKEMA &amp; PROGRAM STUDI</div>
            <div className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              {jenis === 'pengabdian' ? (
                <HeartHandshake size={16} style={{ color: 'var(--module-primary, #0d9488)' }} />
              ) : (
                <FlaskConical size={16} style={{ color: 'var(--module-primary, #0d9488)' }} />
              )}
              {proposal.skema?.nama_skema || proposal.skema?.nama || 'Non-Skema / Reguler'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Prodi: {proposal.program_studi?.nama || proposal.ketua_pegawai?.unit_kerja?.nama_unit || '-'}
              {proposal.rumpun_ilmu ? ` • ${proposal.rumpun_ilmu}` : ''}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400 font-semibold mb-1">DANA DIUSULKAN / DISETUJUI</div>
            <div className="font-extrabold text-sm flex items-center gap-1" style={{ color: 'var(--module-primary, #0d9488)' }}>
              <DollarSign size={16} />
              {formatRupiah(proposal.dana_diusulkan || proposal.anggaran_diajukan || 0)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Disetujui:{' '}
              {proposal.dana_disetujui || proposal.anggaran_disetujui
                ? formatRupiah(proposal.dana_disetujui || proposal.anggaran_disetujui || 0)
                : 'Belum ditetapkan'}
            </div>
          </div>
        </div>
      </div>

      {/* Abstrak */}
      <div className="card">
        <div className="card-header border-b px-6 py-4">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <FileText size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Ringkasan / Abstrak Usulan
          </h2>
        </div>
        <div className="card-body p-6">
          <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-line">{proposal.abstrak}</p>
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5">
            <div className="text-2xs font-bold uppercase text-slate-400">Kontribusi SDGs (1–17)</div>
            <SdgBadgeList goals={proposal.sdg_goals} emptyText="Belum terklasifikasi SDG" />
          </div>
        </div>
      </div>

      {/* Lokasi Pengabdian */}
      {jenis === 'pengabdian' && (proposal.tempat_pengabdian || proposal.alamat_pengabdian) && (
        <div className="card">
          <div className="card-header border-b px-6 py-4">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <MapPin size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Lokasi Pengabdian
            </h2>
          </div>
          <div className="card-body p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-400 font-semibold mb-1">TEMPAT PENGABDIAN</div>
              <div className="font-bold text-slate-800">{proposal.tempat_pengabdian || '-'}</div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold mb-1">ALAMAT LENGKAP</div>
              <div className="font-medium text-slate-700">{proposal.alamat_pengabdian || '-'}</div>
            </div>
            <div className="md:col-span-2">
              <div className="text-slate-400 font-semibold mb-1">WILAYAH ADMINISTRATIF</div>
              <div className="text-slate-700">
                {[proposal.kelurahan_desa, proposal.kecamatan, proposal.kabupaten_kota, proposal.provinsi]
                  .filter(Boolean)
                  .join(', ') || '-'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tim Pelaksana */}
      <div className="card">
        <div className="card-header border-b px-6 py-4">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Users size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Tim Ketua &amp; Anggota Pelaksana
          </h2>
        </div>
        <div className="card-body p-6 space-y-3">
          {proposal.anggota && proposal.anggota.length > 0 ? (
            proposal.anggota.map((ang) => (
              <div key={ang.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-slate-800 text-xs">
                    {ang.nama || ang.pegawai?.nama_lengkap || ang.nama_mahasiswa || ang.nama_eksternal || 'Anggota Tim'}
                  </div>
                  <div className="text-2xs text-slate-500 mt-0.5">
                    Kelompok: <span className="uppercase font-semibold">{ang.jenis_tim.replace('_', ' ')}</span>
                    {ang.instansi_eksternal ? ` • ${ang.instansi_eksternal}` : ''}
                    {ang.nim_mahasiswa ? ` • NIM: ${ang.nim_mahasiswa}` : ''}
                    {ang.tugas_kegiatan ? ` • ${ang.tugas_kegiatan}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {ang.file_ktm_url && (
                    <a
                      href={ang.file_ktm_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-2xs underline font-semibold"
                      style={{ color: 'var(--module-primary, #0d9488)' }}
                    >
                      KTM
                    </a>
                  )}
                  <Badge variant={ang.peran_dalam_tim?.toLowerCase().includes('ketua') ? 'blue' : 'gray'}>
                    {ang.peran_dalam_tim || ang.peran || 'Anggota'}
                  </Badge>
                </div>
              </div>
            ))
          ) : (
            <div className="text-xs text-slate-400 italic">Belum ada anggota tim terdaftar.</div>
          )}
        </div>
      </div>

      {/* Mitra Kegiatan */}
      {proposal.mitra && proposal.mitra.length > 0 && (
        <div className="card">
          <div className="card-header border-b px-6 py-4">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Building2 size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Mitra Kegiatan
            </h2>
          </div>
          <div className="card-body p-6 space-y-3">
            {proposal.mitra.map((m, idx) => (
              <div key={m.id || idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-800">{m.nama_mitra}</div>
                  <div className="flex gap-1.5">
                    {m.tipe_mitra && <Badge variant="blue">{m.tipe_mitra.nama}</Badge>}
                    {m.jenis_mitra && <Badge variant="gray">{m.jenis_mitra.nama}</Badge>}
                  </div>
                </div>
                <div className="text-slate-600">
                  Pimpinan: {m.nama_pimpinan || '-'} ({m.jabatan_pimpinan || '-'}) • Alamat: {m.alamat_mitra || '-'}
                </div>
                {m.bidang_masalah && <div className="text-slate-500">Bidang Masalah: {m.bidang_masalah}</div>}
                <div className="flex gap-4 pt-1">
                  {m.file_surat_permintaan_url && (
                    <a href={m.file_surat_permintaan_url} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={{ color: 'var(--module-primary, #0d9488)' }}>
                      Surat Permintaan Mitra
                    </a>
                  )}
                  {m.file_surat_pernyataan_url && (
                    <a href={m.file_surat_pernyataan_url} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={{ color: 'var(--module-primary, #0d9488)' }}>
                      Surat Pernyataan Mitra
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Target Luaran & Sumber Dana */}
      {((proposal.target_luaran && proposal.target_luaran.length > 0) || (proposal.sumber_dana && proposal.sumber_dana.length > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {proposal.target_luaran && proposal.target_luaran.length > 0 && (
            <div className="card">
              <div className="card-header border-b px-6 py-4">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Award size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Target Luaran
                </h2>
              </div>
              <div className="card-body p-6 space-y-2 text-xs">
                {proposal.target_luaran.map((l, idx) => (
                  <div key={l.id || idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-800">
                      {l.kategori_luaran?.nama} {l.jenis_luaran ? `— ${l.jenis_luaran.nama}` : ''}
                    </div>
                    <div className="text-slate-600 mt-0.5">{l.deskripsi}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {proposal.sumber_dana && proposal.sumber_dana.length > 0 && (
            <div className="card">
              <div className="card-header border-b px-6 py-4">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Wallet size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Rincian Sumber Dana
                </h2>
              </div>
              <div className="card-body p-6 space-y-2 text-xs">
                {proposal.sumber_dana.map((d, idx) => (
                  <div key={d.id || idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-800">{d.sumber_dana?.nama || 'Sumber Dana'}</div>
                      {d.keterangan && <div className="text-2xs text-slate-500">{d.keterangan}</div>}
                    </div>
                    <span className="font-bold" style={{ color: 'var(--module-primary, #0d9488)' }}>
                      {formatRupiah(Number(d.jumlah || 0))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Integrasi Mata Kuliah */}
      {proposal.mata_kuliah_integrasi && proposal.mata_kuliah_integrasi.length > 0 && (
        <div className="card">
          <div className="card-header border-b px-6 py-4">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen size={18} style={{ color: 'var(--module-primary, #0d9488)' }} /> Integrasi Mata Kuliah (SIAKAD)
            </h2>
          </div>
          <div className="card-body p-6 space-y-2 text-xs">
            {proposal.mata_kuliah_integrasi.map((mk, idx) => (
              <div key={mk.id || idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-800">
                  {mk.mata_kuliah?.nama || mk.nama_mata_kuliah || `MK #${mk.mata_kuliah_id}`}
                  {(mk.mata_kuliah?.kode_mk || mk.kode_mata_kuliah) && (
                    <span className="font-mono text-slate-500 ml-2">[{mk.mata_kuliah?.kode_mk || mk.kode_mata_kuliah}]</span>
                  )}
                </div>
                {mk.program_studi && <div className="text-2xs text-slate-500">Prodi: {mk.program_studi.nama}</div>}
                {mk.deskripsi && <div className="text-slate-600 mt-1">{mk.deskripsi}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={showSubmitConfirm}
        onClose={() => setShowSubmitConfirm(false)}
        onConfirm={executeSubmitProposal}
        title="Ajukan Proposal ke LPPM"
        message="Apakah Anda yakin ingin mengajukan proposal ini ke LPPM? Setelah diajukan, usulan akan masuk tahap review dan seleksi."
        confirmText="Ya, Ajukan"
        variant="primary"
        isLoading={submittingProposal}
      />
    </div>
  );
}
