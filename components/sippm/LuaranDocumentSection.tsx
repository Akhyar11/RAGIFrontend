'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, FileText, FolderKanban, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { ProposalKegiatan } from '@/types/sippm.types';

export interface LuaranDocumentItem {
  key: string;
  label: string;
  description: string;
  url?: string | null;
}

interface LuaranDocumentCardListProps {
  documents: LuaranDocumentItem[];
  proposal?: ProposalKegiatan | null;
}

/**
 * Menampilkan kartu daftar dokumen lampiran luaran serta proposal/laporan kontrak tertaut (untuk halaman Detail).
 */
export function LuaranDocumentCardList({ documents, proposal }: LuaranDocumentCardListProps) {
  const kontrakLaporan = proposal?.kontrak?.laporan ?? [];

  return (
    <div className="space-y-4">
      <div className="card p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileText size={16} style={{ color: 'var(--module-primary)' }} />
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Dokumen &amp; Lampiran Luaran
            </h3>
            <p className="text-2xs text-slate-500">
              Berkas naskah/sertifikat, proposal, laporan, serta lampiran pendukung lainnya.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {documents.map((doc) => (
            <div
              key={doc.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800">{doc.label}</div>
                <div className="text-2xs text-slate-500 line-clamp-1">{doc.description}</div>
              </div>
              {doc.url ? (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-2xs font-bold border transition-colors shrink-0 no-underline"
                  style={{
                    borderColor: 'var(--module-primary)',
                    color: 'var(--module-primary)',
                    backgroundColor: 'var(--module-primary-subtle)',
                  }}
                >
                  <ExternalLink size={12} /> Buka Berkas
                </a>
              ) : (
                <Badge variant="secondary" className="text-2xs shrink-0">
                  Belum Ada
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FolderKanban size={16} style={{ color: 'var(--module-primary)' }} />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Proposal &amp; Laporan Hibah Tertaut
              </h3>
              <p className="text-2xs text-slate-500">
                Keterkaitan dengan proposal penelitian/pengabdian dan dokumen laporan kontrak di SIPPM.
              </p>
            </div>
          </div>
          {proposal && (
            <Link
              href={`/sippm/proposal/${proposal.id}`}
              className="text-2xs font-bold hover:underline inline-flex items-center gap-1"
              style={{ color: 'var(--module-primary)' }}
            >
              <ExternalLink size={12} /> Lihat Proposal
            </Link>
          )}
        </div>

        {proposal ? (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info" className="text-2xs font-mono">
                  {proposal.kode_proposal || `PROPOSAL #${proposal.id}`}
                </Badge>
                <Badge variant="purple" className="text-2xs uppercase">
                  {proposal.jenis_kegiatan}
                </Badge>
                {proposal.periode?.tahun_anggaran && (
                  <Badge variant="secondary" className="text-2xs font-mono">
                    {proposal.periode.tahun_anggaran}
                  </Badge>
                )}
              </div>
              <div className="text-xs font-bold text-slate-900">{proposal.judul}</div>
              <div className="text-2xs text-slate-500">
                Skema: {proposal.skema?.nama || '-'} · Ketua: {proposal.ketua_pegawai?.nama_lengkap || proposal.ketua?.nama_lengkap || '-'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800">Dokumen Proposal Hibah</div>
                  <div className="text-2xs text-slate-500">Berkas usulan proposal tertaut</div>
                </div>
                {proposal.file_proposal_url ? (
                  <a
                    href={proposal.file_proposal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-2xs font-bold border shrink-0 no-underline"
                    style={{
                      borderColor: 'var(--module-primary)',
                      color: 'var(--module-primary)',
                    }}
                  >
                    <ExternalLink size={12} /> Buka
                  </a>
                ) : (
                  <Badge variant="secondary" className="text-2xs shrink-0">Tidak Ada</Badge>
                )}
              </div>

              {kontrakLaporan.map((lap) => (
                <div
                  key={lap.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 capitalize">
                      Laporan {lap.jenis_laporan} ({lap.persentase_capaian}%)
                    </div>
                    <div className="text-2xs text-slate-500">
                      Status: {lap.status_verifikasi || 'diajukan'}
                    </div>
                  </div>
                  {lap.file_laporan_url ? (
                    <a
                      href={lap.file_laporan_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-2xs font-bold border shrink-0 no-underline"
                      style={{
                        borderColor: 'var(--module-primary)',
                        color: 'var(--module-primary)',
                      }}
                    >
                      <ExternalLink size={12} /> Buka
                    </a>
                  ) : (
                    <Badge variant="secondary" className="text-2xs shrink-0">Tidak Ada</Badge>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 py-2">
            Belum ditautkan ke proposal penelitian/pengabdian di SIPPM. Anda dapat menautkan proposal atau mengunggah file langsung melalui halaman Edit.
          </div>
        )}
      </div>
    </div>
  );
}

interface LuaranFilePickerProps {
  label: string;
  hint: string;
  existingUrl?: string | null;
  selectedFile: File | null;
  markedForRemoval: boolean;
  onSelectFile: (file: File | null) => void;
  onToggleRemove: (remove: boolean) => void;
}

/**
 * Input unggah berkas dokumen luaran yang menampilkan status berkas tersimpan, opsi ganti, & opsi hapus.
 */
export function LuaranFilePicker({
  label,
  hint,
  existingUrl,
  selectedFile,
  markedForRemoval,
  onSelectFile,
  onToggleRemove,
}: LuaranFilePickerProps) {
  return (
    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-800">{label}</div>
          <div className="text-2xs text-slate-500">{hint}</div>
        </div>
        {existingUrl && !markedForRemoval && (
          <a
            href={existingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-2xs font-bold hover:underline shrink-0"
            style={{ color: 'var(--module-primary)' }}
          >
            <ExternalLink size={12} /> Lihat Lama
          </a>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer transition-colors">
          <Upload size={14} />
          <span>{selectedFile ? 'Ganti Berkas' : 'Pilih Berkas (PDF/DOC/Gambar)'}</span>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              onSelectFile(file);
              if (file) onToggleRemove(false);
            }}
          />
        </label>

        {selectedFile && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectFile(null)}
          >
            Batalkan Pilihan
          </Button>
        )}

        {existingUrl && !selectedFile && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Trash2 size={12} />}
            onClick={() => onToggleRemove(!markedForRemoval)}
            className={markedForRemoval ? 'border-rose-300 text-rose-700 bg-rose-50' : ''}
          >
            {markedForRemoval ? 'Batal Hapus Berkas' : 'Hapus Berkas Lama'}
          </Button>
        )}
      </div>

      {selectedFile && (
        <div className="text-2xs text-emerald-700 font-medium truncate">
          Berkas baru siap diunggah: {selectedFile.name} ({Math.ceil(selectedFile.size / 1024)} KB)
        </div>
      )}
      {markedForRemoval && !selectedFile && (
        <div className="text-2xs text-rose-600 font-medium">
          Berkas lama akan dihapus saat perubahan disimpan.
        </div>
      )}
    </div>
  );
}
