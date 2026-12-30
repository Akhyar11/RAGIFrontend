'use client';

import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/axios';
import { formatDateTime, formatRupiah, getApiErrorMessage } from '@/lib/utils';
import { sikeuService } from '@/services/sikeu.service';
import type { StudentPaymentMatchOptions } from '@/types/sikeu-payment-match.types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

interface MahasiswaItem {
  id: number;
  is_calon_mahasiswa?: boolean;
  nim: string;
  nama_lengkap: string;
  angkatan?: number;
}

export default function KoreksiPencocokanPage() {
  const router = useRouter();
  const [studentSearch, setStudentSearch] = useState('');
  const [studentResults, setStudentResults] = useState<MahasiswaItem[]>([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<MahasiswaItem | null>(null);
  const [studentOptions, setStudentOptions] = useState<StudentPaymentMatchOptions | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [directTagihanId, setDirectTagihanId] = useState<string>('');
  const [directPembayaranIds, setDirectPembayaranIds] = useState<number[]>([]);
  const [directNote, setDirectNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSearchStudents = async () => {
    if (!studentSearch.trim()) return;
    setSelectedStudent(null);
    setStudentOptions(null);
    setSearchingStudents(true);
    try {
      const res = await apiClient.get('/v1/sikeu/mahasiswa/akses-pembayaran', {
        params: { search: studentSearch.trim(), per_page: 10, include_calon: 1 },
      });
      setStudentResults(res.data?.data ?? []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSearchingStudents(false);
    }
  };

  const handleSelectStudent = async (m: MahasiswaItem) => {
    setSelectedStudent(m);
    setLoadingOptions(true);
    setDirectTagihanId('');
    setDirectPembayaranIds([]);
    try {
      const res = await sikeuService.getAdminPaymentMatchStudentOptions(m.id, m.is_calon_mahasiswa);
      setStudentOptions(res.data ?? null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoadingOptions(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedStudent || !directTagihanId || directPembayaranIds.length === 0) return;
    setSubmitting(true);
    try {
      await sikeuService.directReconcilePaymentMatch({
        mahasiswa_id: selectedStudent.id,
        is_calon: Boolean(selectedStudent.is_calon_mahasiswa),
        tagihan_id: Number(directTagihanId),
        pembayaran_ids: directPembayaranIds,
        catatan_keputusan: directNote.trim() || undefined,
      });
      toast.success('Koreksi pencocokan pembayaran berhasil diterapkan.');
      router.push('/sikeu/pembayaran-mahasiswa/pencocokan');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Koreksi Pencocokan Pembayaran Langsung"
        description="Pilih mahasiswa untuk melihat transaksi yang pernah dibayarkan dan mencocokkannya langsung ke tagihan tujuan."
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/sikeu/pembayaran-mahasiswa/pencocokan')}
            className="font-bold text-xs"
          >
            Kembali
          </Button>
        }
      />

      <div className="card p-6 space-y-6">
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800">1. Filter & Pilih Mahasiswa</h2>
          <div className="flex items-end gap-2 max-w-xl">
            <div className="flex-1">
              <Input
                label="Cari Mahasiswa (NIM / Nama)"
                placeholder="Ketik NIM atau nama mahasiswa..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchStudents();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              icon={<Search size={16} />}
              loading={searchingStudents}
              onClick={handleSearchStudents}
              className="h-10"
            >
              Cari
            </Button>
          </div>

          {studentResults.length > 0 && !selectedStudent && (
            <div className="max-w-xl max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {studentResults.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="w-full px-4 py-2.5 text-left text-xs hover:bg-slate-50 flex justify-between items-center"
                  onClick={() => handleSelectStudent(m)}
                >
                  <span className="font-semibold text-slate-800">{m.nama_lengkap}</span>
                  <span className="text-slate-500">NIM: {m.nim}</span>
                </button>
              ))}
            </div>
          )}

          {selectedStudent && (
            <div className="max-w-xl rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs flex justify-between items-center">
              <div>
                <p className="font-semibold text-slate-800">{selectedStudent.nama_lengkap}</p>
                <p className="text-slate-500">NIM: {selectedStudent.nim}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedStudent(null);
                  setStudentOptions(null);
                  setDirectTagihanId('');
                  setDirectPembayaranIds([]);
                }}
              >
                Ganti Mahasiswa
              </Button>
            </div>
          )}
        </div>

        {loadingOptions && (
          <p className="text-xs text-slate-500">Memuat daftar transaksi & tagihan mahasiswa...</p>
        )}

        {studentOptions && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-800">2. Pilih Transaksi Pembayaran ({directPembayaranIds.length} dipilih)</h2>
              <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                {(studentOptions.pembayaran ?? []).length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">Tidak ada transaksi pembayaran tersedia.</p>
                ) : (
                  (studentOptions.pembayaran ?? []).map((p) => {
                    const checked = directPembayaranIds.includes(p.id);
                    const detailItems = p.tagihan_asal?.details ?? [];
                    return (
                      <label key={p.id} className="flex items-start gap-3 px-4 py-3 text-xs hover:bg-slate-50 cursor-pointer">
                        <Checkbox
                          checked={checked}
                          className="mt-0.5"
                          onChange={() =>
                            setDirectPembayaranIds((prev) =>
                              prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                            )
                          }
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-slate-800">
                              {p.kode_transaksi ?? `TRX-${p.id}`} — {formatRupiah(p.jumlah_bayar ?? 0)}
                            </p>
                            {p.has_detail_rincian ? (
                              <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-emerald-100 text-emerald-800">
                                Terinci
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-amber-100 text-amber-800">
                                Belum dirinci
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">
                            {p.channel_bayar ?? '-'} • {p.waktu_bayar ? formatDateTime(p.waktu_bayar) : '-'}
                          </p>
                          {detailItems.length > 0 ? (
                            <ul className="space-y-0.5 text-2xs text-slate-700 bg-slate-50 rounded px-2 py-1 border border-slate-100">
                              {detailItems.map((d) => (
                                <li key={d.id}>
                                  • <span className="font-semibold">{d.keterangan || d.nama_biaya}</span> ({formatRupiah(d.terbayar)})
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-2xs text-amber-800">
                              Sebelumnya: {p.rincian_pembayaran || p.catatan_bersih || 'Belum ada keterangan komponen'}
                            </p>
                          )}
                          {p.catatan_bersih && detailItems.length > 0 && (
                            <p className="text-2xs text-slate-500 italic">Catatan: {p.catatan_bersih}</p>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800">3. Pilih Tagihan Tujuan & Catatan</h2>
              <Select
                label="Tagihan Tujuan *"
                value={directTagihanId}
                onChange={(val: any) =>
                  setDirectTagihanId(typeof val === 'string' ? val : (val?.target?.value ?? ''))
                }
                options={[
                  { value: '', label: '-- Pilih Tagihan --' },
                  ...(studentOptions.tagihan_tujuan ?? []).map((t) => {
                    const totalSisa = (t.details ?? []).reduce((sum, d) => sum + (d.sisa ?? 0), 0);
                    const komponen = (t.details ?? []).map((d) => `${d.nama_biaya}: ${formatRupiah(d.sisa ?? 0)}`).join(', ');
                    return {
                      value: String(t.id),
                      label: `${t.nomor_tagihan} — Sisa ${formatRupiah(totalSisa)}${komponen ? ` (${komponen})` : ''}`,
                    };
                  }),
                ]}
              />

              <Textarea
                label="Catatan Koreksi (Opsional)"
                rows={4}
                placeholder="Keterangan koreksi langsung oleh admin..."
                value={directNote}
                onChange={(e) => setDirectNote(e.target.value)}
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push('/sikeu/pembayaran-mahasiswa/pencocokan')}
                  disabled={submitting}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  icon={<CheckCircle2 size={16} />}
                  loading={submitting}
                  disabled={!selectedStudent || !directTagihanId || directPembayaranIds.length === 0}
                  onClick={handleSubmit}
                >
                  Simpan Koreksi Langsung
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
