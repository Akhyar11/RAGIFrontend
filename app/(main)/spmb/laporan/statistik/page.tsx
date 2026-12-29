'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Download, Users, CreditCard, FileCheck, GraduationCap, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ChartCard, DonutChart, FunnelChart, HeatmapWaktuChart, KodeDiskonChart, PeminatProdiChart, RankingChart, TrenPendaftaranChart, persen } from '@/components/spmb/StatistikCharts';
import { spmbService } from '@/services/spmb.service';
import type { ItemSebaran, StatistikSpmb } from '@/types/spmb-statistik.types';

const teks = (nilai: string | null) =>
  nilai ? nilai.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : 'Tidak diisi';
const JENIS_KELAMIN: Record<string, string> = { L: 'Laki-laki', P: 'Perempuan' };
const deret = (data: ItemSebaran[] = [], label = teks) => data.map((d) => ({ label: label(d.label), value: d.total }));

export default function LaporanSpmbPage() {
  const [data, setData] = useState<StatistikSpmb | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await spmbService.getLaporanStatistik();
      setData(response.data);
    } catch (error) {
      const pesan = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(pesan || 'Gagal memuat statistik SPMB');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Pemuatan awal; setState terjadi di dalam fetchData.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await spmbService.exportLaporanSpmb();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'laporan-spmb.csv';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Gagal mengekspor laporan');
    } finally {
      setExporting(false);
    }
  };

  const funnelIcons = [Users, CreditCard, FileCheck, GraduationCap, BarChart3];

  return (
    <div className="animate-fade-in flex flex-col gap-6">
      <PageHeader
        title="Laporan & Statistik SPMB"
        description="Pantau funnel pendaftaran, status seleksi, dan distribusi pendaftar"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<RefreshCw size={16} />} onClick={fetchData} disabled={loading}>Refresh</Button>
            <Button icon={<Download size={16} />} onClick={handleExport} loading={exporting}>Export CSV</Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((item) => <div key={item} className="h-28 rounded-xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {(data?.funnel_data || []).map((item, index) => {
              const Icon = funnelIcons[index] || BarChart3;
              return (
                <div key={item.label} className="card p-4 border border-slate-200">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-500">{item.label}</span>
                    <Icon size={18} className="text-primary-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-3">{item.value.toLocaleString('id-ID')}</div>
                  <div className="text-2xs text-slate-500">{persen(item.value, data?.funnel_data[0]?.value ?? 0)} dari total</div>
                </div>
              );
            })}
          </div>

          <ChartCard title="Tren Pendaftaran" subtitle="Arahkan kursor ke grafik untuk rincian per tanggal">
            <TrenPendaftaranChart data={data?.tren_harian || []} />
          </ChartCard>

          <ChartCard title="Funnel Konversi" subtitle="Perbandingan tiap tahap terhadap total dan tahap sebelumnya">
            <FunnelChart data={data?.funnel_data || []} />
          </ChartCard>

          <ChartCard title="Peminat per Program Studi" subtitle="Pilihan 1, pilihan 2, dan jumlah lulus">
            <PeminatProdiChart data={data?.peminat_prodi || []} lulus={data?.lulus_per_prodi || []} />
          </ChartCard>

          <ChartCard title="Pemakaian Kode Diskon" subtitle="Jumlah pemakai, status pembayaran, kuota, dan nilai potongan">
            <KodeDiskonChart data={data?.per_kode_diskon || []} totalPendaftar={data?.funnel_data[0]?.value ?? 0} />
          </ChartCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <ChartCard title="Status Pendaftaran">
              <DonutChart data={(data?.per_status || []).map((d) => ({ label: teks(d.status), value: Number(d.total) }))} />
            </ChartCard>
            <ChartCard title="Status Pembayaran">
              <DonutChart data={deret(data?.per_pembayaran)} />
            </ChartCard>
            <ChartCard title="Jenis Kelamin">
              <DonutChart data={deret(data?.per_jenis_kelamin, (v) => (v ? JENIS_KELAMIN[v] ?? v : 'Tidak diisi'))} />
            </ChartCard>
          </div>

          <ChartCard title="Waktu Pendaftaran" subtitle="Sebaran menurut hari dan jam">
            <HeatmapWaktuChart data={data?.waktu_daftar || []} />
          </ChartCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartCard title="Sumber Informasi">
              <RankingChart data={deret(data?.per_sumber_info)} />
            </ChartCard>
            <ChartCard title="Asal Sekolah Teratas">
              <RankingChart data={deret(data?.per_asal_sekolah, (v) => v || 'Tidak diisi')} />
            </ChartCard>
            <ChartCard title="Pendaftar per Gelombang">
              <RankingChart data={(data?.per_gelombang || []).map((d) => ({ label: d.nama_gelombang, value: Number(d.total) }))} />
            </ChartCard>
            <ChartCard title="Pendaftar per Jalur">
              <RankingChart data={deret(data?.per_jalur, (v) => v || 'Tidak diisi')} />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
