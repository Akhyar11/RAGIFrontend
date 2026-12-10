'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { DollarSign, Printer, Send, Filter, ShieldAlert, CheckCircle2, Clock, Info, Eye, Layers, Calculator, RotateCcw, FileSpreadsheet } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { simpegService } from '@/services/simpeg.service';
import type { GajiPegawai } from '@/types/simpeg.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';
import { formatRupiah } from '@/lib/utils';
import { exportToExcel } from '@/lib/excel';

export default function PayrollPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPeriode = searchParams.get('periode') || '';

  const { isAdmin, hasPermission } = useAuth();
  const canAccess = isAdmin || hasPermission('simpeg.payroll.manage');
  const canRead = hasPermission('simpeg.payroll.read') || hasPermission('simpeg.payroll.view') || hasPermission('simpeg.payroll.manage');
  const canCreate = hasPermission('simpeg.payroll.create') || hasPermission('simpeg.payroll.manage');

  const [loading, setLoading] = useState(true);
  const [payrollList, setPayrollList] = useState<GajiPegawai[]>([]);
  const [activeColumns, setActiveColumns] = useState<any[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  // Filter & Pagination state
  const [search, setSearch] = useState('');
  const [filterPeriode, setFilterPeriode] = useState(initialPeriode);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('periode_bulan_tahun');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [showFilter, setShowFilter] = useState(false);

  // Submit to SIKEU Modal State
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [periodeSubmit, setPeriodeSubmit] = useState(new Date().toISOString().substring(0, 7));
  const [isSubmittingToSikeu, setIsSubmittingToSikeu] = useState(false);

  // Reset Payroll Modal State
  const [showResetModal, setShowResetModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Print Slip Modal State
  const [selectedSlip, setSelectedSlip] = useState<GajiPegawai | null>(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  const loadPayroll = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res: any = await simpegService.getPayrollList({
        page,
        per_page: limit,
        limit,
        search: search || undefined,
        periode: filterPeriode || undefined,
        status_transfer: filterStatus || undefined,
        sort_by: filterOrderBy,
        sort_dir: filterOrderDir,
      });

      const cols = res?.meta?.active_columns || res?.active_columns;
      if (Array.isArray(cols)) {
        setActiveColumns(cols);
      }

      if (res?.meta) {
        setPayrollList(res.data || []);
        setMeta(res.meta);
      } else {
        let items: GajiPegawai[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (search) {
          const q = search.toLowerCase();
          items = items.filter(
            (g) =>
              g.periode_bulan_tahun.toLowerCase().includes(q) ||
              g.pegawai?.nama_lengkap?.toLowerCase().includes(q)
          );
        }
        if (filterPeriode) {
          items = items.filter((g) => g.periode_bulan_tahun === filterPeriode);
        }
        if (filterStatus) {
          items = items.filter((g) => g.status_transfer === filterStatus);
        }

        items.sort((a, b) => {
          let valA = (a as any)[filterOrderBy] ?? '';
          let valB = (b as any)[filterOrderBy] ?? '';
          if (typeof valA === 'string') valA = valA.toLowerCase();
          if (typeof valB === 'string') valB = valB.toLowerCase();

          if (valA < valB) return filterOrderDir === 'asc' ? -1 : 1;
          if (valA > valB) return filterOrderDir === 'asc' ? 1 : -1;
          return 0;
        });

        const totalItems = items.length;
        const totalPages = Math.ceil(totalItems / limit) || 1;
        const startIndex = (page - 1) * limit;
        const paginated = items.slice(startIndex, startIndex + limit);

        setPayrollList(paginated);
        setMeta({
          current_page: page,
          last_page: totalPages,
          per_page: limit,
          total: totalItems,
          from: totalItems > 0 ? startIndex + 1 : 0,
          to: Math.min(startIndex + limit, totalItems),
        });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat Rekapitulasi Payroll');
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, search, filterPeriode, filterStatus, filterOrderBy, filterOrderDir]);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  const handleExecuteSubmitToSikeu = async () => {
    setIsSubmittingToSikeu(true);
    try {
      const res: any = await simpegService.submitPayrollToSikeu(periodeSubmit);
      toast.success(res?.message || 'Pengajuan payroll berhasil dikirim ke modul SIKEU!');
      setShowSubmitModal(false);
      loadPayroll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengajukan payroll ke SIKEU');
    } finally {
      setIsSubmittingToSikeu(false);
    }
  };

  const handleProcessPaymentSIKEU = async (id: number) => {
    try {
      const res: any = await simpegService.processPayrollPayment(id);
      toast.success(res?.message || 'Pembayaran gaji berhasil diproses oleh SIKEU & Slip terbit!');
      loadPayroll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses pembayaran gaji');
    }
  };

  const handleExecuteReset = async () => {
    setIsResetting(true);
    try {
      // Kirim tanpa batasan periode agar seluruh draft data di tabel payroll dihapus bersih
      const res: any = await simpegService.resetPayroll({});
      toast.success(res?.message || 'Payroll berhasil di-reset. Seluruh draft dihapus dan bundle presensi kembali aktif.');
      setShowResetModal(false);
      setFilterPeriode('');
      setSearch('');
      setPage(1);
      await loadPayroll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mereset data payroll');
    } finally {
      setIsResetting(false);
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const targetPeriode = filterPeriode || new Date().toISOString().substring(0, 7);
      
      // Ambil seluruh data payroll lintas halaman (pagination loop)
      let allPayrollRows: GajiPegawai[] = [];
      let currentPage = 1;
      let totalPages = 1;

      while (currentPage <= totalPages) {
        const res: any = await simpegService.getPayrollList({
          page: currentPage,
          limit: 100,
          per_page: 100,
          periode: filterPeriode || undefined,
          status_transfer: filterStatus || undefined,
          search: search || undefined,
        });

        const pageItems: GajiPegawai[] = Array.isArray(res?.data) ? res.data : [];
        allPayrollRows = allPayrollRows.concat(pageItems);

        const lastPage = Number(res?.meta?.last_page || 1);
        totalPages = lastPage;
        currentPage++;

        if (pageItems.length === 0) break;
      }

      if (allPayrollRows.length === 0) {
        allPayrollRows = payrollList;
      }

      if (allPayrollRows.length === 0) {
        toast.error('Tidak ada data payroll untuk diekspor.');
        return;
      }

      const rows = allPayrollRows.map((row, idx) => {
        const item: Record<string, any> = {
          'NO': idx + 1,
          'PERIODE': row.periode_bulan_tahun,
          'NIP': row.pegawai?.nip || '-',
          'NAMA PEGAWAI': row.pegawai?.nama_lengkap || `Pegawai ID ${row.pegawai_id}`,
          'UNIT KERJA': row.pegawai?.unit_kerja?.nama || '-',
        };

        if (activeColumns.length > 0) {
          activeColumns.forEach((komp) => {
            const detail = row.details?.find((d) => d.komponen_gaji_id === komp.id);
            let nominal = detail ? Number(detail.nominal) : 0;
            if (nominal === 0 && komp.kode === 'GAJI_POKOK' && row.gaji_pokok) {
              nominal = Number(row.gaji_pokok);
            }
            if (!detail && komp.tipe_nilai === 'tetap' && komp.nilai_default) {
              nominal = Number(komp.nilai_default);
            }

            const isPresensi = komp.tipe_nilai === 'rumus_kehadiran' || Boolean(komp.is_kehadiran);
            if (isPresensi) {
              const hari = row.jumlah_hari_hadir_tepat_waktu ?? 0;
              item[`${komp.nama.toUpperCase()} (HARI)`] = hari;
              item[`${komp.nama.toUpperCase()} (RP)`] = nominal;
            } else {
              item[`${komp.nama.toUpperCase()} (RP)`] = nominal;
            }
          });
        } else {
          item['GAJI POKOK (RP)'] = Number(row.gaji_pokok || 0);
          item['PRESENSI HADIR (HARI)'] = Number(row.jumlah_hari_hadir_tepat_waktu || 0);
          item['TOTAL BIAYA TRANSPORT (RP)'] = Number(row.total_biaya_transport || 0);
          item['TOTAL TUNJANGAN (RP)'] = Number(row.total_tunjangan || 0);
          item['TOTAL POTONGAN (RP)'] = Number(row.total_potongan || 0);
        }

        item['TOTAL TUNJANGAN (RP)'] = Number(row.total_tunjangan || 0);
        item['TOTAL POTONGAN (RP)'] = Number(row.total_potongan || 0);
        item['TAKE HOME PAY (RP)'] = Number(row.gaji_bersih || 0);
        item['STATUS TRANSFER'] = row.status_transfer === 'paid' ? 'Lunas' : row.status_transfer === 'submitted_to_sikeu' ? 'Menunggu SIKEU' : 'Draft';
        item['NAMA BANK'] = row.bank_nama || row.pegawai?.nama_bank || '-';
        item['NO REKENING'] = row.nomor_rekening || row.pegawai?.nomor_rekening || '-';
        item['CATATAN'] = row.catatan || '-';

        return item;
      });

      await exportToExcel(`Laporan_Payroll_${targetPeriode}`, [
        { name: `Payroll_${targetPeriode}`, data: rows }
      ]);
      toast.success('Laporan Excel Payroll berhasil diunduh!');
    } catch (err: any) {
      console.error('Export Excel Error:', err);
      toast.error(err?.message || err?.response?.data?.message || 'Gagal mengekspor laporan payroll ke Excel');
    } finally {
      setIsExporting(false);
    }
  };

  // Kolom DataTable Dinamis menyesuaikan Master Komponen Gaji yang aktif (is_kolom_aktif)
  const columns: ColumnDef<GajiPegawai>[] = useMemo(() => {
    const baseCols: ColumnDef<GajiPegawai>[] = [
      {
        key: 'periode_bulan_tahun',
        label: 'Periode',
        render: (row) => <span className="font-bold font-mono text-xs">{row.periode_bulan_tahun}</span>,
      },
      {
        key: 'pegawai',
        label: 'Nama Pegawai',
        render: (row) => (
          <div>
            <span className="font-bold block text-xs">{row.pegawai?.nama_lengkap || `Pegawai ID ${row.pegawai_id}`}</span>
            <span className="text-[10px] text-slate-500 font-mono">NIP: {row.pegawai?.nip || '-'}</span>
          </div>
        ),
      },
    ];

    if (activeColumns.length > 0) {
      activeColumns.forEach((komp) => {
        // Cek tipe nilai resmi berbasis skema tabel master (tipe_nilai === 'rumus_kehadiran' atau flag is_kehadiran)
        const isPresensi = komp.tipe_nilai === 'rumus_kehadiran' || Boolean(komp.is_kehadiran);

        baseCols.push({
          key: `komponen_${komp.id}`,
          label: komp.nama,
          render: (row) => {
            // Pencarian detail gaji murni berbasis ID entitas relasi master komponen
            const detail = row.details?.find((d) => d.komponen_gaji_id === komp.id);
            let nominal = detail ? Number(detail.nominal) : 0;
            if (nominal === 0 && komp.kode === 'GAJI_POKOK' && row.gaji_pokok) {
              nominal = Number(row.gaji_pokok);
            }
            if (!detail && komp.tipe_nilai === 'tetap' && komp.nilai_default) {
              nominal = Number(komp.nilai_default);
            }
            const hariPresensi = row.jumlah_hari_hadir_tepat_waktu ?? 0;

            if (isPresensi) {
              if (nominal > 0) {
                return (
                  <div>
                    <span className="font-bold text-emerald-600 block text-xs">+{formatRupiah(nominal)}</span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {hariPresensi} Hari
                    </span>
                  </div>
                );
              }
              return (
                <Badge variant="yellow" className="text-[10px] font-semibold">
                  {hariPresensi} Hari
                </Badge>
              );
            }

            if (nominal > 0) {
              const isPotongan = komp.jenis === 'potongan';
              return (
                <span className={`font-medium text-xs ${isPotongan ? 'text-rose-600 font-semibold' : 'text-slate-700'}`}>
                  {isPotongan ? `-${formatRupiah(nominal)}` : formatRupiah(nominal)}
                </span>
              );
            }

            return <span className="text-slate-400 text-xs">-</span>;
          },
        });
      });
    } else {
      // Default fallback jika belum ada kolom master khusus yang dimuat
      baseCols.push(
        {
          key: 'gaji_pokok',
          label: 'Gaji Pokok (SIKEU)',
          render: (row) => <span className="font-medium text-slate-700 text-xs">{formatRupiah(row.gaji_pokok)}</span>,
        },
        {
          key: 'total_tunjangan',
          label: 'Tunjangan & Presensi',
          render: (row) => {
            const nominal = Number(row.total_biaya_transport ?? 0);
            const hari = row.jumlah_hari_hadir_tepat_waktu ?? 0;
            return (
              <div>
                <span className="font-bold text-emerald-600 block text-xs">+{formatRupiah(row.total_tunjangan)}</span>
                <span className="text-[10px] text-slate-500 font-medium">
                  {nominal > 0 ? `Presensi: ${hari} Hari (${formatRupiah(nominal)})` : `Presensi: ${hari} Hari`}
                </span>
              </div>
            );
          },
        },
        {
          key: 'total_potongan',
          label: 'Potongan (PPh + BPJS)',
          render: (row) => (
            <div>
              <span className="font-semibold text-rose-600 block text-xs">-{formatRupiah(row.total_potongan)}</span>
              <span className="block text-[10px] text-slate-500">
                PPh21: {formatRupiah(row.total_pph21 || 0)}
              </span>
            </div>
          ),
        }
      );
    }

    baseCols.push(
      {
        key: 'gaji_bersih',
        label: 'Take Home Pay',
        render: (row) => <span className="font-extrabold text-[var(--module-primary)] text-xs">{formatRupiah(row.gaji_bersih)}</span>,
      },
      {
        key: 'status_transfer',
        label: 'Status Alur Penggajian',
        render: (row) => {
          if (row.status_transfer === 'paid') {
            return (
              <Badge variant="green" className="uppercase text-[10px]">
                <CheckCircle2 size={12} className="mr-1 inline" /> Lunas (Slip Terbit)
              </Badge>
            );
          }
          if (row.status_transfer === 'submitted_to_sikeu') {
            return (
              <Badge variant="blue" className="uppercase text-[10px]">
                <Clock size={12} className="mr-1 inline text-blue-600 animate-pulse" /> Menunggu Pembayaran SIKEU
              </Badge>
            );
          }
          return (
            <Badge variant="yellow" className="uppercase text-[10px]">
              Draft (SIMPEG)
            </Badge>
          );
        },
      },
      {
        key: 'aksi',
        label: 'Aksi',
        align: 'right',
        render: (row) => {
          const menuItems: DropdownMenuItem[] = [];

          menuItems.push({
            label: 'Rincian Slip Gaji Lengkap',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/simpeg/payroll/${row.id}`),
          });

          if (row.status_transfer === 'paid') {
            menuItems.push({
              label: 'Cetak Slip Gaji PDF',
              icon: <Printer size={14} />,
              onClick: () => {
                setSelectedSlip(row);
                setShowSlipModal(true);
              },
            });
          }

          if (row.status_transfer === 'submitted_to_sikeu' && canAccess) {
            menuItems.push({
              label: 'Eksekusi Pembayaran SIKEU (Approve & Pay)',
              icon: <CheckCircle2 size={14} className="text-emerald-600" />,
              onClick: () => handleProcessPaymentSIKEU(row.id),
            });
          }

          if (menuItems.length === 0) {
            menuItems.push({
              label: 'Menunggu Pengajuan SIMPEG / SIKEU',
              icon: <Info size={14} />,
              onClick: () => {},
            });
          }

          return (
            <div className="flex justify-end">
              <DropdownMenu items={menuItems} />
            </div>
          );
        },
      }
    );

    return baseCols;
  }, [activeColumns, canAccess, router]);

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Payroll & Slip Gaji Pegawai"
          description="Rekapitulasi Gaji Bulanan, Kalkulasi Transport Presensi, dan Pengajuan Pembayaran ke Modul SIKEU"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">
            Akses Ditolak / Dibatasi
          </h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki hak akses (*permission*) untuk melihat Slip Gaji & Payroll.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Konten Halaman Interaktif (Disembunyikan saat mencetak dokumen PDF dari Modal) */}
      <div className="print:hidden space-y-6">
        <PageHeader
        title="Payroll & Slip Gaji Pegawai"
        description="Rekapitulasi Gaji Bulanan, Kalkulasi Transport Presensi, dan Pengajuan Pembayaran ke Modul SIKEU"
        action={
          <div className="flex gap-2">
            {canAccess && (
              <Button
                variant="danger"
                icon={<RotateCcw size={16} />}
                onClick={() => setShowResetModal(true)}
              >
                Reset Payroll
              </Button>
            )}
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                icon={<Send size={16} />}
                onClick={() => {
                  if (filterPeriode) {
                    setPeriodeSubmit(filterPeriode);
                  } else if (payrollList.length > 0 && payrollList[0].periode_bulan_tahun) {
                    setPeriodeSubmit(payrollList[0].periode_bulan_tahun);
                  }
                  setShowSubmitModal(true);
                }}
              >
                Kirim Pengajuan ke SIKEU
              </Button>
            )}
          </div>
        }
      />


      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={payrollList}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          <div className="py-8 text-center text-slate-400">
            <DollarSign size={48} className="mx-auto mb-4 opacity-40" />
            <p>Belum ada data rekapan payroll gaji pegawai. Silakan lakukan `Buat Payroll` dari halaman Presensi.</p>
          </div>
        }
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan Payroll Slip Gaji"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterPeriode('');
                setFilterStatus('');
                setFilterOrderBy('periode_bulan_tahun');
                setFilterOrderDir('desc');
                setPage(1);
              }}
            >
              Reset
            </Button>
            <Button onClick={() => setShowFilter(false)}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Pencarian Nama / Periode"
            placeholder="Cari nama pegawai, 2026-08..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="Filter Periode (YYYY-MM)"
            placeholder="Contoh: 2026-08"
            value={filterPeriode}
            onChange={(e) => {
              setFilterPeriode(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Filter Status Alur"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'draft', label: 'Draft (SIMPEG)' },
              { value: 'submitted_to_sikeu', label: 'Menunggu Pembayaran SIKEU' },
              { value: 'paid', label: 'Lunas (Slip Terbit)' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          {/* Grid 2 Kolom Sorting */}
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'periode_bulan_tahun', label: 'Periode' },
                { value: 'gaji_bersih', label: 'Take Home Pay' },
                { value: 'id', label: 'ID' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'desc', label: 'Z - A (Terbaru)' },
                { value: 'asc', label: 'A - Z (Terlama)' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              disabled={isExporting}
              onClick={() => {
                setShowFilter(false);
                handleExportExcel();
              }}
              style={{
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              {isExporting ? 'Mengekspor...' : 'Cetak Laporan Excel'}
            </Button>
          </div>
        </div>
      </Drawer>
      </div>

      {/* Modal Kirim Pengajuan ke SIKEU */}
      {canCreate && (
        <Modal
          open={showSubmitModal}
          onClose={() => setShowSubmitModal(false)}
          title="Kirim Pengajuan Payroll ke Modul SIKEU"
          footer={
            <div className="flex gap-2 justify-end w-full">
              <Button variant="secondary" onClick={() => setShowSubmitModal(false)}>
                Batal
              </Button>
              <Button
                variant="primary"
                loading={isSubmittingToSikeu}
                disabled={isSubmittingToSikeu}
                onClick={handleExecuteSubmitToSikeu}
              >
                <Send size={16} /> Kirim Pengajuan Sekarang
              </Button>
            </div>
          }
        >
          <div className="space-y-4 text-sm">
            <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 text-primary-900 space-y-2">
              <h4 className="font-bold flex items-center gap-2">
                <Send size={18} /> Pengajuan Penggajian ke Admin SIKEU
              </h4>
              <p className="text-xs opacity-90">
                Seluruh data rekapan gaji pegawai pada periode ini akan dikirimkan ke modul Keuangan (SIKEU) untuk dilakukan verifikasi dan proses pencairan/pembayaran transfer kas.
              </p>
            </div>

            <Input
              label="Pilih Periode Penggajian yang Ingin Diajukan"
              type="month"
              value={periodeSubmit}
              onChange={(e) => setPeriodeSubmit(e.target.value)}
              required
            />
          </div>
        </Modal>
      )}

      {/* Modal Cetak Slip Gaji Resmi PDF */}
      <Modal
        open={showSlipModal}
        onClose={() => setShowSlipModal(false)}
        title={`Slip Gaji Resmi Pegawai — Periode ${selectedSlip?.periode_bulan_tahun}`}
        footer={
          <div className="flex gap-2 justify-end w-full">
            <Button variant="secondary" onClick={() => setShowSlipModal(false)}>
              Tutup
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              <Printer size={16} /> Cetak / Download PDF
            </Button>
          </div>
        }
      >
        {selectedSlip && (
          <div className="printable-document print-document space-y-4 p-4 border border-slate-200 rounded-xl bg-white text-slate-800">
            <div className="border-b border-slate-300 pb-3 text-center">
              <h3 className="font-black text-lg text-slate-900 uppercase tracking-wider">Slip Gaji Pegawai</h3>
              <p className="text-xs text-slate-500 font-mono">Periode Penggajian: {selectedSlip.periode_bulan_tahun}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block">Nama Pegawai:</span>
                <span className="font-bold">{selectedSlip.pegawai?.nama_lengkap || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">NIP:</span>
                <span className="font-bold font-mono">{selectedSlip.pegawai?.nip || '-'}</span>
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Gaji Pokok (SIKEU):</span>
                <span className="font-semibold">{formatRupiah(selectedSlip.gaji_pokok)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tunjangan Tetap (SIKEU):</span>
                <span className="font-semibold">{formatRupiah(selectedSlip.tunjangan_tetap || 0)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Bonus Transport Presensi ({selectedSlip.jumlah_hari_hadir_tepat_waktu ?? 0} Hari Tepat Waktu):</span>
                <span className="font-bold">+{formatRupiah(selectedSlip.total_biaya_transport || 0)}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Potongan Tetap (SIKEU/BPJS/PPh21):</span>
                <span className="font-semibold">-{formatRupiah(selectedSlip.total_potongan)}</span>
              </div>
              <hr className="border-slate-300 my-1" />
              <div className="flex justify-between font-black text-sm text-[var(--module-primary)] pt-1">
                <span>TAKE HOME PAY (LUNAS):</span>
                <span>{formatRupiah(selectedSlip.gaji_bersih)}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 italic text-center">
              Status: LUNAS — Diproses & Diterbitkan oleh Sub-Sistem Keuangan (SIKEU) RAGI Campus Platform.
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi Reset / Bersihkan Meja Kerja Payroll */}
      <ConfirmDialog
        isOpen={showResetModal}
        title="Bersihkan Meja Kerja Payroll"
        message="Apakah Anda yakin ingin membersihkan data dari meja kerja Payroll? Seluruh data slip gaji (draft maupun yang sudah dibayarkan) akan dihapus dari tampilan tabel ini sehingga siap memproses bundle periode berikutnya. Data pencatatan resmi & jurnal di modul SIKEU tidak akan terhapus."
        confirmText="Bersihkan Meja Kerja"
        cancelText="Batal"
        variant="danger"
        isLoading={isResetting}
        onConfirm={handleExecuteReset}
        onClose={() => setShowResetModal(false)}
      />
    </div>
  );
}
