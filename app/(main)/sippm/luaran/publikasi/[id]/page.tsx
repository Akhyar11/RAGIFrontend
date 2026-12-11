'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  ShieldAlert,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { LuaranDocumentCardList } from '@/components/sippm/LuaranDocumentSection';
import { SdgBadgeList } from '@/components/sippm/SdgGoalPicker';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import {
  INDEXING_PUBLIKASI_LABEL_MAP,
  JENIS_PUBLIKASI_LABEL_MAP,
} from '@/lib/sippm-luaran-constants';
import type { PublikasiIlmiah } from '@/types/sippm.types';

export default function PublikasiDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();
  const canRead = hasPermission('sippm.luaran.read');
  const canCreate = hasPermission('sippm.luaran.create');
  const canVerify = hasPermission('sippm.luaran.verify');
  const isLppmAdmin = isAdmin || isSuperAdmin || hasRole('admin_lppm') || canVerify;

  const [item, setItem] = useState<PublikasiIlmiah | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyDecision, setVerifyDecision] = useState<'verified' | 'rejected' | null>(null);
  const [verifyNote, setVerifyNote] = useState('');

  const [reloadNonce, setReloadNonce] = useState(0);

  const triggerReload = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!canRead || !id || Number.isNaN(id)) return;
    let active = true;

    const load = async () => {
      try {
        const res = await sippmService.getPublikasiDetail(id);
        if (!active) return;
        if (res.status === 'success' && res.data) {
          setItem(res.data);
          setErrorMsg(null);
        } else {
          setErrorMsg(res.message || 'Data publikasi ilmiah tidak ditemukan.');
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal memuat rincian publikasi ilmiah.';
        setErrorMsg(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [canRead, id, reloadNonce]);

  const ownPegawaiId = user?.pegawai?.id ? Number(user.pegawai.id) : null;
  const canModify =
    Boolean(item) &&
    (isLppmAdmin || (canCreate && ownPegawaiId !== null && Number(item?.pegawai_id) === ownPegawaiId));

  const statusVerifikasi = item?.status_verifikasi || (item?.is_verified_lppm ? 'verified' : 'pending');
  const isPendingSisterVerification =
    Boolean(item) && item?.sumber_sinkronisasi === 'sister' && statusVerifikasi === 'pending';

  const handleDelete = async () => {
    if (!item) return;
    setDeleting(true);
    try {
      await sippmService.deletePublikasi(item.id);
      toast.success('Publikasi ilmiah berhasil dihapus.');
      router.push('/sippm/luaran/publikasi');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menghapus publikasi ilmiah.';
      toast.error(msg);
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const openVerifyModal = (decision: 'verified' | 'rejected') => {
    setVerifyDecision(decision);
    setVerifyNote('');
  };

  const handleConfirmVerify = async () => {
    if (!item || !verifyDecision) return;
    setVerifying(true);
    try {
      const res = await sippmService.verifyPublikasi(
        item.id,
        verifyDecision,
        verifyNote.trim() || undefined
      );
      toast.success(
        res.message ||
          (verifyDecision === 'verified'
            ? 'Publikasi ilmiah berhasil disetujui dan diverifikasi.'
            : 'Publikasi ilmiah telah ditolak.')
      );
      setVerifyDecision(null);
      setVerifyNote('');
      triggerReload();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memproses verifikasi publikasi ilmiah.';
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  if (!canRead) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Detail Publikasi Ilmiah"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sippm/luaran/publikasi')}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center space-y-2">
          <ShieldAlert size={48} className="mx-auto text-rose-500 opacity-60" />
          <div className="text-sm font-bold text-slate-800">Akses Dibatasi</div>
          <p className="text-xs text-slate-500">Anda tidak memiliki hak akses untuk melihat publikasi ilmiah.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={isPendingSisterVerification ? 'Verifikasi Luaran Publikasi Ilmiah' : 'Rincian Publikasi Ilmiah'}
        description={
          isPendingSisterVerification
            ? 'Silakan tinjau kelengkapan data hasil tarik SISTER di bawah ini, lalu pilih Setujui atau Tolak.'
            : 'Informasi lengkap artikel ilmiah, indeksasi, pemetaan SDGs, proposal tertaut, dan dokumen pelengkap.'
        }
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Publikasi Ilmiah', href: '/sippm/luaran/publikasi' },
          { label: item ? `#${item.id}` : 'Detail' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sippm/luaran/publikasi')}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Kembali
            </Button>

            {item && statusVerifikasi === 'pending' && canVerify && (
              <>
                <Button
                  variant="outline"
                  icon={<X size={16} />}
                  onClick={() => openVerifyModal('rejected')}
                  className="border-rose-300 text-rose-600 hover:bg-rose-50"
                >
                  Tolak
                </Button>
                <Button
                  variant="primary"
                  icon={<Check size={16} />}
                  onClick={() => openVerifyModal('verified')}
                >
                  Setujui
                </Button>
              </>
            )}

            {canModify && item && !isPendingSisterVerification && (
              <>
                <Button
                  variant="primary"
                  icon={<Pencil size={16} />}
                  onClick={() => router.push(`/sippm/luaran/publikasi/${item.id}/edit`)}
                >
                  Ubah &amp; Lengkapi Dokumen
                </Button>
                <Button
                  variant="outline"
                  icon={<Trash2 size={16} />}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="border-rose-300 text-rose-600 hover:bg-rose-50"
                >
                  Hapus
                </Button>
              </>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="card p-8 text-center text-xs text-slate-500">
          Memuat rincian publikasi ilmiah...
        </div>
      ) : errorMsg || !item ? (
        <div className="card p-6 text-center space-y-2">
          <div className="text-sm font-bold text-rose-600">{errorMsg || 'Data tidak ditemukan'}</div>
        </div>
      ) : (
        <>
          {isPendingSisterVerification && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
              <Clock size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs text-amber-900">
                <div className="font-bold">Menunggu Verifikasi LPPM</div>
                <p className="text-amber-800">
                  Data publikasi ini baru ditarik dari SISTER. Mohon lakukan verifikasi (Setujui atau Tolak) terlebih dahulu sebelum data dapat diubah atau dihapus.
                </p>
              </div>
            </div>
          )}

          {statusVerifikasi === 'rejected' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
              <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-rose-900">
                <div className="font-bold">Status Verifikasi: Ditolak</div>
                <p className="text-rose-800">
                  {item.catatan_verifikasi
                    ? `Catatan LPPM: ${item.catatan_verifikasi}`
                    : 'Publikasi ini ditolak pada tahap verifikasi. Anda dapat memperbarui metadata atau melengkapi dokumen melalui tombol Ubah, maupun menghapusnya jika tidak sesuai.'}
                </p>
              </div>
            </div>
          )}

          <div className="card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="purple" className="text-2xs font-mono uppercase">
                    {INDEXING_PUBLIKASI_LABEL_MAP[item.indexing || 'lainnya'] || item.indexing || 'Lainnya'}
                  </Badge>
                  <Badge variant="info" className="text-2xs">
                    {JENIS_PUBLIKASI_LABEL_MAP[item.jenis_publikasi || ''] || item.jenis_publikasi || '-'}
                  </Badge>
                  {item.sumber_sinkronisasi && (
                    <Badge variant="secondary" className="text-2xs font-mono uppercase">
                      Sumber: {item.sumber_sinkronisasi}
                    </Badge>
                  )}
                </div>
                <h2 className="text-base font-bold text-slate-900 leading-snug">
                  {item.judul_artikel}
                </h2>
              </div>

              <div className="shrink-0">
                {statusVerifikasi === 'verified' ? (
                  <Badge variant="green" className="text-2xs font-bold inline-flex items-center gap-1">
                    <CheckCircle2 size={12} /> Disetujui / Terverifikasi LPPM
                  </Badge>
                ) : statusVerifikasi === 'rejected' ? (
                  <Badge variant="rose" className="text-2xs font-bold inline-flex items-center gap-1">
                    <XCircle size={12} /> Ditolak
                  </Badge>
                ) : (
                  <Badge variant="amber" className="text-2xs font-bold">
                    Menunggu Verifikasi
                  </Badge>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">Nama Jurnal / Prosiding</div>
                <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <BookOpen size={14} className="text-slate-400 shrink-0" />
                  <span>{item.nama_jurnal_prosiding || item.nama_jurnal || '-'}</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">Dosen / Pegawai Pemilik</div>
                <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <User size={14} className="text-slate-400 shrink-0" />
                  <span>
                    {item.pegawai?.nama_lengkap || '-'}
                    {item.pegawai?.nidn ? ` (NIDN ${item.pegawai.nidn})` : ''}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">Volume / Issue / Tahun</div>
                <div className="text-xs font-semibold text-slate-800">
                  {item.volume_issue_tahun || item.tahun || '-'}
                  {item.tgl_terbit ? ` · Terbit ${String(item.tgl_terbit).slice(0, 10)}` : ''}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">Penerbit (Publisher)</div>
                <div className="text-xs text-slate-700">{item.publisher || '-'}</div>
              </div>

              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">DOI / Tautan Artikel</div>
                <div className="text-xs">
                  {item.url_artikel || item.doi ? (
                    <a
                      href={item.url_artikel || `https://doi.org/${item.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono hover:underline break-all"
                      style={{ color: 'var(--module-primary)' }}
                    >
                      <ExternalLink size={12} /> {item.doi || item.url_artikel}
                    </a>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-2xs font-bold uppercase text-slate-400">Sitasi &amp; ID Eksternal</div>
                <div className="text-xs text-slate-700">
                  Sitasi: <strong>{item.citation_count ?? 0}</strong>
                  {item.scopus_eid ? ` · Scopus: ${item.scopus_eid}` : ''}
                  {item.sinta_article_id ? ` · SINTA: ${item.sinta_article_id}` : ''}
                </div>
              </div>

              <div className="md:col-span-2 lg:col-span-3 space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-2xs font-bold uppercase text-slate-400">Pemetaan SDGs (1–17)</div>
                <SdgBadgeList goals={item.sdg_goals} emptyText="Belum terklasifikasi SDG" />
              </div>

              {item.keterangan && (
                <div className="md:col-span-2 lg:col-span-3 space-y-1 pt-2 border-t border-slate-100">
                  <div className="text-2xs font-bold uppercase text-slate-400">Keterangan Tambahan</div>
                  <div className="text-xs text-slate-700 whitespace-pre-line">{item.keterangan}</div>
                </div>
              )}
            </div>
          </div>

          <LuaranDocumentCardList
            proposal={item.proposal}
            documents={[
              {
                key: 'file_artikel',
                label: 'Naskah / Bukti Publikasi Artikel',
                description: 'File PDF/DOC artikel terbit atau Letter of Acceptance (LoA)',
                url: item.file_artikel_url,
              },
              {
                key: 'file_proposal',
                label: 'Dokumen Proposal Terkait',
                description: 'Lampiran proposal penelitian/pengabdian yang melatarbelakangi artikel',
                url: item.file_proposal_url,
              },
              {
                key: 'file_laporan',
                label: 'Dokumen Laporan Kegiatan',
                description: 'Laporan kemajuan / laporan akhir penelitian atau pengabdian',
                url: item.file_laporan_url,
              },
              {
                key: 'file_pendukung',
                label: 'Dokumen Pendukung Lainnya',
                description: 'Surat tugas, bukti korespondensi, hasil turnitin, atau lampiran lain',
                url: item.file_pendukung_url,
              },
            ]}
          />
        </>
      )}

      <Modal
        open={verifyDecision !== null}
        onClose={() => !verifying && setVerifyDecision(null)}
        title={verifyDecision === 'verified' ? 'Setujui Publikasi Ilmiah' : 'Tolak Verifikasi Publikasi Ilmiah'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVerifyDecision(null)} disabled={verifying}>
              Batal
            </Button>
            <Button
              variant={verifyDecision === 'rejected' ? 'danger' : 'primary'}
              onClick={handleConfirmVerify}
              isLoading={verifying}
              icon={verifyDecision === 'verified' ? <Check size={16} /> : <X size={16} />}
            >
              {verifyDecision === 'verified' ? 'Ya, Setujui Publikasi' : 'Ya, Tolak Publikasi'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            {verifyDecision === 'verified'
              ? 'Apakah Anda yakin data publikasi ilmiah ini sudah sesuai dan layak untuk disetujui sebagai luaran terverifikasi LPPM?'
              : 'Apakah Anda yakin ingin menolak verifikasi publikasi ilmiah ini? Mohon tuliskan alasan atau arahan perbaikan dengan bahasa yang baik agar dosen pemilik data dapat memperbaikinya.'}
          </p>
          <Textarea
            label={verifyDecision === 'rejected' ? 'Catatan Penolakan / Arahan Perbaikan (Opsional)' : 'Catatan Verifikasi (Opsional)'}
            placeholder={
              verifyDecision === 'rejected'
                ? 'Contoh: Mohon lengkapi tautan DOI dan unggah naskah artikel atau LoA terlebih dahulu.'
                : 'Contoh: Data dan bukti publikasi telah sesuai.'
            }
            value={verifyNote}
            onChange={(e) => setVerifyNote(e.target.value)}
            rows={3}
          />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Hapus Publikasi Ilmiah"
        message={
          item
            ? `Apakah Anda yakin ingin menghapus publikasi "${item.judul_artikel}"?`
            : 'Apakah Anda yakin ingin menghapus publikasi ini?'
        }
        confirmText="Ya, Hapus"
      />
    </div>
  );
}
