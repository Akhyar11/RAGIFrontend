'use client';

import { formatRupiah, formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { useCampusBranding } from '@/hooks/useCampusBranding';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  CreditCard,
  FileText,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Download,
  QrCode,
  Copy,
  Check,
  ChevronRight,
  User,
  Calendar,
  DollarSign,
  Clock,
  RefreshCw,
  Sparkles,
  Receipt,
  HelpCircle,
  Search,
  Filter,
  CheckSquare,
  Square,
  ChevronDown,
  Info,
  Layers,
  ArrowRight,
  X,
  RotateCcw,
  Landmark,
  AlertCircle
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { sikeuService } from '@/services/sikeu.service';
import { XenditStudentPaymentModal, PaymentChannel } from '@/components/sikeu/payment/XenditStudentPaymentModal';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { PageHeader } from '@/components/layout/PageHeader';
import type {
  StudentPaymentMatchOptions,
  StudentPaymentMatchPayment,
} from '@/types/sikeu-payment-match.types';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';

const paymentMatchSchema = z.object({
  to_detail_tagihan_id: z.number().int().positive('Pilih komponen tagihan tujuan.'),
  alasan: z.string().trim().min(10, 'Alasan minimal 10 karakter.').max(2000, 'Alasan maksimal 2000 karakter.'),
});

type PaymentMatchFormValues = z.infer<typeof paymentMatchSchema>;

// Helper angka ke terbilang bahasa Indonesia
function terbilangInt(angka: number): string {
  const n = Math.floor(Math.abs(angka));
  const huruf = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  let hasil = '';
  if (n < 12) {
    hasil = huruf[n];
  } else if (n < 20) {
    hasil = terbilangInt(n - 10) + ' Belas';
  } else if (n < 100) {
    hasil = terbilangInt(Math.floor(n / 10)) + ' Puluh ' + huruf[n % 10];
  } else if (n < 200) {
    hasil = 'Seratus ' + terbilangInt(n - 100);
  } else if (n < 1000) {
    hasil = terbilangInt(Math.floor(n / 100)) + ' Ratus ' + terbilangInt(n % 100);
  } else if (n < 2000) {
    hasil = 'Seribu ' + terbilangInt(n - 1000);
  } else if (n < 1000000) {
    hasil = terbilangInt(Math.floor(n / 1000)) + ' Ribu ' + terbilangInt(n % 1000);
  } else if (n < 1000000000) {
    hasil = terbilangInt(Math.floor(n / 1000000)) + ' Juta ' + terbilangInt(n % 1000000);
  } else if (n < 1000000000000) {
    hasil = terbilangInt(Math.floor(n / 1000000000)) + ' Milyar ' + terbilangInt(n % 1000000000);
  }
  return hasil.replace(/\s+/g, ' ').trim();
}

function angkaTerbilang(nilai: number): string {
  return (terbilangInt(nilai) || 'Nol') + ' Rupiah';
}

export default function StudentTagihanPage() {
  const { namaKampus, logoUrl } = useCampusBranding();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'bills' | 'komponen' | 'history'>('bills');
  const [bills, setBills] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentMatchOptions, setPaymentMatchOptions] = useState<StudentPaymentMatchOptions | null>(null);
  const [selectedLegacyPayment, setSelectedLegacyPayment] = useState<StudentPaymentMatchPayment | null>(null);
  const [selectedMatchKeys, setSelectedMatchKeys] = useState<string[]>([]);
  const [paymentChannels, setPaymentChannels] = useState<PaymentChannel[]>([]);
  const [komponenData, setKomponenData] = useState<{
    angkatan: number | null;
    semester_berjalan: number;
    batas_semester_bayar?: number | null;
    effective_max_semester?: number;
    izinkan_bayar_mendatang?: boolean;
    pembayaran_wajib: any[];
    pembayaran_mendatang: any[];
  } | null>(null);
  const [selectedTarifIds, setSelectedTarifIds] = useState<number[]>([]);
  const [komponenSearch, setKomponenSearch] = useState('');
  const [creatingTagihan, setCreatingTagihan] = useState(false);
  const [cancelTargetBill, setCancelTargetBill] = useState<any | null>(null);
  const [cancellingBill, setCancellingBill] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processingPay, setProcessingPay] = useState(false);

  // Filters & Slide-Out Drawer (table-filter-ui-standard)
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [appliedFilters, setAppliedFilters] = useState<{ search: string; semester: string; status: string }>({
    search: '',
    semester: 'ALL',
    status: 'ALL',
  });

  // Selected bills for payment / consolidated invoice
  const [selectedBillIds, setSelectedBillIds] = useState<number[]>([]);

  // Modals & UI States
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [receiptQrUrl, setReceiptQrUrl] = useState<string>('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [copiedVa, setCopiedVa] = useState<string | null>(null);
  const {
    control: paymentMatchControl,
    register: registerPaymentMatch,
    handleSubmit: handlePaymentMatchSubmit,
    reset: resetPaymentMatchForm,
    formState: { errors: paymentMatchErrors, isSubmitting: submittingPaymentMatch },
  } = useForm<PaymentMatchFormValues>({
    resolver: zodResolver(paymentMatchSchema),
    defaultValues: { to_detail_tagihan_id: 0, alasan: '' },
  });

  // QR verifikasi publik untuk kuitansi (/validasi-pembayaran/{kode_transaksi})
  useEffect(() => {
    const kode = selectedReceipt?.kode_transaksi;
    if (!kode) return;
    let cancelled = false;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const verifyUrl = `${origin}/validasi-pembayaran/${encodeURIComponent(kode)}`;
    QRCode.toDataURL(verifyUrl, { margin: 1, width: 120 })
      .then((url: string) => {
        if (!cancelled) setReceiptQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setReceiptQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedReceipt]);

  // Rekening BNI/BSN tujuan transfer manual (dipakai di modal Bayar Sekarang)
  const [manualAccounts, setManualAccounts] = useState<any[]>([]);

  const fetchManualAccounts = async () => {
    try {
      const res = await sikeuService.getRekeningTujuan();
      setManualAccounts(Array.isArray(res.data) ? res.data : []);
    } catch {
      setManualAccounts([]);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedVa(text);
    toast.success('Nomor Virtual Account / Kode Bayar berhasil disalin!');
    setTimeout(() => setCopiedVa(null), 2500);
  };

  // Fetch Bills & History & Channels directly for logged in student
  const fetchStudentData = async () => {
    setLoading(true);
    try {
      const [resBills, resHistory, resChannels, resKomponen, resPaymentMatches] = await Promise.all([
        sikeuService.getMyBills(),
        sikeuService.getMyPaymentHistory().catch(() => ({ data: [] })),
        sikeuService.getPaymentChannels().catch(() => ({ data: [] })),
        sikeuService.getMyKomponenPembayaran().catch(() => ({ data: null })),
        sikeuService.getStudentPaymentMatchOptions().catch((error) => {
          console.error(error);
          toast.error('Gagal memuat opsi pencocokan pembayaran migrasi.');
          return { data: null };
        }),
      ]);

      if (Array.isArray(resBills.data)) {
        setBills(resBills.data);
        // Jangan auto-centang agar tombol kanan bawah hanya muncul saat mahasiswa memilih tagihan
        setSelectedBillIds([]);
      } else {
        setBills([]);
        setSelectedBillIds([]);
      }

      if (Array.isArray(resHistory.data)) {
        setPayments(resHistory.data);
      } else {
        setPayments([]);
      }

      setPaymentChannels(Array.isArray(resChannels.data) ? resChannels.data : []);
      setKomponenData(resKomponen?.data ?? null);
      setPaymentMatchOptions(resPaymentMatches?.data ?? null);
      setSelectedTarifIds([]);
    } catch (e) {
      console.error(e);
      toast.error('Gagal memuat data tagihan mahasiswa');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
    fetchManualAccounts();
  }, []);

  const openPaymentMatch = (payment: StudentPaymentMatchPayment) => {
    setSelectedLegacyPayment(payment);
    setSelectedMatchKeys([]);
    resetPaymentMatchForm({ to_detail_tagihan_id: 1, alasan: '' });
  };

  const existingMatchDetailOptions = selectedLegacyPayment
    ? (paymentMatchOptions?.tagihan_tujuan ?? []).flatMap((bill) =>
        bill.id === selectedLegacyPayment.tagihan_asal.id
          ? []
          : bill.details
              .filter((detail) => detail.sisa > 0.01)
              .map((detail) => ({
                key: `detail-${detail.id}`,
                kind: 'detail' as const,
                id: detail.id,
                label: `${bill.nomor_tagihan} — ${detail.nama_biaya}`,
                sisa: detail.sisa,
              }))
      )
    : [];

  const unbilledKomponenOptions = selectedLegacyPayment
    ? [...(komponenData?.pembayaran_wajib || []), ...(komponenData?.pembayaran_mendatang || [])]
        .filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id && Number(k.nominal || 0) > 0)
        .map((k) => ({
          key: `tarif-${k.setting_tarif_id}`,
          kind: 'tarif' as const,
          id: Number(k.setting_tarif_id),
          masterBiayaId: Number(k.master_biaya_id),
          label: `${k.nama_biaya || k.nama || 'Komponen'} (Buat Tagihan Otomatis)`,
          sisa: Number(k.nominal || 0),
        }))
    : [];

  const paymentMatchTargetOptions = [...existingMatchDetailOptions, ...unbilledKomponenOptions];

  const totalSelectedMatchSisa = paymentMatchTargetOptions
    .filter((opt) => selectedMatchKeys.includes(opt.key))
    .reduce((sum, opt) => sum + opt.sisa, 0);

  const submitPaymentMatch = handlePaymentMatchSubmit(async (values) => {
    if (!selectedLegacyPayment) return;
    if (selectedMatchKeys.length === 0) {
      toast.error('Pilih minimal 1 komponen tagihan tujuan.');
      return;
    }
    if (totalSelectedMatchSisa + 0.01 < selectedLegacyPayment.jumlah_bayar) {
      toast.error('Total sisa komponen yang dipilih belum mencukupi nominal pembayaran.');
      return;
    }
    try {
      const selectedOpts = paymentMatchTargetOptions.filter((opt) => selectedMatchKeys.includes(opt.key));
      const detailIds: number[] = selectedOpts
        .filter((opt) => opt.kind === 'detail')
        .map((opt) => opt.id);

      const tarifOpts = selectedOpts.filter((opt) => opt.kind === 'tarif');
      if (tarifOpts.length > 0) {
        const resTagihan = await sikeuService.createTagihanMandiri(tarifOpts.map((opt) => opt.id));
        const createdTagihanId = Number(
          resTagihan.data?.tagihan_id ?? resTagihan.data?.tagihan?.id ?? resTagihan.data?.id ?? 0
        );
        const refreshedOpts = await sikeuService.getStudentPaymentMatchOptions();
        const createdBill = (refreshedOpts.data?.tagihan_tujuan ?? []).find((b) => b.id === createdTagihanId);
        if (createdBill) {
          createdBill.details.forEach((d) => {
            if (!detailIds.includes(d.id)) {
              detailIds.push(d.id);
            }
          });
        }
      }

      if (detailIds.length === 0) {
        toast.error('Gagal menyiapkan rincian tagihan tujuan.');
        return;
      }

      const response = await sikeuService.createStudentPaymentMatch({
        pembayaran_id: selectedLegacyPayment.id,
        to_detail_tagihan_ids: detailIds,
        alasan: values.alasan,
      });
      toast.success(response.message || 'Usulan pencocokan berhasil dikirim untuk persetujuan keuangan.');
      setSelectedLegacyPayment(null);
      setSelectedMatchKeys([]);
      await fetchStudentData();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Gagal mengirim usulan pencocokan.'));
    }
  });

  const studentProfile = bills[0]?.mahasiswa || payments[0]?.mahasiswa || {
    nama: (user as any)?.nama_lengkap || (user as any)?.name || user?.username || '-',
    nim: (user as any)?.nim || user?.username || '-',
    prodi: (user as any)?.program_studi?.nama || (user as any)?.prodi || '-',
    angkatan: (user as any)?.tahun_angkatan || (user as any)?.angkatan || '-',
  };

  // Extract unique semesters from bills
  const availableSemesters = Array.from(
    new Set(
      bills.map((b) => ({
        semester: b.semester || 1,
        label: b.periode_label || b.tahun_akademik || `Semester ${b.semester || 1}`,
      }))
    )
  ).filter((v, i, a) => a.findIndex((t) => t.semester === v.semester) === i)
    .sort((a, b) => a.semester - b.semester);

  // Filtered bills based on appliedFilters (table-filter-ui-standard)
  // Tagihan Berjalan HANYA menampilkan tagihan yang belum lunas
  const filteredBills = bills.filter((b) => {
    // Exclude paid and cancelled bills completely from Tagihan Berjalan
    if (b.status === 'lunas' || b.status === 'batal') {
      return false;
    }
    // Semester filter
    if (appliedFilters.semester !== 'ALL' && (b.semester?.toString() !== appliedFilters.semester && !b.periode_label?.includes(`Semester ${appliedFilters.semester}`))) {
      return false;
    }
    // Status filter
    if (appliedFilters.status !== 'ALL' && b.status !== appliedFilters.status) {
      return false;
    }
    // Search keyword filter
    if (appliedFilters.search.trim()) {
      const q = appliedFilters.search.toLowerCase().trim();
      const inInvoice = b.nomor_tagihan?.toLowerCase().includes(q);
      const inPeriode = b.periode_label?.toLowerCase().includes(q) || b.tahun_akademik?.toLowerCase().includes(q);
      const inCatatan = b.catatan?.toLowerCase().includes(q);
      const inDetails = b.details?.some((d: any) => 
        (d.nama_biaya && d.nama_biaya.toLowerCase().includes(q)) ||
        (d.keterangan && d.keterangan.toLowerCase().includes(q))
      );
      if (!inInvoice && !inPeriode && !inCatatan && !inDetails) {
        return false;
      }
    }
    return true;
  });

  const unpaidFilteredBills = filteredBills.filter((bill) => bill.can_pay !== false);

  const handleApplyFilter = () => {
    setAppliedFilters({
      search: filterSearch,
      semester: selectedSemester,
      status: selectedStatus,
    });
    setShowFilterDrawer(false);
  };

  const handleResetFilter = () => {
    setFilterSearch('');
    setSelectedSemester('ALL');
    setSelectedStatus('ALL');
    setAppliedFilters({
      search: '',
      semester: 'ALL',
      status: 'ALL',
    });
    setShowFilterDrawer(false);
  };

  const hasActiveFilters = appliedFilters.search !== '' || appliedFilters.semester !== 'ALL' || appliedFilters.status !== 'ALL';

  // Toggle single bill selection
  const toggleSelectBill = (id: number) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Toggle select all unpaid bills
  const handleSelectAllUnpaid = () => {
    const unpaidIds = unpaidFilteredBills.map((b) => b.id);
    const allSelected = unpaidIds.every((id) => selectedBillIds.includes(id));
    if (allSelected) {
      setSelectedBillIds((prev) => prev.filter((id) => !unpaidIds.includes(id)));
    } else {
      setSelectedBillIds((prev) => Array.from(new Set([...prev, ...unpaidIds])));
    }
  };

  // Calculations for selected bills
  const selectedBills = bills.filter((b) => selectedBillIds.includes(b.id));
  const selectedTotalTagihan = selectedBills.reduce((acc, b) => acc + (b.total_tagihan || 0), 0);
  const selectedTotalPotongan = selectedBills.reduce((acc, b) => acc + (b.total_potongan || 0), 0);
  const selectedTotalBayar = selectedBills.reduce((acc, b) => acc + (b.total_bayar || 0), 0);
  const selectedTotalSisa = selectedBills.reduce((acc, b) => acc + (b.sisa_bayar || 0), 0);

  const totalOutstandingAll = bills.filter((b) => b.status !== 'lunas').reduce((acc, b) => acc + (b.sisa_bayar || 0), 0);

  // Open Single or Consolidated Invoice Modal
  const handleOpenInvoice = async (tagihanId?: number, bankCode: string = 'BSN') => {
    try {
      const idsToFetch = tagihanId ? [tagihanId] : selectedBillIds;
      if (idsToFetch.length === 0) {
        toast.error('Pilih minimal 1 tagihan untuk mencetak Invoice');
        return;
      }

      if (idsToFetch.length === 1) {
        const res = await sikeuService.getInvoice(idsToFetch[0], bankCode);
        if (res.data) setSelectedInvoice(res.data);
      } else {
        const res = await sikeuService.generateBatchInvoice(idsToFetch, bankCode);
        if (res.data) setSelectedInvoice(res.data);
      }
    } catch (e) {
      console.error(e);
      toast.error('Gagal mengambil data invoice');
    }
  };

  // Open Receipt Modal
  const handleOpenReceipt = (payment: any) => {
    const mhs = payment.mahasiswa || studentProfile;
    setSelectedReceipt({
      kode_transaksi: payment.kode_transaksi,
      nomor_kuitansi: `KWT-${payment.kode_transaksi}`,
      tanggal_bayar: payment.waktu_bayar,
      jumlah_bayar: payment.jumlah_bayar,
      terbilang: angkaTerbilang(payment.jumlah_bayar),
      channel_bayar: payment.channel_bayar,
      periode_label: payment.periode_label,
      rincian_pembayaran: payment.rincian_pembayaran,
      mahasiswa: {
        nama: mhs.nama || mhs.nama_lengkap || studentProfile.nama,
        nim: mhs.nim || studentProfile.nim,
        prodi: mhs.prodi || studentProfile.prodi,
        angkatan: mhs.angkatan || studentProfile.angkatan,
      },
      catatan: payment.catatan || 'Pelunasan Biaya Pendidikan',
    });
  };

  // Create a provider checkout for the selected official bills.
  const handleProcessPayment = async (channel: PaymentChannel) => {
    if (selectedBillIds.length === 0) {
      toast.error('Pilih minimal 1 tagihan yang akan dibayarkan');
      return;
    }

    setProcessingPay(true);
    try {
      if (channel.is_direct_gateway) {
        const checkout = await sikeuService.checkoutStudentBills(
          selectedBillIds,
          channel.gateway_name || channel.code,
        );
        if (checkout.status !== 'success') {
          throw new Error(checkout.message || 'Checkout payment gateway gagal dibuat.');
        }
        if (checkout.data?.gateway_name === 'bsn_h2h') {
          const custid = checkout.data.h2h?.hasil?.custid;
          const billing = checkout.data.h2h?.hasil;
          const billingSummary = typeof billing?.total_bridge === 'number'
            ? ` Nominal tagihan ${formatRupiah(billing.nominal || 0)}, biaya admin ${formatRupiah(billing.va_fee || 0)}, total pembayaran ${formatRupiah(billing.total_bridge)}.`
            : '';
          toast.success(
            `${custid ? `Billing BTN Syariah terbit. CUSTID: ${custid}.` : 'Billing BTN Syariah berhasil diterbitkan.'}${billingSummary}`,
          );
          setShowPayModal(false);
          await fetchStudentData();
          return;
        }
        if (!checkout.data?.redirect_url) {
          throw new Error('URL pembayaran tidak diterima dari payment gateway.');
        }
        window.location.assign(checkout.data.redirect_url);
        return;
      }

      const channelBayar = channel.code === 'QRIS' ? 'QRIS' : `VA_${channel.code}`;
      const res = await sikeuService.payStudentBills({
        tagihan_ids: selectedBillIds,
        channel_bayar: channelBayar,
        bank_kode: channel.code,
        catatan: `Pelunasan Mandiri via ${channel.name} (${selectedBillIds.length} Tagihan Semester)`,
      });

      if (res.status === 'success') {
        toast.success(res.message || `Pembayaran via ${channel.name} berhasil diverifikasi lunas!`);
        setShowPayModal(false);
        // Refresh data
        await fetchStudentData();
        // Automatically open receipt of first paid transaction
        if (res.data?.payments && res.data.payments.length > 0) {
          const firstPay = res.data.payments[0];
          setSelectedReceipt({
            kode_transaksi: firstPay.kode_transaksi,
            nomor_kuitansi: `KWT-${firstPay.kode_transaksi}`,
            tanggal_bayar: new Date().toISOString().replace('T', ' ').substring(0, 19),
            jumlah_bayar: res.data.total_paid || selectedTotalSisa,
            terbilang: angkaTerbilang(res.data.total_paid || selectedTotalSisa),
            channel_bayar: channelBayar,
            periode_label: `Pelunasan ${selectedBills.map((b) => b.periode_label).join(' & ')}`,
            rincian_pembayaran: selectedBills.flatMap((b) => b.details?.map((d: any) => d.nama_biaya || d.keterangan)).join(', '),
            mahasiswa: studentProfile,
            catatan: `Pelunasan Mandiri via ${channel.name} Terverifikasi Sistem Xendit`,
          });
        }
      } else {
        toast.error(res.message || 'Gagal memproses pembayaran');
      }
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || 'Terjadi kesalahan saat memproses pembayaran');
    } finally {
      setProcessingPay(false);
    }
  };

  return (
    <div className="w-full space-y-6 animate-fade-in pb-6">
      {/* ── HEADER BANNER ─────────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-slate-900 via-primary-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-72 h-72 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 right-1/4 -mb-12 w-56 h-56 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck size={14} /> Portal Keuangan Mahasiswa
              </span>
              <span className="px-3 py-1 bg-primary-500/20 text-primary-300 border border-primary-500/30 rounded-full text-xs font-bold">
                SIKEU Integrated Payment
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Tagihan Kuliah & Pembayaran Mandiri
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Kelola pembayaran biaya pendidikan per semester. Pilih untuk melunasi seluruh semester sekaligus atau bayar sebagian tagihan dengan Virtual Account BSN (H2H) / Xendit, transfer manual BNI/BSN, unduh Surat Tagihan Resmi (Invoice), dan cetak Kuitansi Lunas.
            </p>
          </div>

          {/* Student Profile Card */}
          <div className="bg-white/10 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/15 min-w-[280px] sm:min-w-[320px] space-y-2">
            <div className="text-2xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <User size={13} className="text-primary-300" /> Mahasiswa Terautentikasi
            </div>
            <div className="text-base font-extrabold text-white">{studentProfile.nama}</div>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <span className="font-mono font-bold text-amber-300">{studentProfile.nim}</span>
              <span>•</span>
              <span>{studentProfile.prodi}</span>
            </div>
            <div className="text-2xs text-slate-400">
              Angkatan {studentProfile.angkatan} • Status: <strong className="text-emerald-300">Aktif Kuliah</strong>
            </div>
          </div>
        </div>
      </div>



      {/* ── TABS NAVIGATION ───────────────────────────────────────────────────── */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('bills')}
          className={`px-5 py-3 text-xs font-extrabold rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'bills'
              ? 'bg-primary-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CreditCard size={16} /> 1. Tagihan Berjalan & Pembayaran
          {bills.filter((b) => b.status !== 'lunas').length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-2xs font-bold ${activeTab === 'bills' ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-800'}`}>
              {bills.filter((b) => b.status !== 'lunas').length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('komponen')}
          className={`px-5 py-3 text-xs font-extrabold rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'komponen'
              ? 'bg-primary-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Layers size={16} /> 2. Pilih Komponen & Buat Tagihan
          {(() => {
            const pendingCount = [...(komponenData?.pembayaran_wajib || []), ...(komponenData?.pembayaran_mendatang || [])]
              .filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id).length;
            return pendingCount > 0 ? (
              <span className={`px-2 py-0.5 rounded-full text-2xs font-bold ${activeTab === 'komponen' ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-amber-800'}`}>
                {pendingCount}
              </span>
            ) : null;
          })()}
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-5 py-3 text-xs font-extrabold rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'history'
              ? 'bg-primary-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Receipt size={16} /> 3. Riwayat Pembayaran & Kuitansi Lunas
          <span className={`px-2 py-0.5 rounded-full text-2xs font-bold ${activeTab === 'history' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
            {payments.length}
          </span>
        </button>

        <Link
          href="/sikeu/panduan"
          className="px-5 py-3 text-xs font-extrabold rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer text-slate-600 hover:text-slate-900 hover:bg-slate-100 ml-auto"
        >
          <HelpCircle size={16} /> Panduan Pembayaran
        </Link>
      </div>

      {/* ── TAB 1: TAGIHAN BERJALAN & PEMBAYARAN ─────────────────────────────────── */}
      {activeTab === 'bills' && (
        <div className="space-y-6">
          {/* Filter Row (top, standar: tombol Filter + Drawer) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 font-medium">
              {unpaidFilteredBills.length} tagihan belum lunas
              {hasActiveFilters ? ' (terfilter)' : ''}
            </span>
            <Button
              variant="outline"
              size="sm"
              icon={<Filter size={16} className={hasActiveFilters ? 'text-primary-600' : ''} />}
              onClick={() => {
                setFilterSearch(appliedFilters.search);
                setSelectedSemester(appliedFilters.semester);
                setSelectedStatus(appliedFilters.status);
                setShowFilterDrawer(true);
              }}
              className={`text-xs font-bold relative ${hasActiveFilters ? 'border-primary-500 text-primary-700 bg-primary-50/50' : ''}`}
            >
              Filter Tagihan
              {hasActiveFilters && (
                <span className="w-2 h-2 rounded-full bg-primary-600 absolute -top-1 -right-1 ring-2 ring-white"></span>
              )}
            </Button>
          </div>

          {/* Batch Action & Selection Control Bar */}
          <div className="card p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {unpaidFilteredBills.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAllUnpaid}
                    className="flex items-center gap-2 text-xs font-extrabold text-primary-900 hover:text-primary-700 cursor-pointer"
                  >
                    {unpaidFilteredBills.length > 0 && unpaidFilteredBills.every((b) => selectedBillIds.includes(b.id)) ? (
                      <CheckSquare size={18} className="text-primary-600" />
                    ) : (
                      <Square size={18} className="text-slate-400" />
                    )}
                    <span>Pilih Semua Tagihan Belum Lunas ({unpaidFilteredBills.length})</span>
                  </button>
                )}
                {selectedBillIds.length > 0 && (
                  <span className="text-2xs font-bold text-primary-700 bg-primary-50 border border-primary-200/60 px-2.5 py-1 rounded-lg">
                    {selectedBillIds.length} tagihan dipilih
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {selectedBillIds.length > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FileText size={14} />}
                    onClick={() => handleOpenInvoice()}
                    className="text-xs font-bold"
                  >
                    Invoice Gabungan ({selectedBillIds.length})
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* List of Bill Cards */}
          {loading ? (
            <div className="card p-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-3">
              <RefreshCw size={24} className="animate-spin text-primary-600" />
              <span>Memuat rincian tagihan pendidikan mahasiswa...</span>
            </div>
          ) : filteredBills.length === 0 ? (
            <div className="card p-12 text-center bg-white border border-slate-200 rounded-2xl space-y-3">
              <div className="p-4 bg-emerald-50 text-emerald-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Tidak Ada Tagihan Ditemukan</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {hasActiveFilters
                  ? 'Tidak ada tagihan yang cocok dengan filter yang Anda pasang. Silakan reset filter untuk melihat semua tagihan.'
                  : 'Saat ini belum ada tagihan perkuliahan aktif untuk akun Anda.'}
              </p>
              {hasActiveFilters ? (
                <div className="pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw size={14} />}
                    onClick={handleResetFilter}
                  >
                    Reset Filter
                  </Button>
                </div>
              ) : (() => {
                const pendingKomponen = [...(komponenData?.pembayaran_wajib || []), ...(komponenData?.pembayaran_mendatang || [])]
                  .filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id).length;
                return pendingKomponen > 0 ? (
                  <div className="pt-2">
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Layers size={14} />}
                      onClick={() => setActiveTab('komponen')}
                    >
                      Lihat &amp; Bayar {pendingKomponen} Komponen Tersedia
                    </Button>
                  </div>
                ) : null;
              })()}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBills.map((b) => {
                const isLunas = b.status === 'lunas';
                const isDispensasi = b.status === 'dispensasi';
                const isSelected = selectedBillIds.includes(b.id);
                const canPay = b.can_pay ?? b.status !== 'pending_approval';
                const bsnChannelFee = paymentChannels.find((channel) => channel.code === 'BSN')?.fee;
                const h2hFee = Number(bsnChannelFee !== undefined ? bsnChannelFee : (b.h2h_admin_fee ?? 0));
                const h2hBaseAmount = Number(b.h2h_base_amount ?? b.sisa_bayar ?? 0);
                const h2hTotal = h2hBaseAmount + h2hFee;
                const rawH2hCustId = String(b.h2h_custid || String(b.h2h_billing_id || '').slice(0, -20) || '').trim();
                const h2hVaNumber = rawH2hCustId && /^\d+$/.test(rawH2hCustId)
                  ? (rawH2hCustId.startsWith('731310') ? rawH2hCustId : `731310${rawH2hCustId}`)
                  : rawH2hCustId;

                const isSelfInvoice =
                  (String(b.nomor_tagihan || '').startsWith('INV-MHS-') ||
                    String(b.nomor_tagihan || '').startsWith('VA-') ||
                    Boolean(b.h2h_billing_id)) &&
                  b.status === 'belum_bayar' &&
                  Number(b.total_bayar || 0) <= 0 &&
                  !b.pending_verification;

                return (
                  <div
                    key={b.id}
                    className={`card p-6 border rounded-2xl transition-all space-y-5 overflow-hidden ${
                      isLunas
                        ? 'bg-emerald-50/20 border-emerald-200/80'
                        : isSelected
                        ? 'bg-primary-50/20 border-primary-300 ring-2 ring-primary-500/20 shadow-sm'
                        : 'bg-white border-slate-200/90 shadow-xs'
                    }`}
                  >
                    {/* Bill Header with Checkbox */}
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {!isLunas ? (
                          canPay ? (
                            <button
                              type="button"
                              onClick={() => toggleSelectBill(b.id)}
                              className="mt-1 shrink-0 text-primary-600 hover:text-primary-800 cursor-pointer"
                            >
                              {isSelected ? <CheckSquare size={20} className="text-primary-600" /> : <Square size={20} className="text-slate-400" />}
                            </button>
                          ) : (
                            <div className="mt-1 shrink-0 text-amber-600">
                              <Clock size={20} />
                            </div>
                          )
                        ) : (
                          <div className="mt-1 shrink-0 text-emerald-600">
                            <CheckCircle2 size={20} />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-extrabold text-indigo-900 bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 rounded-lg shrink-0">
                              {b.nomor_tagihan}
                            </span>
                            <span className="badge badge-purple font-bold text-xs whitespace-normal text-left break-words max-w-full leading-relaxed">
                              {b.periode_label || b.tahun_akademik || `Semester ${b.semester || 1}`}
                            </span>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider shrink-0 ${
                                isLunas
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isDispensasi
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {b.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                            <span className="shrink-0">Batas Waktu: <strong className="text-slate-800">{b.jatuh_tempo || '-'}</strong></span>
                            {b.catatan && (
                              <span className="break-words min-w-0 max-w-full">
                                • Catatan: <em className="text-slate-600 break-words">{b.catatan}</em>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isSelfInvoice && (
                          <button
                            type="button"
                            onClick={() => setCancelTargetBill(b)}
                            className="btn btn-secondary btn-sm font-bold text-xs flex items-center gap-1.5 text-rose-700 border-rose-200 hover:bg-rose-50 cursor-pointer"
                          >
                            <X size={14} /> Batalkan Invoice
                          </button>
                        )}
                        {!isLunas && b.dispensasi_aktif && (
                          <span className="text-2xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                            Dispensasi disetujui
                          </span>
                        )}
                        {!isLunas && canPay && !b.pending_verification && !isSelected && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBillIds([b.id]);
                              setShowPayModal(true);
                            }}
                            className="btn btn-primary btn-sm font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer bg-emerald-600 hover:bg-emerald-500 border-none text-white"
                          >
                            <CreditCard size={14} /> Bayar Sekarang ({formatRupiah(b.sisa_bayar)})
                          </button>
                        )}
                        {!isLunas && canPay && !b.pending_verification && isSelected && (
                          <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                            Dipilih untuk dibayar ↓
                          </span>
                        )}
                        {!isLunas && !canPay && !b.pending_verification && (
                          <span className="text-2xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                            Menunggu persetujuan keuangan
                          </span>
                        )}
                      </div>
                    </div>

                    {b.pending_verification && !isLunas && (
                      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs space-y-1">
                        <p className="font-extrabold text-blue-900 flex items-center gap-1.5">
                          <Clock size={14} /> Menunggu Validasi Keuangan
                        </p>
                        <p className="text-blue-800">
                          Bukti transfer {formatRupiah(b.pending_verification.jumlah_bayar)} sudah diterima
                          {b.pending_verification.waktu_bayar ? ` (${b.pending_verification.waktu_bayar})` : ''}.
                          Pembayaran lain dikunci sementara sampai ada keputusan.
                        </p>
                      </div>
                    )}

                    {b.last_rejection && !b.pending_verification && !isLunas && (
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs space-y-1">
                        <p className="font-extrabold text-rose-900 flex items-center gap-1.5">
                          <X size={14} /> Pembayaran Ditolak Keuangan
                        </p>
                        <p className="text-rose-800">
                          Alasan: <strong>{b.last_rejection.catatan || 'Bukti tidak valid.'}</strong> Silakan bayar ulang dengan metode lain.
                        </p>
                      </div>
                    )}

                    {b.h2h_billing_id && !isLunas && (
                      <div className="bg-teal-50 border border-teal-200 rounded-xl p-3.5 text-xs space-y-2">
                        <p className="font-extrabold text-teal-900 flex items-center gap-1.5">
                          <Landmark size={14} /> Bayar via Virtual Account BTN Syariah (H2H)
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-teal-800 font-semibold">Nomor Virtual Account (VA):</span>
                          <span className="font-mono text-sm font-extrabold tracking-wide text-teal-950 bg-white px-2.5 py-1 rounded-lg border border-teal-300 select-all">
                            {h2hVaNumber || b.h2h_custid}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const valueToCopy = h2hVaNumber || String(b.h2h_custid || '');
                              if (!valueToCopy) return;
                              navigator.clipboard?.writeText(valueToCopy);
                              toast.success(`Nomor VA ${valueToCopy} berhasil disalin.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-2xs font-bold transition-colors cursor-pointer"
                          >
                            <Copy size={12} /> Salin VA
                          </button>
                        </div>
                        <p className="text-teal-800">
                          Salin dan bayar langsung menggunakan Nomor Virtual Account di atas melalui ATM / m-banking BTN Syariah.
                          {' '}Pokok tagihan <strong>{formatRupiah(h2hBaseAmount)}</strong>, biaya admin <strong>{formatRupiah(h2hFee)}</strong>, total pembayaran <strong>{formatRupiah(h2hTotal)}</strong>. Lunas otomatis setelah bank memproses.
                        </p>
                      </div>
                    )}

                    {b.dispensasi_aktif && !isLunas && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs space-y-1.5">
                        <p className="font-extrabold text-amber-900 flex items-center gap-1.5">
                          <ShieldCheck size={14} /> Dispensasi Disetujui
                        </p>
                        <p className="text-amber-800">
                          {b.dispensasi_aktif.tipe_dispensasi === 'cicilan' && b.dispensasi_aktif.jumlah_cicilan > 1 ? (
                            <>Skema cicilan <strong>{b.dispensasi_aktif.jumlah_cicilan}x @ {formatRupiah(b.dispensasi_aktif.nominal_per_cicilan)}</strong></>
                          ) : (
                            <>Keringanan / penundaan disetujui</>
                          )}
                          {b.dispensasi_aktif.jatuh_tempo_baru && (
                            <> — batas baru <strong>{String(b.dispensasi_aktif.jatuh_tempo_baru).split('T')[0]}</strong></>
                          )}. Silakan bayar sesuai persetujuan memakai tombol di atas.
                        </p>
                      </div>
                    )}

                    {isDispensasi && !b.dispensasi_aktif && !isLunas && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600">
                        Pengajuan dispensasi Anda sedang menunggu persetujuan pimpinan.
                      </div>
                    )}

                    {/* Rincian Komponen Biaya Table */}
                    <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                      <div className="text-2xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center justify-between">
                        <span>Rincian Komponen Biaya:</span>
                        <span>Nominal Bersih</span>
                      </div>

                      {Array.isArray(b.details) && b.details.length > 0 ? (
                        <div className="space-y-2">
                          {b.details.map((d: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-200/50 last:border-0">
                              <div>
                                <span className="font-bold text-slate-900">{d.nama_biaya || 'Biaya Kuliah'}</span>
                                {d.keterangan && d.keterangan !== d.nama_biaya && (
                                  <span className="text-2xs text-slate-500 block">{d.keterangan}</span>
                                )}
                              </div>
                              <div className="text-right">
                                {d.potongan > 0 && (
                                  <span className="text-2xs text-emerald-600 font-bold block">
                                    Beasiswa/Diskon: -{formatRupiah(d.potongan)}
                                  </span>
                                )}
                                <span className="font-mono font-bold text-slate-900 text-sm">
                                  {formatRupiah(d.nominal_bersih || d.nominal)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 italic">Rincian standar Uang Kuliah Tunggal (UKT).</div>
                      )}
                    </div>

                    {/* Financial Matrix */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-2xs text-slate-500 font-bold block">Total Biaya</span>
                        <span className="font-mono font-extrabold text-slate-900 text-sm block mt-0.5">
                          {formatRupiah(b.total_tagihan)}
                        </span>
                      </div>
                      <div>
                        <span className="text-2xs text-emerald-700 font-bold block">Beasiswa/Diskon</span>
                        <span className="font-mono font-extrabold text-emerald-700 text-sm block mt-0.5">
                          -{formatRupiah(b.total_potongan)}
                        </span>
                      </div>
                      <div>
                        <span className="text-2xs text-indigo-700 font-bold block">Telah Dibayar</span>
                        <span className="font-mono font-extrabold text-indigo-700 text-sm block mt-0.5">
                          {formatRupiah(b.total_bayar)}
                        </span>
                      </div>
                      <div>
                        <span className="text-2xs text-rose-700 font-bold block">Sisa Tagihan</span>
                        <span className="font-mono font-extrabold text-rose-700 text-sm block mt-0.5">
                          {formatRupiah(b.sisa_bayar)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── STICKY BATCH ACTIONS BAR ────────────────────────────────────────── */}
          {selectedBillIds.length > 0 && (
            <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-8 z-40 bg-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-2xl border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-3xl">
              <div className="space-y-0.5 text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <span className="badge badge-green font-bold text-2xs">{selectedBillIds.length} Tagihan Dipilih</span>
                  <span className="text-xs text-slate-400">Total Wajib Bayar:</span>
                </div>
                <div className="text-xl sm:text-2xl font-black text-amber-300 font-mono">
                  {formatRupiah(selectedTotalSisa)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenInvoice()}
                  className="btn btn-secondary btn-sm text-xs font-bold flex items-center gap-1.5"
                >
                  <FileText size={14} /> Invoice Gabungan
                </button>
                <button
                  type="button"
                  onClick={() => setShowPayModal(true)}
                  className="btn btn-primary btn-sm text-xs font-bold flex items-center gap-1.5 shadow-md bg-emerald-600 hover:bg-emerald-500 border-none"
                >
                  <CreditCard size={14} /> Bayar Sekarang ({formatRupiah(selectedTotalSisa)})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: PILIH KOMPONEN PEMBAYARAN & BUAT TAGIHAN MANDIRI ─────────────── */}
      {activeTab === 'komponen' && (() => {
        const q = komponenSearch.trim().toLowerCase();
        const filterKomponen = (list: any[]) =>
          q
            ? list.filter(
                (k) =>
                  (k.nama || '').toLowerCase().includes(q) ||
                  (k.kode || '').toLowerCase().includes(q) ||
                  String(k.semester || '').includes(q)
              )
            : list;
        const wajibList = filterKomponen(komponenData?.pembayaran_wajib || []);
        const mendatangList = filterKomponen(komponenData?.pembayaran_mendatang || []);
        const allKomponen = [...(komponenData?.pembayaran_wajib || []), ...(komponenData?.pembayaran_mendatang || [])];
        const selectableAll = allKomponen.filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id);
        const selectedKomponen = allKomponen.filter((k) => selectedTarifIds.includes(k.setting_tarif_id));
        const totalSelectedNominal = selectedKomponen.reduce((acc, k) => acc + Number(k.nominal || 0), 0);

        const toggleSelectTarif = (settingTarifId: number) => {
          setSelectedTarifIds((prev) =>
            prev.includes(settingTarifId)
              ? prev.filter((id) => id !== settingTarifId)
              : [...prev, settingTarifId]
          );
        };

        const handleCreateTagihan = async (openPayAfter: boolean) => {
          if (selectedTarifIds.length === 0) {
            toast.error('Pilih minimal 1 komponen pembayaran terlebih dahulu.');
            return;
          }
          setCreatingTagihan(true);
          try {
            const res = await sikeuService.createTagihanMandiri(selectedTarifIds);
            const createdId = res.data?.tagihan_id ?? res.data?.tagihan?.id ?? res.data?.id;
            toast.success(
              openPayAfter
                ? 'Komponen siap dibayar! Silakan pilih channel pembayaran.'
                : res.message || 'Tagihan berhasil dibuat!'
            );
            await fetchStudentData();
            setActiveTab('bills');
            if (openPayAfter && createdId) {
              setSelectedBillIds([Number(createdId)]);
              setShowPayModal(true);
            }
          } catch (err: any) {
            toast.error(err?.response?.data?.message || 'Gagal membuat tagihan mandiri');
          } finally {
            setCreatingTagihan(false);
          }
        };

        const renderKomponenSection = (title: string, subtitle: string, items: any[], badgeColor: string) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span>{title}</span>
                  <span className={`px-2 py-0.5 rounded-full text-2xs font-bold ${badgeColor}`}>
                    {items.length} Komponen
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
              </div>
              {items.some((k) => k.status_bayar !== 'lunas' && !k.tagihan_id) && (
                <button
                  type="button"
                  onClick={() => {
                    const ids = items
                      .filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id)
                      .map((k) => k.setting_tarif_id);
                    const allSelected = ids.every((id) => selectedTarifIds.includes(id));
                    if (allSelected) {
                      setSelectedTarifIds((prev) => prev.filter((id) => !ids.includes(id)));
                    } else {
                      setSelectedTarifIds((prev) => Array.from(new Set([...prev, ...ids])));
                    }
                  }}
                  className="btn btn-secondary btn-xs text-xs font-bold"
                >
                  {items
                    .filter((k) => k.status_bayar !== 'lunas' && !k.tagihan_id)
                    .every((k) => selectedTarifIds.includes(k.setting_tarif_id))
                    ? 'Batal Pilih Semua'
                    : 'Pilih Semua Tersedia'}
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="card p-6 text-center text-xs text-slate-500">
                Tidak ada komponen pada kategori ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {items.map((item) => {
                  const isLunas = item.status_bayar === 'lunas';
                  const isSebagian = item.status_bayar === 'sebagian';
                  const hasBill = Boolean(item.tagihan_id);
                  const canSelect = !isLunas && !isSebagian && !hasBill;
                  const isSelected = selectedTarifIds.includes(item.setting_tarif_id);
                  const refs: Array<{ tagihan_id: number; nomor_tagihan: string; terbayar: number; keterangan?: string | null; source_system?: string | null }> =
                    Array.isArray(item.riwayat_pembayaran_refs) ? item.riwayat_pembayaran_refs : [];

                  return (
                    <div
                      key={item.setting_tarif_id}
                      onClick={() => canSelect && toggleSelectTarif(item.setting_tarif_id)}
                      className={`card p-4 transition-all border ${
                        canSelect ? 'cursor-pointer hover:border-primary-400' : 'opacity-90 bg-slate-50/70'
                      } ${isSelected ? 'ring-2 ring-primary-600 border-primary-600 bg-primary-50/20' : 'border-slate-200'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {canSelect ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectTarif(item.setting_tarif_id);
                              }}
                              className={`mt-0.5 transition ${isSelected ? 'text-primary-600' : 'text-slate-400 hover:text-primary-600'}`}
                            >
                              {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                            </button>
                          ) : (
                            <CheckCircle2
                              size={20}
                              className={`mt-0.5 shrink-0 ${isLunas ? 'text-emerald-600' : 'text-amber-500'}`}
                            />
                          )}

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(item.kode || item.kode_tarif) && (
                                <span className="font-mono text-2xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {item.kode || item.kode_tarif}
                                </span>
                              )}
                              {(item.tipe || item.kategori) && (
                                <span className="text-2xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 uppercase">
                                  {item.tipe || item.kategori}
                                </span>
                              )}
                              {(item.semester ?? item.semester_ke) != null && (
                                <span className="text-2xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                  Sem. {item.semester ?? item.semester_ke}
                                </span>
                              )}
                            </div>
                            <div className="font-extrabold text-sm text-slate-900">
                              {item.nama || item.nama_tarif || item.kode || 'Komponen Pembayaran'}
                            </div>
                            {item.keterangan && (
                              <div className="text-2xs text-slate-500">{item.keterangan}</div>
                            )}
                            {isLunas ? (
                              <span className="inline-flex items-center gap-1 text-2xs font-bold text-emerald-700">
                                <CheckCircle2 size={12} /> Lunas{item.is_legacy_paid ? ' (tercatat di riwayat migrasi)' : ''}
                              </span>
                            ) : isSebagian ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 text-2xs font-bold text-amber-700">
                                  <Clock size={12} /> Sudah dibayar sebagian: {formatRupiah(item.terbayar || 0)} • Sisa {formatRupiah(item.sisa || 0)}
                                </span>
                                {item.is_legacy_paid && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveTab('history');
                                    }}
                                    className="block text-left text-2xs font-semibold text-indigo-700 hover:underline"
                                  >
                                    Lihat detail di Tab 3 (Riwayat Pembayaran)
                                  </button>
                                )}
                              </div>
                            ) : hasBill ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveTab('bills');
                                  if (item.tagihan_id) setSelectedBillIds([item.tagihan_id]);
                                }}
                                className="inline-flex items-center gap-1 text-2xs font-bold text-amber-700 hover:underline"
                              >
                                <Clock size={12} /> Tagihan sudah terbit ({item.kode_tagihan || `#${item.tagihan_id}`}) — Lihat di Tab 1
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-2xs font-medium text-slate-500">
                                Siap dicentang untuk dibuatkan tagihan
                              </span>
                            )}
                            {refs.length > 0 && (
                              <div className="pt-1 space-y-0.5 text-2xs text-slate-600">
                                {refs.slice(0, 2).map((ref, refIdx) => (
                                  <div key={`${ref.tagihan_id}-${refIdx}`} className="font-mono">
                                    • {ref.nomor_tagihan}: {formatRupiah(ref.terbayar)}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono font-extrabold text-sm text-slate-900">
                            {formatRupiah(item.nominal)}
                          </div>
                          {item.is_wajib && (
                            <span className="text-2xs font-bold text-rose-600 uppercase">Wajib</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );

        const unmappedLegacyCount = payments.filter((p) => p.is_legacy && !p.has_detail_rincian).length;

        return (
          <div className="space-y-6 pb-24">
            {unmappedLegacyCount > 0 && (
              <div className="card p-4 bg-amber-50/90 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertCircle size={18} className="text-amber-700 mt-0.5 shrink-0" />
                  <div className="text-xs text-amber-950 space-y-0.5">
                    <div className="font-extrabold">
                      Perhatian: Ada {unmappedLegacyCount} riwayat pembayaran migrasi yang belum terpetakan ke komponen biaya
                    </div>
                    <div className="text-amber-800">
                      Jika Anda merasa sudah pernah membayar salah satu komponen di bawah, jangan langsung membuat tagihan ganda — periksa <strong>Tab 3 (Riwayat Pembayaran)</strong> dan ajukan <strong>Cocokkan tagihan</strong> atau konfirmasi ke Bagian Keuangan.
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('history')}
                  className="text-xs font-bold border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                >
                  Cek Riwayat ({unmappedLegacyCount})
                </Button>
              </div>
            )}

            <div className="card p-4 bg-indigo-50/60 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Info size={18} className="text-indigo-700 mt-0.5 shrink-0" />
                <div className="text-xs text-indigo-950 space-y-0.5">
                  <div className="font-extrabold">
                    Checklist Komponen Pembayaran (Angkatan {komponenData?.angkatan || '-'} • Batas Semester Dibuka: Semester {komponenData?.effective_max_semester ?? komponenData?.semester_berjalan ?? '-'})
                  </div>
                  <div className="text-indigo-800">
                    Centang 1 atau lebih komponen prioritas yang ingin dibayar dalam 1 transaksi, atau klik <strong>Pilih Semua Tersedia</strong> untuk melunasi sekaligus.
                    {komponenData && !komponenData.izinkan_bayar_mendatang && (
                      <span className="block text-indigo-700 font-semibold mt-0.5">
                        Pembayaran semester mendatang dikunci oleh Bagian Keuangan (hanya s/d Semester {komponenData.effective_max_semester ?? komponenData.semester_berjalan} yang dibuka).
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-60 max-w-md">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none z-10" />
                <Input
                  type="text"
                  value={komponenSearch}
                  onChange={(e) => setKomponenSearch(e.target.value)}
                  placeholder="Cari komponen pembayaran (misal: UKT, SKS, Semester)..."
                  className="pl-9 text-xs"
                />
              </div>
              {selectableAll.length > 0 && (
                <div className="text-xs font-bold text-indigo-800">
                  {selectableAll.length} komponen tersedia
                </div>
              )}
            </div>

            {renderKomponenSection(
              'Pembayaran Wajib & Semester Berjalan',
              'Komponen tarif wajib dan tagihan hingga semester berjalan Anda.',
              wajibList,
              'bg-rose-100 text-rose-800'
            )}

            {renderKomponenSection(
              'Pembayaran Mendatang (Bayar Lebih Awal)',
              'Komponen SPP atau biaya semester berikutnya jika ingin melunasi lebih awal.',
              mendatangList,
              'bg-slate-200 text-slate-700'
            )}

            {selectedTarifIds.length > 0 && (
              <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-8 z-40 bg-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-2xl border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-3xl">
                <div className="space-y-0.5 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="badge badge-green font-bold text-2xs">{selectedTarifIds.length} Komponen Dipilih</span>
                    <span className="text-xs text-slate-400">Estimasi Total Tagihan:</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-amber-300 font-mono">
                    {formatRupiah(totalSelectedNominal)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={creatingTagihan}
                    onClick={() => handleCreateTagihan(false)}
                    className="btn btn-secondary btn-sm text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileText size={14} /> {creatingTagihan ? 'Memproses...' : 'Simpan ke Tagihan'}
                  </button>
                  <button
                    type="button"
                    disabled={creatingTagihan}
                    onClick={() => handleCreateTagihan(true)}
                    className="btn btn-primary btn-sm text-xs font-bold flex items-center gap-1.5 shadow-md bg-emerald-600 hover:bg-emerald-500 border-none"
                  >
                    <CreditCard size={14} /> {creatingTagihan ? 'Memproses...' : `Bayar Sekarang (${formatRupiah(totalSelectedNominal)})`}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ── TAB 2: RIWAYAT PEMBAYARAN & KUITANSI ─────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="card p-6 bg-white border border-slate-200 rounded-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Receipt size={20} className="text-primary-600" /> Riwayat Pembayaran & Kuitansi Lunas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar semua transaksi yang telah sukses diverifikasi dan dibukukan oleh bagian keuangan.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="badge badge-green font-bold text-xs">
                Total {payments.length} Transaksi Tercatat
              </span>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-xs space-y-2">
              <Receipt size={36} className="mx-auto text-slate-300" />
              <p>Belum ada riwayat pembayaran yang tercatat untuk akun mahasiswa ini.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 font-extrabold uppercase">
                    <th className="py-3 px-4">No. Transaksi</th>
                    <th className="py-3 px-4">Waktu Bayar</th>
                    <th className="py-3 px-4">Periode / Rincian Biaya</th>
                    <th className="py-3 px-4">Metode Pembayaran</th>
                    <th className="py-3 px-4 text-right">Jumlah Bayar</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p, idx) => (
                    <tr key={p.id || idx} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-900">
                        {p.kode_transaksi}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{p.waktu_bayar?.split(' ')[0] || p.waktu_bayar}</div>
                        <div className="text-2xs text-slate-400">{p.waktu_bayar?.split(' ')[1] || ''}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{p.periode_label || 'Biaya Kuliah'}</span>
                          {p.is_legacy && (
                            <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-amber-100 text-amber-800">
                              Migrasi
                            </span>
                          )}
                        </div>
                        {Array.isArray(p.details) && p.details.length > 0 ? (
                          <ul className="mt-1 space-y-0.5 text-2xs text-slate-600 max-w-sm">
                            {p.details.map((d: any, dIdx: number) => (
                              <li key={dIdx} className="leading-snug">
                                • <span className="font-semibold text-slate-800">{d.keterangan || d.nama_biaya}</span>
                                {d.terbayar != null && Number(d.terbayar) > 0 && (
                                  <span className="font-mono text-emerald-700 ml-1">({formatRupiah(Number(d.terbayar))})</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-2xs text-slate-600 block max-w-sm whitespace-normal leading-snug mt-0.5">
                            {p.rincian_pembayaran || p.catatan_bersih || 'Pembayaran belum memiliki rincian komponen'}
                          </span>
                        )}
                        {p.is_legacy && !p.has_detail_rincian && (
                          <span className="inline-block mt-1 text-2xs font-semibold text-amber-700">
                            Rincian komponen belum terpetakan — cek atau cocokkan tagihan
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                          <CreditCard size={13} className="text-primary-600" />
                          {p.channel_bayar || 'LOKET_KASIR'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-emerald-700 text-sm">
                        {formatRupiah(p.jumlah_bayar)}
                        {p.channel_bayar === 'MANUAL_TRANSFER' && p.kode_unik != null && (
                          <span className="block text-2xs font-bold text-indigo-700">
                            +{String(p.kode_unik).padStart(3, '0')} → {formatRupiah(Number(p.nominal_transfer ?? p.jumlah_bayar) || 0)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {p.status === 'pending' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-2xs font-extrabold uppercase bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                            <Clock size={12} /> Menunggu Verifikasi
                          </span>
                        ) : p.status === 'rejected' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-2xs font-extrabold uppercase bg-rose-100 text-rose-800 inline-flex items-center gap-1" title={p.catatan || 'Ditolak keuangan'}>
                            <X size={12} /> Ditolak
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-2xs font-extrabold uppercase bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                            <CheckCircle2 size={12} /> {p.status || 'SUCCESS'}
                          </span>
                        )}
                        {p.unit_kas_nama && (
                          <span className="block text-2xs text-slate-400 mt-1">via {p.unit_kas_nama}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex flex-col items-end gap-2">
                          {p.status === 'success' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(p)}
                              className="btn btn-secondary btn-sm font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Printer size={14} /> Cetak Kuitansi
                            </button>
                          ) : p.bukti_bayar_url ? (
                            <button
                              type="button"
                              onClick={() => window.open(p.bukti_bayar_url, '_blank')}
                              className="btn btn-outline btn-sm font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileText size={14} /> Lihat Bukti
                            </button>
                          ) : null}
                          {(() => {
                            const match = paymentMatchOptions?.pembayaran.find((item) => item.id === p.id);
                            if (!match) return null;
                            if (match.status_pencocokan === 'pending') {
                              return <span className="text-2xs font-bold text-amber-700">Menunggu persetujuan</span>;
                            }
                            if (match.status_pencocokan === 'approved') {
                              return <span className="text-2xs font-bold text-emerald-700">Sudah dicocokkan</span>;
                            }
                            if (match.is_eligible) {
                              return (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="font-bold text-2xs"
                                  onClick={() => openPaymentMatch(match)}
                                >
                                  Cocokkan tagihan
                                </Button>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={!!selectedLegacyPayment}
        onClose={() => !submittingPaymentMatch && setSelectedLegacyPayment(null)}
        title="Usulkan Pencocokan Pembayaran"
        size="lg"
      >
        {selectedLegacyPayment && (
          <form onSubmit={submitPaymentMatch} noValidate className="space-y-4">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-xs">
              <p className="font-bold text-indigo-950">
                Transaksi {selectedLegacyPayment.kode_transaksi}
              </p>
              <p className="mt-1 text-indigo-900">
                Tagihan asal {selectedLegacyPayment.tagihan_asal.nomor_tagihan} · {selectedLegacyPayment.waktu_bayar ? formatDateTime(selectedLegacyPayment.waktu_bayar) : '-'} ·{' '}
                <strong>{formatRupiah(selectedLegacyPayment.jumlah_bayar)}</strong>
              </p>
              <div className="mt-2 rounded-lg bg-white/80 border border-indigo-100 p-2.5 text-indigo-950 space-y-1">
                <p className="font-bold">Info Pembayaran Sebelumnya:</p>
                {selectedLegacyPayment.tagihan_asal.details && selectedLegacyPayment.tagihan_asal.details.length > 0 ? (
                  <ul className="space-y-0.5">
                    {selectedLegacyPayment.tagihan_asal.details.map((d) => (
                      <li key={d.id}>
                        • <span className="font-semibold">{d.keterangan || d.nama_biaya}</span> ({formatRupiah(d.terbayar)})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{selectedLegacyPayment.rincian_pembayaran || selectedLegacyPayment.catatan_bersih || 'Belum ada rincian komponen.'}</p>
                )}
                {selectedLegacyPayment.catatan_bersih && selectedLegacyPayment.tagihan_asal.details && selectedLegacyPayment.tagihan_asal.details.length > 0 && (
                  <p className="text-2xs text-indigo-700 italic">Catatan: {selectedLegacyPayment.catatan_bersih}</p>
                )}
              </div>
              <p className="mt-2 text-indigo-800">
                Usulan akan diperiksa Admin Keuangan. Pembayaran dan tagihan tidak berubah sebelum disetujui.
              </p>
            </div>

            {paymentMatchTargetOptions.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Pilih Komponen Tagihan Tujuan *</span>
                  <span className={totalSelectedMatchSisa + 0.01 >= selectedLegacyPayment.jumlah_bayar ? 'text-emerald-700' : 'text-amber-700'}>
                    Terpilih: {formatRupiah(totalSelectedMatchSisa)} / {formatRupiah(selectedLegacyPayment.jumlah_bayar)}
                  </span>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {paymentMatchTargetOptions.map((opt) => {
                    const checked = selectedMatchKeys.includes(opt.key);
                    return (
                      <label
                        key={opt.key}
                        className={`flex items-center justify-between gap-3 px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                          checked ? 'bg-primary-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Checkbox
                            checked={checked}
                            onChange={(e) => {
                              setSelectedMatchKeys((prev) =>
                                e.target.checked ? [...prev, opt.key] : prev.filter((k) => k !== opt.key)
                              );
                            }}
                          />
                          <span className="font-medium text-slate-800">{opt.label}</span>
                        </span>
                        <span className="font-semibold text-slate-700 whitespace-nowrap">
                          {formatRupiah(opt.sisa)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Belum ada komponen tagihan yang belum lunas. Silakan buat tagihan dari tab Pilih Komponen &amp; Buat Tagihan terlebih dahulu.
              </p>
            )}

            <Textarea
              label="Alasan pengajuan *"
              required
              rows={4}
              placeholder="Jelaskan mengapa pembayaran ini perlu dipasangkan ke tagihan tersebut."
              {...registerPaymentMatch('alasan')}
              error={paymentMatchErrors.alasan?.message}
            />

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedLegacyPayment(null)}
                disabled={submittingPaymentMatch}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submittingPaymentMatch}
                disabled={
                  paymentMatchTargetOptions.length === 0 ||
                  selectedMatchKeys.length === 0 ||
                  totalSelectedMatchSisa + 0.01 < selectedLegacyPayment.jumlah_bayar
                }
              >
                Kirim Usulan
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* ── MODAL PEMBAYARAN MULTI-CHANNEL XENDIT ─────────────────────────────── */}
      <XenditStudentPaymentModal
        isOpen={showPayModal}
        onClose={() => setShowPayModal(false)}
        selectedBills={selectedBills}
        totalAmount={selectedTotalSisa}
        studentNim={studentProfile.nim}
        studentName={studentProfile.nama}
        channels={paymentChannels}
        onConfirmPayment={handleProcessPayment}
        onPrintInvoice={(bankCode) => {
          if (selectedBills.length === 1) {
            handleOpenInvoice(selectedBills[0].id, bankCode);
          } else {
            handleOpenInvoice(undefined, bankCode);
          }
        }}
        isProcessing={processingPay}
        manualAccounts={manualAccounts}
        onManualComplete={async () => {
          setShowPayModal(false);
          await fetchStudentData();
        }}
      />

      {/* ── MODAL INVOICE RESMI (SINGLE / GABUNGAN) ─────────────────────────────── */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto print:fixed print:inset-0 print:z-[9999] print:bg-white print:p-0 print:overflow-visible print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 print:max-w-none print:max-h-none print:overflow-visible print:rounded-none print:shadow-none print:p-0">
            <div className="flex items-center justify-between border-b pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <span className="badge badge-purple font-bold">Surat Tagihan Resmi (Invoice)</span>
                <span className="text-xs text-slate-500 font-mono">{selectedInvoice.invoice_number}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-primary btn-sm flex items-center gap-1.5 text-xs font-bold"
                >
                  <Printer size={15} /> Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="btn btn-ghost btn-sm"
                >
                  ✕ Tutup
                </button>
              </div>
            </div>

            {/* DOKUMEN CETAK INVOICE RESMI */}
            <div className="printable-document p-6 sm:p-8 border border-slate-300 rounded-xl bg-white space-y-6 text-slate-900 leading-relaxed">
              {/* Kop Invoice */}
              <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
                <div className="flex items-start gap-3">
                  {logoUrl && (
                    <img src={logoUrl} alt={namaKampus} className="w-11 h-11 object-contain shrink-0" />
                  )}
                  <div>
                    <h3 className="font-extrabold text-base tracking-wider uppercase text-slate-900">{namaKampus}</h3>
                    <h4 className="font-bold text-xs text-slate-700 uppercase">DIREKTORAT KEUANGAN & AKUNTANSI (SIKEU)</h4>
                    <p className="text-[10px] text-slate-600">Jl. Kampus Terpadu No. 1 • Telp: (021) 789-0123 • Email: sikeu@campus.ac.id</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-extrabold text-indigo-900 uppercase tracking-widest font-mono">INVOICE</div>
                  <div className="text-xs font-mono font-bold text-slate-700">{selectedInvoice.invoice_number}</div>
                  <div className="text-[10px] text-slate-500">Tgl Terbit: {selectedInvoice.tanggal_terbit}</div>
                </div>
              </div>

              {/* Data Mahasiswa & VA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold text-slate-400 uppercase">Ditujukan Kepada:</div>
                  <div className="font-extrabold text-slate-900 text-sm">{selectedInvoice.mahasiswa?.nama}</div>
                  <div>NIM: <strong className="font-mono">{selectedInvoice.mahasiswa?.nim}</strong></div>
                  <div>Program Studi: {selectedInvoice.mahasiswa?.prodi} (Angkatan {selectedInvoice.mahasiswa?.angkatan})</div>
                  <div className="text-2xs text-primary-800 font-bold bg-primary-50 px-2 py-0.5 rounded inline-block mt-1">
                    Periode: {selectedInvoice.periode || 'Semester Berjalan'}
                  </div>
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-extrabold text-slate-700 uppercase flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <QrCode size={13} className="text-primary-600" /> Nomor Virtual Account:
                    </span>
                    <span className="text-2xs bg-primary-50 text-primary-700 font-bold px-1.5 py-0.5 rounded">
                      {selectedInvoice.virtual_account?.bank_kode || 'BSN'}
                    </span>
                  </div>
                  <div className="font-mono text-base font-extrabold text-primary-900 tracking-wider">
                    {selectedInvoice.virtual_account?.va_number || '-'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-600">
                    {selectedInvoice.virtual_account?.bank || (selectedInvoice.virtual_account?.va_number ? 'Bank BNI (Virtual Account)' : 'Belum Diterbitkan')}
                  </div>
                  <div className="text-[10px] text-rose-600 font-semibold">
                    Jatuh Tempo: {selectedInvoice.jatuh_tempo || selectedInvoice.virtual_account?.expired_at || '-'}
                  </div>
                </div>
              </div>

              {/* Rincian Items */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-900 uppercase">Rincian Komponen Biaya Pendidikan:</div>
                <div className="overflow-x-auto -mx-1 px-1 print:overflow-visible">
                <table className="w-full min-w-[540px] text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase border-y border-slate-300">
                    <tr>
                      <th className="py-2.5 px-3">Komponen Biaya</th>
                      <th className="py-2.5 px-3 text-right">Tarif</th>
                      <th className="py-2.5 px-3 text-right">Beasiswa / Diskon</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Array.isArray(selectedInvoice.items) && selectedInvoice.items.map((item: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-medium">
                          {item.deskripsi || item.nama_biaya}
                          {item.tagihan_nomor && (
                            <span className="text-2xs text-slate-400 block font-mono">Ref: {item.tagihan_nomor}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatRupiah(item.nominal)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">-{formatRupiah(item.potongan)}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">{formatRupiah(item.nominal_bersih)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>

              {/* Total Summary */}
              <div className="flex sm:justify-end pt-2">
                <div className="w-full sm:w-80 space-y-1.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span>Total Tagihan:</span>
                    <span className="font-mono font-bold whitespace-nowrap">{formatRupiah(selectedInvoice.ringkasan?.subtotal || 0)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-emerald-700">
                    <span>Total Beasiswa/Potongan:</span>
                    <span className="font-mono font-bold whitespace-nowrap">-{formatRupiah(selectedInvoice.ringkasan?.potongan || 0)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-indigo-700">
                    <span>Telah Dibayar:</span>
                    <span className="font-mono font-bold whitespace-nowrap">{formatRupiah(selectedInvoice.ringkasan?.total_dibayar || 0)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm sm:text-base font-extrabold border-t border-slate-300 pt-2 text-rose-700">
                    <span>Sisa Harus Dibayar:</span>
                    <span className="font-mono whitespace-nowrap">{formatRupiah(selectedInvoice.ringkasan?.sisa_tagihan || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Footer & Signature */}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t text-xs">
                <div className="text-[10px] text-slate-500 space-y-1">
                  <p><strong>Catatan Penting:</strong></p>
                  <p>1. Pembayaran otomatis tercatat lunas dalam sistem secara realtime setelah transfer.</p>
                  <p>2. Jika mengalami kendala transfer, hubungi Bagian Keuangan Kampus.</p>
                </div>
                <div className="text-right space-y-12">
                  <div className="text-[11px] text-slate-600">Direktorat Keuangan & Akuntansi</div>
                  <div className="font-bold underline text-slate-900">Bagian Kasir & Penagihan SIKEU</div>
                </div>
              </div>

              <div className="pt-2 text-[9px] text-slate-400 font-mono text-center border-t border-dashed">
                DOKUMEN SURAT TAGIHAN RESMI DIKELUARKAN OTOMATIS OLEH SISTEM SIKEU INTEGRATED CAMPUS
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KUITANSI PEMBAYARAN RESMI ─────────────────────────────────────── */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto print:fixed print:inset-0 print:z-[9999] print:bg-white print:p-0 print:overflow-visible print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 print:max-w-none print:max-h-none print:overflow-visible print:rounded-none print:shadow-none print:p-0">
            <div className="flex items-center justify-between border-b pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <span className="badge badge-green font-bold">Kuitansi Pembayaran Lunas</span>
                <span className="text-xs text-slate-500 font-mono">{selectedReceipt.kode_transaksi}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-primary btn-sm flex items-center gap-1.5 text-xs font-bold"
                >
                  <Printer size={15} /> Cetak Kuitansi
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="btn btn-ghost btn-sm"
                >
                  ✕ Tutup
                </button>
              </div>
            </div>

            {/* DOKUMEN CETAK KUITANSI RESMI */}
            <div className="printable-document">
              <div className="p-6 sm:p-8 border-2 border-slate-900 rounded-xl bg-white space-y-5 text-slate-900 relative overflow-hidden print:border-2 print:border-slate-900 print:rounded-lg print:p-6">
              {/* Watermark Lunas */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-10 rotate-[-25deg]">
                <span className="text-7xl font-black text-emerald-800 uppercase tracking-widest border-8 border-emerald-800 px-8 py-4 rounded-3xl">
                  L U N A S
                </span>
              </div>

              {/* Kop Kuitansi */}
              <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
                <div className="flex items-start gap-3">
                  {logoUrl && (
                    <img src={logoUrl} alt={namaKampus} className="w-11 h-11 object-contain shrink-0" />
                  )}
                  <div>
                    <h3 className="font-extrabold text-base uppercase text-slate-900">{namaKampus}</h3>
                    <h4 className="font-bold text-xs text-slate-700 uppercase">KUITANSI PEMBAYARAN BIAYA PENDIDIKAN</h4>
                    <p className="text-[10px] text-slate-600">Jl. Kampus Terpadu No. 1 • Telp: (021) 789-0123</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono font-bold text-slate-900">{selectedReceipt.nomor_kuitansi}</div>
                  <div className="text-[10px] text-slate-500">Tgl: {selectedReceipt.tanggal_bayar}</div>
                  <span className="badge badge-green font-extrabold text-[10px] mt-1 inline-block">STATUS: LUNAS</span>
                </div>
              </div>

              {/* Isi Kuitansi */}
              <div className="space-y-3 text-xs relative z-10">
                <div className="grid grid-cols-12 gap-2 py-1 border-b border-slate-200">
                  <span className="col-span-4 text-slate-500 font-semibold">Telah Terima Dari:</span>
                  <span className="col-span-8 font-extrabold text-slate-900 text-sm">
                    {selectedReceipt.mahasiswa?.nama} <span className="font-mono text-xs font-normal text-slate-600">({selectedReceipt.mahasiswa?.nim})</span>
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2 py-1 border-b border-slate-200">
                  <span className="col-span-4 text-slate-500 font-semibold">Program Studi / Angkatan:</span>
                  <span className="col-span-8 font-bold text-slate-800">
                    {selectedReceipt.mahasiswa?.prodi} (Angkatan {selectedReceipt.mahasiswa?.angkatan})
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-200 bg-slate-50 p-2.5 rounded-lg print:border print:border-slate-300">
                  <span className="col-span-4 text-slate-500 font-semibold">Uang Sejumlah:</span>
                  <span className="col-span-8 font-serif italic font-bold text-slate-900 text-sm">
                    &quot;{selectedReceipt.terbilang}&quot;
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2 py-1 border-b border-slate-200">
                  <span className="col-span-4 text-slate-500 font-semibold">Untuk Pembayaran:</span>
                  <span className="col-span-8 font-semibold text-slate-800">
                    {selectedReceipt.periode_label} — {selectedReceipt.rincian_pembayaran || selectedReceipt.catatan}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2 py-1 border-b border-slate-200">
                  <span className="col-span-4 text-slate-500 font-semibold">Metode & Transaksi:</span>
                  <span className="col-span-8 font-mono text-xs text-slate-700">
                    Channel: <strong>{selectedReceipt.channel_bayar}</strong> • Ref: <strong>{selectedReceipt.kode_transaksi}</strong>
                  </span>
                </div>
              </div>

              {/* Total Box & Signature + QR Verifikasi */}
              <div className="grid grid-cols-2 items-end pt-3 gap-4">
                <div className="bg-slate-900 text-white p-3.5 rounded-xl inline-block print:bg-slate-100 print:text-slate-900 print:border-2 print:border-slate-900">
                  <div className="text-[10px] text-slate-300 font-bold uppercase tracking-wider print:text-slate-600">Jumlah Terbayar (IDR):</div>
                  <div className="font-mono text-xl font-black text-amber-300 mt-0.5 print:text-slate-900">
                    {formatRupiah(selectedReceipt.jumlah_bayar)}
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-2xs font-bold text-slate-600 mb-1.5">Tanda Tangan Digital & Verifikasi:</p>
                  {receiptQrUrl ? (
                    <div className="flex flex-col items-end">
                      <img src={receiptQrUrl} alt="QR Code Verifikasi" className="w-20 h-20 rounded shadow-2xs border border-slate-200" />
                      <span className="text-[9px] font-mono text-slate-400 mt-1">Scan QR verifikasi keaslian</span>
                    </div>
                  ) : null}
                  <div className="mt-2 border-t border-slate-800 font-bold text-slate-900 pt-1 text-xs">
                    Petugas Keuangan SIKEU
                  </div>
                  <div className="text-[10px] text-slate-600">Kasir / Bagian Keuangan Kampus</div>
                </div>
              </div>

              <div className="pt-2 text-[9px] text-slate-400 font-mono text-center border-t border-dashed">
                BUKTI PEMBAYARAN SAH KEUANGAN MAHASISWA UNIVERSITAS TERINTEGRASI
              </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SLIDE-OUT FILTER DRAWER DI KANAN (table-filter-ui-standard) ───────── */}
      <Drawer
        open={showFilterDrawer}
        onClose={() => setShowFilterDrawer(false)}
        title="Filter & Pencarian Tagihan"
        width="400px"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="outline"
              size="sm"
              icon={<RotateCcw size={14} />}
              onClick={handleResetFilter}
            >
              Reset Filter
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowFilterDrawer(false)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Filter size={14} />}
                onClick={handleApplyFilter}
              >
                Terapkan
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          {/* 1. Pencarian Teks */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Kata Kunci Pencarian
            </label>
            <Input
              placeholder="Cari No. Invoice / Biaya (misal: UKT)..."
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              prefixIcon={<Search size={15} className="text-slate-400" />}
            />
            <p className="text-2xs text-slate-400">
              Mencakup nomor invoice, deskripsi komponen, atau catatan tagihan.
            </p>
          </div>

          {/* 2. Filter Semester */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Semester Perkuliahan
            </label>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary-500 focus:outline-none transition"
            >
              <option value="ALL">Semua Semester ({bills.length} Tagihan)</option>
              {availableSemesters.map((s) => {
                const count = bills.filter((b) => b.semester === s.semester || b.periode_label?.includes(`Semester ${s.semester}`)).length;
                return (
                  <option key={s.semester} value={s.semester.toString()}>
                    Semester {s.semester} ({count} Tagihan)
                  </option>
                );
              })}
            </select>
          </div>

          {/* 3. Filter Status Tagihan */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Status Pembayaran
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary-500 focus:outline-none transition"
            >
              <option value="ALL">Semua Status Belum Lunas</option>
              <option value="belum_bayar">Belum Bayar (Aktif)</option>
              <option value="sebagian">Sebagian (Cicilan)</option>
              <option value="dispensasi">Dispensasi Disetujui</option>
            </select>
          </div>

          {/* Ringkasan Filter Info */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5">
            <div className="text-2xs font-bold text-slate-500 uppercase tracking-wider">
              Statistik Mahasiswa:
            </div>
            <div className="text-xs text-slate-700 font-semibold">
              {studentProfile.nama} ({studentProfile.nim})
            </div>
            <div className="text-2xs text-slate-500">
              Total tagihan berjalan belum lunas: <strong>{bills.length} tagihan</strong>. Riwayat yang sudah dibayar dapat dilihat pada tab <em>Riwayat Pembayaran</em>.
            </div>
          </div>
        </div>
      </Drawer>

      {/* Confirmation Modal: Batalkan Invoice Mandiri */}
      <ConfirmDialog
        isOpen={Boolean(cancelTargetBill)}
        onClose={() => !cancellingBill && setCancelTargetBill(null)}
        onConfirm={async () => {
          if (!cancelTargetBill) return;
          setCancellingBill(true);
          try {
            const res = await sikeuService.cancelTagihanMandiri(cancelTargetBill.id);
            toast.success(res.message || 'Invoice mandiri berhasil dibatalkan.');
            setCancelTargetBill(null);
            await fetchStudentData();
          } catch (err: any) {
            toast.error(err?.response?.data?.message || 'Gagal membatalkan invoice mandiri');
          } finally {
            setCancellingBill(false);
          }
        }}
        title="Batalkan Invoice Mandiri?"
        message={
          cancelTargetBill
            ? `Invoice ${cancelTargetBill.nomor_tagihan} senilai ${formatRupiah(cancelTargetBill.sisa_bayar)} akan dibatalkan. Semua komponen biaya pada invoice ini akan otomatis tersedia kembali di tab Pilih Komponen.`
            : ''
        }
        confirmText={cancellingBill ? 'Membatalkan...' : 'Ya, Batalkan Invoice'}
        cancelText="Tutup"
        variant="danger"
        isLoading={cancellingBill}
      />
    </div>
  );
}
