'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { simpegService } from '@/services/simpeg.service';
import { siakadService } from '@/services/siakad.service';
import { downloadBlobFile } from '@/lib/download';
import { getApiErrorMessage } from '@/lib/utils';
import type {
  BebanMengajarDosen,
  HonorariumPengajaranRow,
  PengajaranPengecualianCetak,
} from '@/types/simpeg.types';
import type { PaginationMeta } from '@/types/api.types';
import { Download, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';

interface HonorariumPengajaranTabsProps {
  activeTab: 'beban' | 'pengecualian' | 'honorarium';
  canManage: boolean;
}

function formatRupiah(n: number): string {
  return `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
}

export default function HonorariumPengajaranTabs({
  activeTab,
  canManage,
}: HonorariumPengajaranTabsProps) {
  // Referensi real DB dari SIAKAD
  const [dosens, setDosens] = useState<any[]>([]);
  const [tahunAkademiks, setTahunAkademiks] = useState<any[]>([]);
  const [prodis, setProdis] = useState<any[]>([]);
  const [kelasList, setKelasList] = useState<any[]>([]);
  const [mkList, setMkList] = useState<any[]>([]);

  // Tab Beban Mengajar
  const [bebanRows, setBebanRows] = useState<BebanMengajarDosen[]>([]);
  const [bebanMeta, setBebanMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [loadingBeban, setLoadingBeban] = useState(false);
  const [bebanModalOpen, setBebanModalOpen] = useState(false);
  const [editingBeban, setEditingBeban] = useState<BebanMengajarDosen | null>(null);
  const [savingBeban, setSavingBeban] = useState(false);
  const [deleteBebanTarget, setDeleteBebanTarget] = useState<BebanMengajarDosen | null>(null);

  const [bDosenId, setBDosenId] = useState('');
  const [bWajib, setBWajib] = useState('12');
  const [bPagi, setBPagi] = useState('50000');
  const [bPetang, setBPetang] = useState('65000');
  const [bPagiGab, setBPagiGab] = useState('75000');
  const [bPetangGab, setBPetangGab] = useState('90000');
  const [bPrak, setBPrak] = useState('55000');
  const [bTransport, setBTransport] = useState('25000');
  const [bTambahan, setBTambahan] = useState('0');
  const [bCatatan, setBCatatan] = useState('');

  // Tab Pengecualian
  const [excRows, setExcRows] = useState<PengajaranPengecualianCetak[]>([]);
  const [excMeta, setExcMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [loadingExc, setLoadingExc] = useState(false);
  const [excModalOpen, setExcModalOpen] = useState(false);
  const [savingExc, setSavingExc] = useState(false);
  const [deleteExcTarget, setDeleteExcTarget] = useState<PengajaranPengecualianCetak | null>(null);
  const [eTaId, setETaId] = useState('');
  const [eProdiId, setEProdiId] = useState('');
  const [eKelasId, setEKelasId] = useState('');
  const [eMkId, setEMkId] = useState('');
  const [eKet, setEKet] = useState('');

  // Tab Honorarium
  const today = new Date();
  const firstOfMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const lastOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10);
  const [tanggalAwal, setTanggalAwal] = useState(firstOfMonth);
  const [tanggalAkhir, setTanggalAkhir] = useState(lastOfMonth);
  const [honorSearch, setHonorSearch] = useState('');
  const [honorRows, setHonorRows] = useState<HonorariumPengajaranRow[]>([]);
  const [loadingHonor, setLoadingHonor] = useState(false);
  const [exportingHonor, setExportingHonor] = useState(false);

  useEffect(() => {
    Promise.all([
      siakadService.getDosens({ per_page: 200 }),
      siakadService.getTahunAkademiks(),
      siakadService.getProdi(),
      siakadService.getKelas({ per_page: 200 }),
      siakadService.getMataKuliahs({ per_page: 200 }),
    ])
      .then(([d, ta, p, k, m]) => {
        if (d.data) setDosens(d.data);
        if (ta.data) {
          setTahunAkademiks(ta.data);
          const active = ta.data.find((x: any) => x.is_active) || ta.data[0];
          if (active) setETaId(String(active.id));
        }
        if (p.data) setProdis(p.data);
        if (k.data) setKelasList(Array.isArray(k.data) ? k.data : (k.data as any)?.data || []);
        if (m.data) setMkList(m.data);
      })
      .catch(() => {});
  }, []);

  const loadBeban = useCallback(async (page = 1) => {
    setLoadingBeban(true);
    try {
      const res = await simpegService.getBebanMengajarDosen({ page, per_page: 15 });
      setBebanRows(res.data || []);
      if (res.meta) setBebanMeta(res.meta);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat konfigurasi beban mengajar.'));
    } finally {
      setLoadingBeban(false);
    }
  }, []);

  const loadExc = useCallback(async (page = 1) => {
    setLoadingExc(true);
    try {
      const res = await simpegService.getPengecualianCetak({ page, per_page: 15 });
      setExcRows(res.data || []);
      if (res.meta) setExcMeta(res.meta);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar kelas dikecualikan.'));
    } finally {
      setLoadingExc(false);
    }
  }, []);

  const loadHonor = useCallback(async () => {
    setLoadingHonor(true);
    try {
      const res = await simpegService.getHonorariumRekap({
        tanggal_awal: tanggalAwal,
        tanggal_akhir: tanggalAkhir,
        search: honorSearch || undefined,
      });
      setHonorRows(res.data || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghitung rekap honorarium.'));
    } finally {
      setLoadingHonor(false);
    }
  }, [tanggalAwal, tanggalAkhir, honorSearch]);

  useEffect(() => {
    if (activeTab === 'beban') loadBeban(1);
    if (activeTab === 'pengecualian') loadExc(1);
    if (activeTab === 'honorarium') loadHonor();
  }, [activeTab, loadBeban, loadExc, loadHonor]);

  const openBebanModal = (row?: BebanMengajarDosen) => {
    setEditingBeban(row ?? null);
    setBDosenId(row ? String(row.dosen_id) : '');
    setBWajib(row ? String(row.beban_sks_wajib) : '12');
    setBPagi(row ? String(row.tarif_sks_pagi) : '0');
    setBPetang(row ? String(row.tarif_sks_petang) : '0');
    setBPagiGab(row ? String(row.tarif_sks_pagi_gabungan) : '0');
    setBPetangGab(row ? String(row.tarif_sks_petang_gabungan) : '0');
    setBPrak(row ? String(row.tarif_sks_praktikum) : '0');
    setBTransport(row ? String(row.tarif_transport_harian) : '0');
    setBTambahan(row ? String(row.tunjangan_tambahan) : '0');
    setBCatatan(row?.catatan || '');
    setBebanModalOpen(true);
  };

  const handleSaveBeban = async () => {
    if (!bDosenId) {
      toast.error('Pilih dosen terlebih dahulu.');
      return;
    }
    setSavingBeban(true);
    try {
      await simpegService.saveBebanMengajarDosen(
        {
          dosen_id: Number(bDosenId),
          beban_sks_wajib: Number(bWajib || 0),
          tarif_sks_pagi: Number(bPagi || 0),
          tarif_sks_petang: Number(bPetang || 0),
          tarif_sks_pagi_gabungan: Number(bPagiGab || 0),
          tarif_sks_petang_gabungan: Number(bPetangGab || 0),
          tarif_sks_praktikum: Number(bPrak || 0),
          tarif_transport_harian: Number(bTransport || 0),
          tunjangan_tambahan: Number(bTambahan || 0),
          catatan: bCatatan || undefined,
        },
        editingBeban?.id
      );
      toast.success('Konfigurasi beban mengajar tersimpan.');
      setBebanModalOpen(false);
      loadBeban(bebanMeta.current_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan konfigurasi beban mengajar.'));
    } finally {
      setSavingBeban(false);
    }
  };

  const handleSaveExc = async () => {
    if (!eTaId || !eKet.trim()) {
      toast.error('Periode akademik dan keterangan wajib diisi.');
      return;
    }
    setSavingExc(true);
    try {
      await simpegService.storePengecualianCetak({
        tahun_akademik_id: Number(eTaId),
        program_studi_id: eProdiId ? Number(eProdiId) : null,
        kelas_id: eKelasId ? Number(eKelasId) : null,
        mata_kuliah_id: eMkId ? Number(eMkId) : null,
        keterangan: eKet.trim(),
      });
      toast.success('Aturan pengecualian berhasil ditambahkan.');
      setExcModalOpen(false);
      setEKet('');
      setEProdiId('');
      setEKelasId('');
      setEMkId('');
      loadExc(1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan pengecualian kelas.'));
    } finally {
      setSavingExc(false);
    }
  };

  const handleExportHonor = async () => {
    setExportingHonor(true);
    try {
      const file = await simpegService.exportHonorariumXlsx({
        tanggal_awal: tanggalAwal,
        tanggal_akhir: tanggalAkhir,
        search: honorSearch || undefined,
      });
      downloadBlobFile(file.blob, file.filename);
      toast.success('File XLSX honorarium mengajar berhasil diunduh.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengekspor XLSX honorarium.'));
    } finally {
      setExportingHonor(false);
    }
  };

  const bebanCols: ColumnDef<BebanMengajarDosen>[] = [
    {
      key: 'dosen',
      label: 'DOSEN',
      render: (r) => (
        <div>
          <span className="font-bold text-xs text-slate-800 block">{r.dosen?.nama_lengkap || `Dosen #${r.dosen_id}`}</span>
          <span className="text-2xs text-slate-500">{r.dosen?.nidn || '-'} • {r.dosen?.program_studi?.nama || '-'}</span>
        </div>
      ),
    },
    { key: 'wajib', label: 'BEBAN WAJIB', align: 'center', render: (r) => <Badge variant="gray">{r.beban_sks_wajib} SKS</Badge> },
    {
      key: 'tarif',
      label: 'TARIF SKS (PAGI / PETANG / PRAK)',
      render: (r) => (
        <span className="text-xs text-slate-700">
          {formatRupiah(r.tarif_sks_pagi)} / {formatRupiah(r.tarif_sks_petang)} / {formatRupiah(r.tarif_sks_praktikum)}
        </span>
      ),
    },
    { key: 'transport', label: 'TRANSPORT HARIAN', render: (r) => <span className="text-xs">{formatRupiah(r.tarif_transport_harian)}</span> },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (r) =>
        canManage ? (
          <DropdownMenu
            items={[
              { label: 'Edit', icon: <Pencil size={14} />, onClick: () => openBebanModal(r) },
              { label: 'Hapus', icon: <Trash2 size={14} />, variant: 'danger', onClick: () => setDeleteBebanTarget(r) },
            ]}
          />
        ) : null,
    },
  ];

  const excCols: ColumnDef<PengajaranPengecualianCetak>[] = [
    { key: 'ta', label: 'PERIODE', render: (r) => <span className="text-xs">{r.tahun_akademik?.nama || '-'}</span> },
    {
      key: 'target',
      label: 'TARGET DIKECUALIKAN',
      render: (r) => (
        <div className="text-xs space-y-0.5">
          {r.kelas && <div>Kelas: <strong>{r.kelas.kode_kelas}</strong> ({r.kelas.mata_kuliah?.nama || r.kelas.nama_kelas})</div>}
          {r.mata_kuliah && <div>MK: <strong>{r.mata_kuliah.kode_mk}</strong> — {r.mata_kuliah.nama}</div>}
          {r.program_studi && <div>Prodi: <strong>{r.program_studi.nama}</strong></div>}
        </div>
      ),
    },
    { key: 'ket', label: 'KETERANGAN', render: (r) => <span className="text-xs text-slate-700">{r.keterangan}</span> },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (r) =>
        canManage ? (
          <Button size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={() => setDeleteExcTarget(r)}>
            Hapus
          </Button>
        ) : null,
    },
  ];

  const honorCols: ColumnDef<HonorariumPengajaranRow>[] = [
    {
      key: 'dosen',
      label: 'DOSEN',
      render: (r) => (
        <div>
          <span className="font-bold text-xs text-slate-800 block">{r.nama_lengkap}</span>
          <span className="text-2xs text-slate-500">{r.nidn || '-'} • {r.program_studi || '-'}</span>
        </div>
      ),
    },
    {
      key: 'sks',
      label: 'SKS (DIAMPU / WAJIB / DIBAYAR)',
      align: 'center',
      render: (r) => (
        <span className="text-xs tabular-nums">
          {r.total_sks_diampu} / {r.beban_sks_wajib} / <strong>{r.sks_dibayar}</strong>
        </span>
      ),
    },
    {
      key: 'sesi',
      label: 'SESI (P/M/GAB)',
      align: 'center',
      render: (r) => (
        <span className="text-xs tabular-nums">
          {r.total_pertemuan} sesi ({r.pertemuan_pagi}/{r.pertemuan_petang}/{r.pertemuan_gabungan})
        </span>
      ),
    },
    { key: 'honor', label: 'HONOR SKS', render: (r) => <span className="text-xs font-medium">{formatRupiah(r.total_honor_sks)}</span> },
    { key: 'transport', label: 'TRANSPORT', render: (r) => <span className="text-xs">{formatRupiah(r.total_transport)} ({r.jumlah_hari_mengajar} hr)</span> },
    { key: 'total', label: 'TOTAL DITERIMA', render: (r) => <span className="text-xs font-bold text-emerald-700">{formatRupiah(r.total_honor_bersih)}</span> },
  ];

  return (
    <div className="space-y-4">
      {activeTab === 'beban' && (
        <>
          <div className="flex justify-end">
            {canManage && (
              <Button icon={<Plus size={16} />} onClick={() => openBebanModal()}>
                Tambah Konfigurasi Dosen
              </Button>
            )}
          </div>
          <DataTable
            columns={bebanCols}
            data={bebanRows}
            isLoading={loadingBeban}
            meta={bebanMeta}
            onPageChange={(p) => loadBeban(p)}
            emptyMessage="Belum ada konfigurasi beban mengajar dosen."
          />
        </>
      )}

      {activeTab === 'pengecualian' && (
        <>
          <div className="flex justify-end">
            {canManage && (
              <Button icon={<Plus size={16} />} onClick={() => setExcModalOpen(true)}>
                Tambah Pengecualian Kelas / MK
              </Button>
            )}
          </div>
          <DataTable
            columns={excCols}
            data={excRows}
            isLoading={loadingExc}
            meta={excMeta}
            onPageChange={(p) => loadExc(p)}
            emptyMessage="Belum ada kelas/MK yang dikecualikan."
          />
        </>
      )}

      {activeTab === 'honorarium' && (
        <>
          <div className="p-4 bg-white rounded-xl border border-slate-200/80 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <Input type="date" label="Tanggal Awal" value={tanggalAwal} onChange={(e) => setTanggalAwal(e.target.value)} />
            <Input type="date" label="Tanggal Akhir" value={tanggalAkhir} onChange={(e) => setTanggalAkhir(e.target.value)} />
            <Input label="Cari Dosen" placeholder="Nama atau NIDN..." value={honorSearch} onChange={(e) => setHonorSearch(e.target.value)} />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" icon={<Search size={15} />} onClick={loadHonor} loading={loadingHonor}>
                Hitung
              </Button>
              <Button icon={<Download size={15} />} onClick={handleExportHonor} loading={exportingHonor}>
                Export XLSX
              </Button>
            </div>
          </div>
          <DataTable
            columns={honorCols}
            data={honorRows}
            isLoading={loadingHonor}
            emptyMessage="Tidak ada realisasi pertemuan atau konfigurasi tarif dosen pada rentang tanggal ini."
          />
        </>
      )}

      {/* Modal Beban Mengajar */}
      <Modal
        open={bebanModalOpen}
        onClose={() => setBebanModalOpen(false)}
        title={editingBeban ? 'Edit Konfigurasi Beban & Tarif SKS' : 'Tambah Konfigurasi Beban & Tarif SKS'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" icon={<X size={15} />} onClick={() => setBebanModalOpen(false)}>Batal</Button>
            <Button icon={<Save size={15} />} onClick={handleSaveBeban} loading={savingBeban}>Simpan</Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Select
              label="Dosen"
              required
              disabled={Boolean(editingBeban)}
              value={bDosenId}
              onChange={(v) => setBDosenId(String(v))}
              options={[{ value: '', label: 'Pilih dosen...' }, ...dosens.map((d) => ({ value: String(d.id), label: `${d.nama_lengkap} (${d.nidn || d.nip || '-'})` }))]}
            />
          </div>
          <Input type="number" step="0.5" label="Beban SKS Wajib" value={bWajib} onChange={(e) => setBWajib(e.target.value)} />
          <Input type="number" label="Tarif Transport Harian (Rp)" value={bTransport} onChange={(e) => setBTransport(e.target.value)} />
          <Input type="number" label="Tarif /SKS Reguler Pagi (Rp)" value={bPagi} onChange={(e) => setBPagi(e.target.value)} />
          <Input type="number" label="Tarif /SKS Petang (Rp)" value={bPetang} onChange={(e) => setBPetang(e.target.value)} />
          <Input type="number" label="Tarif /SKS Gabungan Pagi (Rp)" value={bPagiGab} onChange={(e) => setBPagiGab(e.target.value)} />
          <Input type="number" label="Tarif /SKS Gabungan Petang (Rp)" value={bPetangGab} onChange={(e) => setBPetangGab(e.target.value)} />
          <Input type="number" label="Tarif /SKS Praktikum (Rp)" value={bPrak} onChange={(e) => setBPrak(e.target.value)} />
          <Input type="number" label="Tunjangan Tambahan Bulanan (Rp)" value={bTambahan} onChange={(e) => setBTambahan(e.target.value)} />
          <div className="md:col-span-2">
            <Input label="Catatan (Opsional)" value={bCatatan} onChange={(e) => setBCatatan(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* Modal Pengecualian */}
      <Modal
        open={excModalOpen}
        onClose={() => setExcModalOpen(false)}
        title="Tambah Kelas / MK Dikecualikan"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExcModalOpen(false)}>Batal</Button>
            <Button icon={<Save size={15} />} onClick={handleSaveExc} loading={savingExc}>Simpan</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Tahun Akademik"
            required
            value={eTaId}
            onChange={(v) => setETaId(String(v))}
            options={tahunAkademiks.map((t) => ({ value: String(t.id), label: `${t.nama}${t.is_active ? ' (Aktif)' : ''}` }))}
          />
          <Select
            label="Program Studi (Opsional)"
            value={eProdiId}
            onChange={(v) => setEProdiId(String(v))}
            isClearable
            options={prodis.map((p) => ({ value: String(p.id), label: p.nama }))}
          />
          <Select
            label="Kelas Spesifik (Opsional)"
            value={eKelasId}
            onChange={(v) => setEKelasId(String(v))}
            isClearable
            options={kelasList.map((k) => ({ value: String(k.id), label: `${k.kode_kelas} — ${k.mata_kuliah?.nama || k.nama_kelas}` }))}
          />
          <Select
            label="Mata Kuliah (Opsional, mis. PKL/Skripsi)"
            value={eMkId}
            onChange={(v) => setEMkId(String(v))}
            isClearable
            options={mkList.map((m) => ({ value: String(m.id), label: `${m.kode_mk} — ${m.nama}` }))}
          />
          <Input label="Keterangan Alasan Pengecualian" required placeholder="cth. Tugas Akhir / PKL tidak dihitung honor tatap muka" value={eKet} onChange={(e) => setEKet(e.target.value)} />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteBebanTarget)}
        onClose={() => setDeleteBebanTarget(null)}
        onConfirm={async () => {
          if (!deleteBebanTarget) return;
          await simpegService.deleteBebanMengajarDosen(deleteBebanTarget.id);
          toast.success('Konfigurasi dihapus.');
          setDeleteBebanTarget(null);
          loadBeban(1);
        }}
        title="Hapus Konfigurasi Dosen"
        message={<span>Hapus konfigurasi beban mengajar untuk <strong>{deleteBebanTarget?.dosen?.nama_lengkap}</strong>?</span>}
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteExcTarget)}
        onClose={() => setDeleteExcTarget(null)}
        onConfirm={async () => {
          if (!deleteExcTarget) return;
          await simpegService.deletePengecualianCetak(deleteExcTarget.id);
          toast.success('Aturan pengecualian dihapus.');
          setDeleteExcTarget(null);
          loadExc(1);
        }}
        title="Hapus Pengecualian"
        message={<span>Hapus aturan pengecualian <strong>{deleteExcTarget?.keterangan}</strong>?</span>}
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
