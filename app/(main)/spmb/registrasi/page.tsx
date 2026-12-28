'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller, type FieldErrors } from 'react-hook-form';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';

import {
  MapPin,
  User,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Users,
  CheckSquare,
  Sparkles,
  Info,
  Edit3,
  Edit2,
  Copy,
  Loader2,
  Building,
  GraduationCap,
  Calendar,
  AlertTriangle,
  ExternalLink,
  Clock,
  UploadCloud,
  FileCheck,
  Camera,
  FileText,
  Award,
  FileSpreadsheet,
  Gift,
  Tag,
  XCircle,
  Search,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useProdiTersedia } from '@/hooks/useProdiTersedia';
import { spmbService, PendaftaranCalonMhs, PendaftaranBerkas } from '@/services/spmb.service';
import { spmbPaymentService } from '@/services/spmb-payment.service';
import { openMidtransSnap } from '@/lib/spmb/midtrans-snap';
import { useSpmbStore } from '@/store/spmbStore';
import { useUiStore } from '@/store/uiStore';
import api from '@/lib/axios';
import type { BiayaBebanItem, SpmbKodeDiskonPreview } from '@/types/spmb.types';
import { isIndonesiaCountry, validateApplicantIdentity } from '@/lib/spmb/applicant-identity';
import { ASAL_LULUSAN_OPTIONS, AGAMA_OPTIONS, INFO_DAFTAR_OPTIONS, normalizeInfoDaftar, PEKERJAAN_OPTIONS, PENGHASILAN_OPTIONS, STATUS_SIPIL_OPTIONS } from '@/lib/spmb/registration-options';
import { spmbReferenceService } from '@/services/spmb-reference.service';
import { SpmbResidenceFields } from '@/components/spmb/SpmbResidenceFields';


const spmbRegistrasiSchema = z.object({
  jalur_id: z.string().min(1, 'Jalur Pendaftaran wajib dipilih'),
  gelombang_id: z.string().min(1, 'Gelombang Penerimaan wajib dipilih'),
  program_studi_id: z.string().min(1, 'Program Studi Utama wajib dipilih'),
  program_studi_pilihan2_id: z.string().optional(),
  kode_diskon: z.string().max(50, 'Kode diskon maksimal 50 karakter').optional(),
  info_daftar: z.string().min(1, 'Info pendaftaran wajib dipilih'),
  ket_info_daftar: z.string().min(1, 'Keterangan info pendaftaran wajib diisi'),
  
  nama_lengkap: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
  nik: z.string().optional(),
  kewarganegaraan_id: z.string().min(1, 'Kewarganegaraan wajib dipilih.'),
  nomor_paspor: z.string().optional(),
  negara_penerbit_paspor: z.string().optional(),
  negara_kewarganegaraan: z.string().optional(),
  kode_negara_kewarganegaraan: z.string().optional(),
  tempat_lahir: z.string().min(2, 'Tempat lahir wajib diisi'),
  tanggal_lahir: z.string().min(1, 'Tanggal lahir wajib diisi'),
  jenis_kelamin: z.string().min(1, 'Jenis kelamin wajib dipilih'),
  status_sipil: z.string().min(1, 'Status sipil wajib dipilih').refine((value): boolean => value === 'menikah' || value === 'belum_menikah', 'Status sipil tidak valid.'),
  agama: z.string().optional(),
  kewarganegaraan: z.string().min(1, 'Kewarganegaraan wajib dipilih.'),
  
  no_hp: z.string().min(10, 'Nomor HP minimal 10 digit').regex(/^[0-9\-\+\s]+$/, 'Format nomor HP tidak valid'),
  provinsi: z.string().optional(),
  kota_kabupaten: z.string().optional(),
  kecamatan: z.string().optional(),
  kode_pos: z.string().optional(),
  negara_domisili: z.string().optional(),
  alamat: z.string().min(5, 'Alamat rumah lengkap minimal 5 karakter'),
  
  asal_lulusan: z.string().min(1, 'Asal lulusan wajib dipilih'),
  asal_sekolah: z.string().optional(),
  alamat_sekolah: z.string().optional(),
  jurusan_sekolah: z.string().optional(),
  tahun_lulus: z.string().optional(),

  asal_pt: z.string().optional(),
  jenis_pt: z.string().optional(),
  alamat_pt: z.string().optional(),
  jenjang_pt: z.string().optional(),
  progdi_pt: z.string().optional(),
  ipk_pt: z.string().optional(),
  nim_pt: z.string().optional(),
  tahun_lulus_pt: z.string().optional(),
  
  alamat_ortu: z.string().min(5, 'Alamat orang tua wajib diisi'),
  nama_ayah: z.string().min(2, 'Nama ayah kandung wajib diisi'),
  pekerjaan_ayah: z.string().optional(),
  telepon_ayah: z.string().optional(),
  penghasilan_ayah: z.string().optional(),
  nama_ibu: z.string().min(2, 'Nama ibu kandung wajib diisi'),
  pekerjaan_ibu: z.string().optional(),
  telepon_ibu: z.string().optional(),
  penghasilan_ibu: z.string().optional(),
  nama_wali: z.string().optional(),
  telepon_wali: z.string().optional(),
  pekerjaan_wali: z.string().optional(),
  penghasilan_wali: z.string().optional(),
  used_referral_code: z
    .string()
    .optional()
    .refine((val) => !val || /^REF-[A-Z0-9]{6}$/i.test(val.trim()), {
      message: 'Format kode referral tidak valid (contoh: REF-A1B2C3)',
    }),
  }).superRefine((values, context) => {
    const identityErrors = validateApplicantIdentity({
      nationalityCode: values.kewarganegaraan,
      nik: values.nik || '',
      passportNumber: values.nomor_paspor || '',
      passportIssuingCountry: values.negara_penerbit_paspor || '',
      citizenshipCountry: values.negara_kewarganegaraan || '',
      citizenshipCountryCode: values.kode_negara_kewarganegaraan || '',
      residenceCountry: values.kewarganegaraan === 'WNA' ? 'WNA' : (values.negara_domisili || ''),
      address: values.alamat,
      province: values.provinsi || '',
      city: values.kota_kabupaten || '',
      district: values.kecamatan || '',
    });
    for (const [path, message] of Object.entries(identityErrors)) {
      context.addIssue({ code: 'custom', path: [path], message });
    }
  });

type SpmbFormValues = z.infer<typeof spmbRegistrasiSchema>;

const STEPS = [
  { id: 1, title: 'Jalur Masuk', short: 'Jalur', icon: MapPin },
  { id: 2, title: 'Biodata Diri', short: 'Biodata', icon: User },
  { id: 3, title: 'Data Kontak', short: 'Kontak', icon: MapPin },
  { id: 4, title: 'Akademik', short: 'Sekolah', icon: BookOpen },
  { id: 5, title: 'Data Ortu', short: 'Ortu', icon: Users },
  { id: 6, title: 'Konfirmasi', short: 'Review', icon: CheckSquare },
];

// Letak dan nama kolom, untuk memberi tahu pendaftar saat pengiriman tertahan validasi.
const FIELD_LOCATIONS: Partial<Record<keyof SpmbFormValues, { step: number; label: string }>> = {
  jalur_id: { step: 1, label: 'Jalur Pendaftaran' },
  gelombang_id: { step: 1, label: 'Gelombang Penerimaan' },
  program_studi_id: { step: 1, label: 'Program Studi' },
  used_referral_code: { step: 1, label: 'Kode Referral' },
  nama_lengkap: { step: 2, label: 'Nama Lengkap' },
  nik: { step: 2, label: 'NIK' },
  kewarganegaraan_id: { step: 2, label: 'Kewarganegaraan' },
  kewarganegaraan: { step: 2, label: 'Kewarganegaraan' },
  nomor_paspor: { step: 2, label: 'Nomor Paspor' },
  negara_penerbit_paspor: { step: 2, label: 'Negara Penerbit Paspor' },
  negara_kewarganegaraan: { step: 2, label: 'Negara Kewarganegaraan' },
  kode_negara_kewarganegaraan: { step: 2, label: 'Kode Negara' },
  tempat_lahir: { step: 2, label: 'Tempat Lahir' },
  tanggal_lahir: { step: 2, label: 'Tanggal Lahir' },
  jenis_kelamin: { step: 2, label: 'Jenis Kelamin' },
  status_sipil: { step: 2, label: 'Status Sipil' },
  no_hp: { step: 3, label: 'Nomor HP' },
  negara_domisili: { step: 3, label: 'Negara Domisili' },
  alamat: { step: 3, label: 'Alamat' },
  provinsi: { step: 3, label: 'Provinsi' },
  kota_kabupaten: { step: 3, label: 'Kota/Kabupaten' },
  kecamatan: { step: 3, label: 'Kecamatan' },
  asal_lulusan: { step: 4, label: 'Asal Lulusan' },
  nama_ayah: { step: 5, label: 'Nama Ayah' },
  nama_ibu: { step: 5, label: 'Nama Ibu' },
  alamat_ortu: { step: 5, label: 'Alamat Orang Tua' },
  info_daftar: { step: 5, label: 'Info Pendaftaran' },
  ket_info_daftar: { step: 5, label: 'Keterangan Info Pendaftaran' },
  kode_diskon: { step: 6, label: 'Kode Diskon' },
};

// Pilihan tetap (bukan entitas DB) — nilai harus selaras dengan enum/kolom backend.
const JENIS_PT_OPTIONS: SelectOption[] = [
  { value: 'negeri', label: 'Negeri' },
  { value: 'swasta', label: 'Swasta' },
  { value: 'kedinasan', label: 'Kedinasan' },
];

const JENJANG_PT_OPTIONS: SelectOption[] = [
  { value: 'd3', label: 'Diploma 3 (D3)' },
  { value: 'd4', label: 'Diploma 4 (D4)' },
  { value: 's1', label: 'Sarjana (S1)' },
  { value: 's2', label: 'Magister (S2)' },
  { value: 's3', label: 'Doktor (S3)' },
];

interface DokumenItemConfig {
  id?: number;
  key: string;
  label: string;
  required: boolean;
  hint: string;
  icon: any;
}

interface TagihanTerbit {
  biaya_admin_termasuk?: number;
  tagihan: {
    tipe_referensi?: string | null;
    total_tagihan?: number | string;
    total_denda?: number | string;
    total_potongan?: number | string;
    payment_gateway_name?: string | null;
    h2h_admin_fee?: number | string | null;
  };
}

interface NationalityOption {
  value: string;
  label: string;
  code: string;
}

const DEFAULT_FALLBACK_DOCUMENTS: DokumenItemConfig[] = [
  { key: 'ktp', label: 'KTP / Kartu Identitas', required: true, hint: 'Format PDF/JPG/PNG, NIK terlihat jelas, maks 5MB', icon: CreditCard },
  { key: 'kk', label: 'Kartu Keluarga (KK)', required: true, hint: 'Format PDF/JPG/PNG, lembar KK asli/legalisir, maks 5MB', icon: FileText },
  { key: 'pas_foto', label: 'Pas Foto Resmi (3x4)', required: true, hint: 'Format PDF/JPG/PNG, latar merah/biru, maks 5MB', icon: Camera },
  { key: 'ijazah', label: 'Ijazah / SKL', required: true, hint: 'Format PDF/JPG/PNG, lembar nilai & stempel, maks 5MB', icon: Award },
  { key: 'rapor', label: 'Transkrip Nilai / Rapor Semester 1-5', required: false, hint: 'Format PDF/JPG/PNG, gabungan halaman nilai rapor, maks 5MB', icon: FileSpreadsheet },
];

function getFallbackDocuments(isWna: boolean): DokumenItemConfig[] {
  if (!isWna) return DEFAULT_FALLBACK_DOCUMENTS;
  return [
    { key: 'paspor', label: 'Paspor', required: true, hint: 'Halaman identitas paspor yang masih berlaku, maks 5MB', icon: CreditCard },
    ...DEFAULT_FALLBACK_DOCUMENTS.filter((document) => document.key !== 'ktp' && document.key !== 'kk'),
  ];
}

function getDokumenConfigFromRequirement(req: any): DokumenItemConfig {
  const key = req.jenis_dokumen || String(req.id);
  const label = req.label || req.nama_dokumen || 'Dokumen';
  const required = Boolean(req.wajib ?? req.is_wajib ?? true);

  const lowerKey = (key + ' ' + label).toLowerCase();
  let icon = FileText;
  let defaultHint = 'Format PDF/JPG/PNG, Maks 5MB';

  if (lowerKey.includes('foto') || lowerKey.includes('photo')) {
    icon = Camera;
    defaultHint = 'Format PDF/JPG/PNG, latar merah/biru, maks 5MB';
  } else if (lowerKey.includes('ktp') || lowerKey.includes('identitas') || lowerKey.includes('kartu pelajar')) {
    icon = CreditCard;
    defaultHint = 'Format PDF/JPG/PNG, NIK terlihat jelas, maks 5MB';
  } else if (lowerKey.includes('kk') || lowerKey.includes('keluarga')) {
    icon = FileText;
    defaultHint = 'Format PDF/JPG/PNG, lembar KK asli/legalisir, maks 5MB';
  } else if (lowerKey.includes('ijazah') || lowerKey.includes('skl') || lowerKey.includes('lulus')) {
    icon = Award;
    defaultHint = 'Format PDF/JPG/PNG, lembar nilai & stempel, maks 5MB';
  } else if (lowerKey.includes('rapor') || lowerKey.includes('transkrip') || lowerKey.includes('nilai')) {
    icon = FileSpreadsheet;
    defaultHint = 'Format PDF/JPG/PNG, gabungan halaman nilai rapor, maks 5MB';
  } else if (lowerKey.includes('prestasi') || lowerKey.includes('sertifikat') || lowerKey.includes('piagam')) {
    icon = Award;
    defaultHint = 'Format PDF/JPG/PNG, piagam kejuaraan/sertifikat resmi, maks 5MB';
  }

  return {
    id: req.id,
    key,
    label,
    required,
    hint: req.deskripsi || defaultHint,
    icon,
  };
}

function DokumenUploadPanel({
  documents = [],
  loading = false,
  uploadedBerkas = {},
  onUpload,
  uploadingState = {}
}: {
  documents?: DokumenItemConfig[];
  loading?: boolean;
  uploadedBerkas?: Record<string, any>;
  onUpload: (jenisBerkas: string, file: File, requirementId?: number) => void;
  uploadingState?: Record<string, boolean>;
}) {
  const safeUploaded = uploadedBerkas || {};
  const safeUploading = uploadingState || {};
  const displayDocs = documents;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0 shadow-xs">
          <UploadCloud size={22} />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 text-base">Unggah Berkas &amp; Dokumen Pendaftaran</h3>
          <p className="text-xs text-slate-500">Opsional, pendaftaran tetap dapat dikirim tanpa berkas (Format: PDF, JPG, PNG, Maks 5MB per file).</p>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center justify-center gap-3">
          <Loader2 size={24} className="animate-spin text-primary-600" />
          <p className="text-xs font-semibold text-slate-600">Memuat daftar syarat dokumen untuk jalur ini...</p>
        </div>
      ) : displayDocs.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100">
          <FileText size={32} className="mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-bold text-slate-700">Tidak ada syarat berkas khusus</p>
          <p className="text-xs text-slate-500 mt-1">Jalur pendaftaran ini tidak memerlukan unggah berkas khusus. Anda dapat melanjutkan ke langkah berikutnya.</p>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {displayDocs.map((doc) => {
            const IconComp = doc.icon;
            const berkas = safeUploaded[doc.key] || (doc.id ? safeUploaded[`req_${doc.id}`] : undefined);
            const isUploading = Boolean(safeUploading[doc.key]);
            const isUploaded = Boolean(berkas?.file_path || berkas?.file_url);

            return (
              <div
                key={doc.key + '_' + (doc.id || '')}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isUploaded
                    ? 'bg-emerald-50/40 border-emerald-200/90 hover:border-emerald-300'
                    : 'bg-slate-50/70 border-slate-200/90 hover:border-primary-300'
                }`}
              >
                {/* Document Info Left */}
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isUploaded ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200/80 text-slate-600'
                  }`}>
                    <IconComp size={20} />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                        {doc.label}
                      </h4>
                      <span className="text-2xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                        Opsional
                      </span>
                      {isUploaded ? (
                        <span className="text-2xs font-extrabold text-emerald-700 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                          ✓ Terunggah
                        </span>
                      ) : (
                        <span className="text-2xs font-semibold text-slate-500 bg-slate-200/70 px-2.5 py-0.5 rounded-full">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-medium">{doc.hint}</p>
                  </div>
                </div>

                {/* Document Action Right */}
                <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  {isUploaded && (
                    <a
                      href={berkas.file_url || (berkas.file_path ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/storage/${berkas.file_path.replace(/^public\//, '')}` : '#')}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-white border border-emerald-200 px-3 py-2 rounded-xl shadow-2xs transition-colors"
                    >
                      <FileCheck size={15} /> Lihat File
                    </a>
                  )}

                  <label className={`inline-flex items-center gap-1.5 cursor-pointer px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
                    isUploading
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : isUploaded
                      ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                      : 'bg-primary-600 text-white hover:bg-primary-700'
                  }`}>
                    {isUploading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Mengunggah...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud size={15} />
                        <span>{isUploaded ? 'Ganti File' : 'Unggah File'}</span>
                      </>
                    )}
                    <Input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      disabled={isUploading}
                      className="hidden"
                      onChange={(e: any) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          onUpload(doc.key, file, doc.id);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function RegistrasiSpmbPage() {
  const router = useRouter();
  const { register, handleSubmit, control, watch, trigger, getValues, setValue, reset, formState: { errors } } = useForm<SpmbFormValues>({
    resolver: zodResolver(spmbRegistrasiSchema),
    defaultValues: {
      jalur_id: '',
      gelombang_id: '',
      program_studi_id: '',
      kode_diskon: '',
      info_daftar: '',
      ket_info_daftar: '',
      nama_lengkap: '',
      nik: '',
      kewarganegaraan_id: '',
      nomor_paspor: '',
      negara_penerbit_paspor: '',
      negara_kewarganegaraan: '',
      kode_negara_kewarganegaraan: '',
      tempat_lahir: '',
      tanggal_lahir: '',
      jenis_kelamin: '',
      status_sipil: '',
      agama: '',
      kewarganegaraan: '',
      no_hp: '',
      negara_domisili: 'Indonesia',
      provinsi: '',
      kota_kabupaten: '',
      kecamatan: '',
      kode_pos: '',
      alamat: '',
      asal_lulusan: 'sekolah',
      asal_sekolah: '',
      alamat_sekolah: '',
      jurusan_sekolah: '',
      tahun_lulus: '',
      asal_pt: '',
      jenis_pt: '',
      alamat_pt: '',
      jenjang_pt: '',
      progdi_pt: '',
      ipk_pt: '',
      nim_pt: '',
      tahun_lulus_pt: '',
      alamat_ortu: '',
      nama_ayah: '',
      pekerjaan_ayah: '',
      telepon_ayah: '',
      penghasilan_ayah: '',
      nama_ibu: '',
      pekerjaan_ibu: '',
      telepon_ibu: '',
      penghasilan_ibu: '',
      nama_wali: '',
      telepon_wali: '',
      pekerjaan_wali: '',
      penghasilan_wali: '',
      used_referral_code: '',
    },
  });

  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('spmb_reg_current_step');
      if (saved && !isNaN(Number(saved))) {
        const n = Number(saved);
        if (n >= 1 && n <= STEPS.length) return n;
      }
    }
    return 1;
  });
  const [jalurRaw, setJalurRaw] = useState<any[]>([]);
  const [gelombangRaw, setGelombangRaw] = useState<any[]>([]);
  const [prodiRaw, setProdiRaw] = useState<any[]>([]);
  const [jalurOptions, setJalurOptions] = useState<SelectOption[]>([]);
  const [gelombangOptions, setGelombangOptions] = useState<SelectOption[]>([]);
  const [prodiOptions, setProdiOptions] = useState<SelectOption[]>([]);



  const [loading, setLoading] = useState(false);
  const [tarif, setTarif] = useState(0);
  const [potonganGelombang, setPotonganGelombang] = useState(0);
  const [loadingTarif, setLoadingTarif] = useState(false);
  const [bebanPendaftaran, setBebanPendaftaran] = useState<BiayaBebanItem[]>([]);
  const [biayaSource, setBiayaSource] = useState<'master' | 'none'>('none');
  const [totalBebanDaftarUlang, setTotalBebanDaftarUlang] = useState(0);
  const [biayaAdmin, setBiayaAdmin] = useState(0);
  const [biayaAdminTetap, setBiayaAdminTetap] = useState(0);
  const [biayaPendaftaranSukses, setBiayaPendaftaranSukses] = useState<{ items: BiayaBebanItem[]; total: number; admin: number } | null>(null);
  const [isEditingBiodata, setIsEditingBiodata] = useState(false);
  const [copiedVa, setCopiedVa] = useState(false);
  const [isCheckingRegistration, setIsCheckingRegistration] = useState(true);
  const [loadingSimulasi, setLoadingSimulasi] = useState(false);
  const [loadingReset, setLoadingReset] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [nationalityOptions, setNationalityOptions] = useState<NationalityOption[]>([]);
  const [berkasRequirements, setBerkasRequirements] = useState<DokumenItemConfig[]>(DEFAULT_FALLBACK_DOCUMENTS);
  const [loadingBerkas, setLoadingBerkas] = useState(false);
  const [issuingRegistrationInvoice, setIssuingRegistrationInvoice] = useState(false);
  const [referralCheck, setReferralCheck] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    name?: string;
    message?: string;
  }>({ status: 'idle' });
  const [discountCheck, setDiscountCheck] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    message?: string;
    preview?: SpmbKodeDiskonPreview;
  }>({ status: 'idle' });
  const [discountLocked, setDiscountLocked] = useState(false);
  const [tagihanTerbit, setTagihanTerbit] = useState<TagihanTerbit[]>([]);
  // Kode referral hanya dapat diisi sekali: terkunci setelah tersimpan di server.
  const [referralLocked, setReferralLocked] = useState(false);

  const referralCodeValue = watch('used_referral_code');

  const checkReferralCode = async () => {
    const code = String(getValues('used_referral_code') || '').trim().toUpperCase();
    if (!code) {
      setReferralCheck({ status: 'idle' });
      return;
    }
    if (!/^REF-[A-Z0-9]{6}$/i.test(code)) {
      setReferralCheck({ status: 'invalid', message: 'Format kode tidak valid.' });
      return;
    }

    setReferralCheck({ status: 'checking' });
    try {
      const res = await spmbService.validateReferral(code);
      setReferralCheck({ status: 'valid', name: res?.data?.referrer_name, message: 'Kode referral valid.' });
    } catch (err: any) {
      const message =
        err?.response?.data?.errors?.referral_code?.[0] ||
        err?.response?.data?.message ||
        'Kode referral tidak valid.';
      setReferralCheck({ status: 'invalid', message });
    }
  };

  useEffect(() => {
    const code = getValues('used_referral_code');
    if (code && code !== String(code).toUpperCase()) {
      setValue('used_referral_code', String(code).toUpperCase());
    }
    setReferralCheck((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referralCodeValue]);

  const selectedJalur = watch('jalur_id');
  // Pilihan perguruan tinggi hanya aktif bila jalur terpilih mengaktifkannya (master jalur masuk).
  const selectedJalurConfig = jalurRaw.find((j) => String(j.id) === String(selectedJalur));
  const ptEnabled = Boolean(selectedJalurConfig?.pilih_perguruan_tinggi);

  useEffect(() => {
    if (!selectedJalurConfig || ptEnabled) return;
    setValue('asal_lulusan', 'sekolah');
    (['asal_pt', 'jenis_pt', 'alamat_pt', 'jenjang_pt', 'progdi_pt', 'ipk_pt', 'nim_pt', 'tahun_lulus_pt'] as const)
      .forEach((name) => setValue(name, ''));
  }, [selectedJalurConfig, ptEnabled, setValue]);
  const nationalityId = watch('kewarganegaraan_id');
  const nationalityCode = watch('kewarganegaraan');
  const residenceCountry = watch('negara_domisili');
  const isWna = nationalityCode.toUpperCase() === 'WNA';
  const hasIndonesianResidence = isIndonesiaCountry(residenceCountry || '');
  const selectedGelombang = watch('gelombang_id');
  const selectedProdi = watch('program_studi_id');
  const discountCodeValue = watch('kode_diskon');

  useEffect(() => {
    if (isWna) {
      setValue('provinsi', '');
      setValue('kota_kabupaten', '');
      setValue('kecamatan', '');
      setValue('kode_pos', '');
      setValue('negara_domisili', '');
    }
  }, [isWna, setValue]);

  useEffect(() => {
    setDiscountCheck({ status: 'idle' });
  }, [discountCodeValue, selectedGelombang, selectedJalur, selectedProdi]);

  const checkDiscountCode = async () => {
    const kode = String(getValues('kode_diskon') || '').trim().toUpperCase();
    const jalurMasukId = Number(getValues('jalur_id'));
    const programStudiId = Number(getValues('program_studi_id'));
    const gelombangId = Number(getValues('gelombang_id'));

    if (!kode) {
      setDiscountCheck({ status: 'invalid', message: 'Masukkan kode diskon terlebih dahulu.' });
      return;
    }
    if (!jalurMasukId || !programStudiId || !gelombangId) {
      setDiscountCheck({ status: 'invalid', message: 'Pilih jalur, gelombang, dan program studi terlebih dahulu.' });
      return;
    }

    setDiscountCheck({ status: 'checking' });
    try {
      const response = await spmbService.validateKodeDiskon({
        kode,
        jalur_masuk_id: jalurMasukId,
        program_studi_id: programStudiId,
        gelombang_id: gelombangId,
      });
      setDiscountCheck({ status: 'valid', message: response.message, preview: response.data });
    } catch (error: any) {
      const message = error?.response?.data?.errors?.kode_diskon?.[0]
        || error?.response?.data?.message
        || 'Kode diskon tidak dapat digunakan.';
      setDiscountCheck({ status: 'invalid', message });
    }
  };
  const { activeGelombang, fetchActiveGelombang } = useSpmbStore();
  const { module_color: moduleColor, fetchModuleColor } = useUiStore();

  const fetchBerkasRequirements = async (jalurId: string | number) => {
    if (!jalurId) return;
    setLoadingBerkas(true);
    try {
      const res = await spmbService.getBerkasRequirements({
        jalur_masuk_id: Number(jalurId),
        is_active: true,
        limit: 100,
      });
      const items = res.data?.data || res.data || [];
      if (Array.isArray(items) && items.length > 0) {
        const configs = items.map(getDokumenConfigFromRequirement);
        setBerkasRequirements(configs);
      } else {
        setBerkasRequirements(getFallbackDocuments(isWna));
      }
    } catch (err) {
      console.warn('Failed to fetch berkas requirements from API:', err);
      setBerkasRequirements(getFallbackDocuments(isWna));
    } finally {
      setLoadingBerkas(false);
    }
  };

  const fetchNationalityOptions = async (): Promise<NationalityOption[]> => {
    const response = await spmbService.getReferensi('kewarganegaraan');
    const rows = Array.isArray(response?.data) ? response.data : [];
    const options = rows.map((row: any) => ({
      value: String(row.id),
      label: row.nama,
      code: String(row.kode || '').toUpperCase(),
    }));
    setNationalityOptions(options);
    return options;
  };

  useEffect(() => {
    setIsMounted(true);
    fetchJalur();
    fetchProdi();
    fetchNationalityOptions()
      .then((options: NationalityOption[]) => {
        const wni = options.find((option) => option.code === 'WNI');
        if (wni && !getValues('kewarganegaraan_id')) {
          setValue('kewarganegaraan_id', wni.value);
          setValue('kewarganegaraan', wni.code);
        }
      })
      .catch(() => toast.error('Referensi kewarganegaraan gagal dimuat.'));
    checkExistingRegistration();
    const currentModuleCode = window.location.pathname.split('/')[1] || '';
    fetchModuleColor(currentModuleCode);
    fetchActiveGelombang();
  }, []);

  useEffect(() => {
    if (selectedJalur) {
      fetchBerkasRequirements(selectedJalur);
    }
  }, [selectedJalur, isWna]);

  const fetchProdi = async () => {
    try {
      const res = await spmbService.getProgramStudi();
      const list = res.data || [];
      setProdiRaw(list);
      const options = list.map((p: any) => ({
        value: String(p.id),
        label: `${p.nama} (${p.jenjang || 'S1'})`,
      }));
      setProdiOptions(options);
    } catch (error) {
      console.error(error);
    }
  };

  const checkExistingRegistration = async () => {
    setIsCheckingRegistration(true);
    setDiscountLocked(false);
    try {
      const res = await spmbService.getMyPendaftaran();
      if (res.data && res.data.pendaftaran) {
        const { pendaftaran, tagihan, tagihan_list } = res.data;
        const discountUsage = res.data.kode_diskon_usage;
        const p = pendaftaran;
        const references = await fetchNationalityOptions();
        const nationalityOption = references.find((option: any) =>
          String(option.value) === String(p.kewarganegaraan_id || '') ||
          option.code === String(p.kewarganegaraan || '').toUpperCase()
        );
        setDiscountLocked(Boolean(tagihan?.tagihan || discountUsage));
        setTagihanTerbit(tagihan_list || []);

        const savedJalurId = p.jalur_masuk_id ?? p.gelombang_penerimaan?.jalur_masuk_id;
        const jalurId = savedJalurId ? String(savedJalurId) : '';
        if (jalurId) {
          await fetchGelombang(jalurId, p.program_studi_id || undefined);
        }

        savedProdiRef.current = p.program_studi_id ? String(p.program_studi_id) : '';
        setReferralLocked(Boolean(p.used_referral_code));
        reset({
          jalur_id: jalurId,
          gelombang_id: p.gelombang_id ? String(p.gelombang_id) : '',
          program_studi_id: p.program_studi_id ? String(p.program_studi_id) : '',
          program_studi_pilihan2_id: p.program_studi_pilihan2_id ? String(p.program_studi_pilihan2_id) : '',
          kode_diskon: discountUsage?.kode_diskon || p.kode_diskon || '',
          nama_lengkap: p.nama_lengkap || '',
          nik: p.nik || '',
          kewarganegaraan_id: nationalityOption?.value || '',
          nomor_paspor: p.nomor_paspor || '',
          negara_penerbit_paspor: p.negara_penerbit_paspor || '',
          negara_kewarganegaraan: p.negara_kewarganegaraan || '',
          kode_negara_kewarganegaraan: p.kode_negara_kewarganegaraan || '',
          tanggal_lahir: p.tanggal_lahir ? p.tanggal_lahir.split('T')[0] : '',
          tempat_lahir: p.tempat_lahir || '',
          jenis_kelamin: p.jenis_kelamin || '',
          status_sipil: (p.status_sipil || '').toLowerCase().replaceAll(' ', '_'),
          agama: p.agama || '',
          kewarganegaraan: nationalityOption?.code || p.kewarganegaraan || '',
          no_hp: p.no_hp || '',
          negara_domisili: p.negara_domisili || 'Indonesia',
          alamat: p.alamat || '',
          provinsi: p.provinsi || '',
          kota_kabupaten: p.kota_kabupaten || '',
          kecamatan: p.kecamatan || '',
          kode_pos: p.kode_pos || '',
          asal_lulusan: p.asal_lulusan || 'sekolah',
          asal_sekolah: p.asal_sekolah || '',
          jurusan_sekolah: p.jurusan_sekolah || '',
          tahun_lulus: p.tahun_lulus || '',
          asal_pt: p.asal_pt || '',
          jenis_pt: p.jenis_pt || '',
          alamat_pt: p.alamat_pt || '',
          jenjang_pt: p.jenjang_pt || '',
          progdi_pt: p.progdi_pt || '',
          ipk_pt: p.ipk_pt || '',
          nim_pt: p.nim_pt || '',
          tahun_lulus_pt: p.tahun_lulus_pt || '',
          nama_ayah: p.nama_ayah || '',
          pekerjaan_ayah: p.pekerjaan_ayah || '',
          telepon_ayah: p.telepon_ayah || '',
          penghasilan_ayah: p.penghasilan_ayah || '',
          nama_ibu: p.nama_ibu || '',
          pekerjaan_ibu: p.pekerjaan_ibu || '',
          telepon_ibu: p.telepon_ibu || '',
          penghasilan_ibu: p.penghasilan_ibu || '',
          alamat_ortu: p.alamat_ortu || '',
          nama_wali: p.nama_wali || '',
          telepon_wali: p.telepon_wali || '',
          pekerjaan_wali: p.pekerjaan_wali || '',
          penghasilan_wali: p.penghasilan_wali || '',
          info_daftar: normalizeInfoDaftar(p.info_daftar),
          ket_info_daftar: p.ket_info_daftar || '',
          used_referral_code: p.used_referral_code || '',
        });

        const initialJalurId = p.jalur_masuk_id || p.gelombang_penerimaan?.jalur_masuk_id || p.jalur_id;
        if (initialJalurId) {
          fetchBerkasRequirements(initialJalurId);
        }

        if (p.dokumen_pendaftaran && Array.isArray(p.dokumen_pendaftaran)) {
          const berkasMap: Record<string, any> = {};
          p.dokumen_pendaftaran.forEach((b: any) => {
            const fileUrl = b.file_url || (b.file_path ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/storage/${b.file_path.replace(/^public\//, '')}` : '');
            const key = b.jenis_dokumen || b.jenis_berkas;
            const docObj = {
              id: b.id,
              berkas_requirement_id: b.berkas_requirement_id,
              file_path: b.file_path,
              file_url: fileUrl,
              is_verified: b.is_verified,
            };
            if (key) berkasMap[key] = docObj;
            if (b.berkas_requirement_id) berkasMap[`req_${b.berkas_requirement_id}`] = docObj;
          });
          setUploadedBerkas(berkasMap);
        }

        // Tampilkan layar sukses / tagihan hanya jika pendaftaran sudah final (bukan draft)
        if (p.status && p.status !== 'draft') {
          setSuksesData({ pendaftaran, tagihan, tagihan_list });
        } else {
          // Status masih DRAFT: Pulihkan posisi langkah form terakhir
          const savedStep = typeof window !== 'undefined' ? localStorage.getItem('spmb_reg_current_step') : null;
          let targetStep = savedStep ? Number(savedStep) : 1;
          if (isNaN(targetStep) || targetStep < 1 || targetStep > STEPS.length) {
            // Inferensi langkah berdasarkan data yang telah terisi
            if (p.nama_ayah || p.nama_ibu || p.nama_wali) {
              targetStep = 6;
            } else if (p.asal_sekolah) {
              targetStep = 5;
            } else if (p.no_hp || p.alamat) {
              targetStep = 4;
            } else if (p.nama_lengkap && (p.nik || p.nomor_paspor)) {
              targetStep = 3;
            } else if (p.program_studi_id && (p.gelombang_id || p.jalur_masuk_id || p.gelombang_penerimaan?.jalur_masuk_id)) {
              targetStep = 2;
            } else {
              targetStep = 1;
            }
          }
          setCurrentStep(targetStep);
          if (typeof window !== 'undefined') {
            localStorage.setItem('spmb_reg_current_step', String(targetStep));
          }
        }
      }
    } catch (err) {
      console.error('Failed to load existing registration:', err);
    } finally {
      setIsCheckingRegistration(false);
    }
  };

  const [suksesData, setSuksesData] = useState<any>(null);
  const [uploadingState, setUploadingState] = useState<Record<string, boolean>>({});
  const [uploadedBerkas, setUploadedBerkas] = useState<Record<string, any>>({});

  useEffect(() => {
    const pendaftaran = suksesData?.pendaftaran;
    const jalurMasukId = pendaftaran?.jalur_masuk_id ?? pendaftaran?.gelombang_penerimaan?.jalur_masuk_id;
    if (!pendaftaran || isEditingBiodata || !jalurMasukId || !pendaftaran.program_studi_id) {
      setBiayaPendaftaranSukses(null);
      return;
    }

    let active = true;
    spmbService.getBiayaPendaftaran({
      jalur_masuk_id: Number(jalurMasukId),
      program_studi_id: Number(pendaftaran.program_studi_id),
    }).then((response) => {
      if (!active) return;
      const items = response?.data?.beban_pendaftaran || [];
      setBiayaPendaftaranSukses({
        items,
        total: Number(response?.data?.total_pendaftaran || 0),
        admin: Number(response?.data?.biaya_admin || 0),
      });
    }).catch(() => {
      if (active) setBiayaPendaftaranSukses(null);
    });

    return () => {
      active = false;
    };
  }, [suksesData?.pendaftaran?.id, suksesData?.pendaftaran?.jalur_masuk_id, suksesData?.pendaftaran?.gelombang_penerimaan?.jalur_masuk_id, suksesData?.pendaftaran?.program_studi_id, isEditingBiodata]);

  const handleFileUpload = async (jenisBerkas: string, file: File, requirementId?: number) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('jenis_berkas', jenisBerkas);
    formData.append('jenis_dokumen', jenisBerkas);
    if (requirementId) {
      formData.append('berkas_requirement_id', String(requirementId));
    }

    setUploadingState((prev) => ({ ...prev, [jenisBerkas]: true }));
    try {
      const res = await spmbService.uploadBerkas(formData);
      toast.success(`Dokumen berhasil diunggah!`);
      if (res.data) {
        setUploadedBerkas((prev) => ({
          ...prev,
          [jenisBerkas]: res.data,
          ...(requirementId ? { [`req_${requirementId}`]: res.data } : {}),
        }));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah dokumen');
    } finally {
      setUploadingState((prev) => ({ ...prev, [jenisBerkas]: false }));
    }
  };

  const handleStartEditBiodata = () => {
    if (suksesData?.pendaftaran) {
      const p = suksesData.pendaftaran;
      setValue('jalur_id', String(p.jalur_masuk_id || p.gelombang_penerimaan?.jalur_masuk_id || '1'));
      setValue('gelombang_id', String(p.gelombang_id || '1'));
      setValue('program_studi_id', String(p.program_studi_id || '1'));
      if (p.program_studi_pilihan2_id) {
        setValue('program_studi_pilihan2_id', String(p.program_studi_pilihan2_id));
      }
      setValue('nama_lengkap', p.nama_lengkap || '');
      setValue('nik', p.nik || '');
      setValue('nomor_paspor', p.nomor_paspor || '');
      setValue('negara_penerbit_paspor', p.negara_penerbit_paspor || '');
      setValue('negara_kewarganegaraan', p.negara_kewarganegaraan || '');
      setValue('kode_negara_kewarganegaraan', p.kode_negara_kewarganegaraan || '');
      if (p.tanggal_lahir) {
        setValue('tanggal_lahir', p.tanggal_lahir.split('T')[0]);
      }
      setValue('tempat_lahir', p.tempat_lahir || '');
      setValue('jenis_kelamin', p.jenis_kelamin || 'L');
      setValue('agama', p.agama || '');
      const nationalityOption = nationalityOptions.find((option) =>
        String(option.value) === String(p.kewarganegaraan_id || '') ||
        option.code === String(p.kewarganegaraan || '').toUpperCase()
      );
      setValue('kewarganegaraan_id', nationalityOption?.value || '');
      setValue('kewarganegaraan', nationalityOption?.code || p.kewarganegaraan || '');
      setValue('no_hp', p.no_hp || '');
      setValue('alamat', p.alamat || '');
      setValue('negara_domisili', p.negara_domisili || 'Indonesia');
      setValue('provinsi', p.provinsi || '');
      setValue('kota_kabupaten', p.kota_kabupaten || '');
      setValue('kecamatan', p.kecamatan || '');
      setValue('kode_pos', p.kode_pos || '');
      setValue('asal_lulusan', p.asal_lulusan || 'sekolah');
      setValue('asal_sekolah', p.asal_sekolah || '');
      setValue('jurusan_sekolah', p.jurusan_sekolah || '');
      setValue('tahun_lulus', p.tahun_lulus || '');
      setValue('asal_pt', p.asal_pt || '');
      setValue('jenis_pt', p.jenis_pt || '');
      setValue('alamat_pt', p.alamat_pt || '');
      setValue('jenjang_pt', p.jenjang_pt || '');
      setValue('progdi_pt', p.progdi_pt || '');
      setValue('ipk_pt', p.ipk_pt || '');
      setValue('nim_pt', p.nim_pt || '');
      setValue('tahun_lulus_pt', p.tahun_lulus_pt || '');
      setValue('nama_ayah', p.nama_ayah || '');
      setValue('pekerjaan_ayah', p.pekerjaan_ayah || '');
      setValue('telepon_ayah', p.telepon_ayah || '');
      setValue('penghasilan_ayah', p.penghasilan_ayah || '');
      setValue('nama_ibu', p.nama_ibu || '');
      setValue('pekerjaan_ibu', p.pekerjaan_ibu || '');
      setValue('telepon_ibu', p.telepon_ibu || '');
      setValue('penghasilan_ibu', p.penghasilan_ibu || '');
      setValue('nama_wali', p.nama_wali || '');
      setValue('telepon_wali', p.telepon_wali || '');
      setValue('pekerjaan_wali', p.pekerjaan_wali || '');
      setValue('penghasilan_wali', p.penghasilan_wali || '');

      setIsEditingBiodata(true);
      setCurrentStep(1);
      if (typeof window !== 'undefined') {
        localStorage.setItem('spmb_reg_current_step', '1');
      }
    }
  };

  const [showTanpaKode, setShowTanpaKode] = useState(false);

  const handleRegistrationPayment = async (issueInvoice = false) => {
    if (issueInvoice && (!biayaPendaftaranSukses || biayaPendaftaranSukses.total <= 0)) {
      toast.error('Belum ada komponen biaya pendaftaran aktif di Master Biaya SPMB.');
      return;
    }

    setIssuingRegistrationInvoice(true);
    try {
      if (issueInvoice) {
        const response = await spmbService.issueRegistrationInvoice({
          kode_diskon: String(getValues('kode_diskon') || '').trim().toUpperCase() || null,
        });
        const current = suksesData || {};
        const issuedData = response?.data || {};
        const refreshed = await spmbService.getMyPendaftaran();
        const pendaftaran = refreshed?.data?.pendaftaran || current.pendaftaran;
        setSuksesData({
          ...current,
          ...issuedData,
          ...refreshed?.data,
          pendaftaran,
          tagihan: issuedData.tagihan ? issuedData : refreshed?.data?.tagihan || issuedData,
          tagihan_list: refreshed?.data?.tagihan_list || issuedData.tagihan_list || [],
        });
        setDiscountLocked(true);
        toast.success('Invoice berhasil diterbitkan.');
      }

      const paymentResponse = await spmbPaymentService.bills({ tahap: 'pendaftaran', per_page: 100 });
      const unpaidBills = (paymentResponse.data || []).filter((bill) => bill.status !== 'lunas' && bill.sisa_tagihan > 0);
      if (unpaidBills.length === 1) {
        const checkoutResponse = await spmbPaymentService.checkout(unpaidBills[0].id);
        const checkout = checkoutResponse.data;
        if (checkout?.method === 'snap') {
          const opened = await openMidtransSnap(checkout, {
            onSuccess: () => {
              toast.success('Pembayaran berhasil dikirim. Menunggu konfirmasi Midtrans.');
            },
            onPending: () => {
              toast('Pembayaran menunggu penyelesaian.', { icon: '⏳' });
            },
            onError: () => {
              toast.error('Pembayaran Midtrans gagal atau ditolak. Silakan coba kembali.');
            },
            onClose: () => undefined,
          });
          if (!opened) throw new Error('Midtrans Snap gagal dimuat. Periksa konfigurasi Client Key.');
          return;
        }
      }

      router.push('/spmb/pembayaran?tahap=pendaftaran');
    } catch (error: any) {
      const validationMessage = Object.values(error?.response?.data?.errors || {})
        .flat()
        .find((message): message is string => typeof message === 'string');
      toast.error(validationMessage || error?.response?.data?.message || error?.message || 'Gagal menyiapkan pembayaran pendaftaran.');
    } finally {
      setIssuingRegistrationInvoice(false);
    }
  };

  useEffect(() => {
    if (!suksesData) return;
    const isLunas = suksesData.pendaftaran?.status_pembayaran === 'lunas';
    if (isLunas) return;

    // Auto-polling payment status every 3 seconds
    const interval = setInterval(async () => {
      try {
        const res = await spmbService.getMyPendaftaran();
        if (res.data && res.data.pendaftaran) {
          const { pendaftaran, tagihan, tagihan_list } = res.data;
          const checkLunas = pendaftaran?.status_pembayaran === 'lunas';
          if (checkLunas) {
            setSuksesData({ pendaftaran, tagihan, tagihan_list });
            toast.success('🎉 Pembayaran Berhasil Terverifikasi Real-Time! Status Anda telah otomatis diperbarui.');
            clearInterval(interval);
          }
        }
      } catch {
        // Silent polling error handling
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [suksesData]);

  useEffect(() => {
    if (selectedJalur && selectedProdi) {
      fetchGelombang(selectedJalur, selectedProdi).then((options: SelectOption[]) => {
        const currentGelombang = getValues('gelombang_id');
        const isValid = options.some((opt) => opt.value === String(currentGelombang));
        // Otomatis hanya bila tepat satu gelombang yang cocok; selain itu pengguna memilih sendiri.
        if (!isValid) {
          setValue('gelombang_id', options.length === 1 ? String(options[0].value) : '');
        }
      });
    } else {
      setGelombangOptions([]);
      setValue('gelombang_id', '');
    }
  }, [selectedJalur, selectedProdi]);

  // Pilihan 1 hanya prodi yang punya gelombang untuk jalur ini (prodi tersimpan tetap ditampilkan).
  const prodiTersedia = useProdiTersedia(String(selectedJalur || ''), 'online');
  const savedProdiRef = useRef('');
  const prodiPilihan1Options = prodiTersedia
    ? prodiOptions.filter((o) => prodiTersedia.has(String(o.value)) || String(o.value) === savedProdiRef.current)
    : prodiOptions;

  useEffect(() => {
    if (prodiTersedia && selectedProdi && !prodiTersedia.has(String(selectedProdi)) && String(selectedProdi) !== savedProdiRef.current) {
      setValue('program_studi_id', '');
    }
  }, [prodiTersedia, selectedProdi]);

  // Rincian beban awal pendaftaran berdasarkan Master Biaya tipe jalur + prodi
  useEffect(() => {
    const loadBeban = async () => {
      if (!selectedJalur || !selectedProdi) {
        setBebanPendaftaran([]);
        setTotalBebanDaftarUlang(0);
        setBiayaAdmin(0);
        setTarif(0);
        setBiayaSource('none');
        return;
      }
      setLoadingTarif(true);
      try {
        const res = await spmbService.getBiayaPendaftaran({
          jalur_masuk_id: Number(selectedJalur),
          program_studi_id: Number(selectedProdi),
          gelombang_id: Number(selectedGelombang) || undefined,
        });
        const info = res?.data;
        setPotonganGelombang(Number(info?.potongan_gelombang_daftar_ulang || 0));
        setBebanPendaftaran(info?.beban_pendaftaran || []);
        setBiayaSource(info?.beban_pendaftaran?.length > 0 ? 'master' : 'none');
        setTotalBebanDaftarUlang(Number(info?.total_daftar_ulang || 0));
        setTarif(Number(info?.total_pendaftaran || 0));
        setBiayaAdmin(Number(info?.biaya_admin || 0));
        setBiayaAdminTetap(Number(info?.biaya_admin_tetap || 0));
      } catch (error) {
        console.error(error);
        setBebanPendaftaran([]);
        setTarif(0);
        setBiayaAdmin(0);
        setBiayaSource('none');
      } finally {
        setLoadingTarif(false);
      }
    };
    loadBeban();
  }, [selectedJalur, selectedProdi, selectedGelombang]);

  const fetchJalur = async () => {
    try {
      const res = await spmbService.getJalurMasuk();
      const list = res.data || [];
      setJalurRaw(list);
      const options = list.map((j: any) => ({
        value: String(j.id),
        label: `${j.nama} (${j.kode})`,
      }));
      setJalurOptions(options);
    } catch (error) {
      console.error(error);
    }
  };

  // Gelombang ditentukan dari jalur + prodi pilihan 1 (aktif & dalam periode), yang paling spesifik.
  const fetchGelombang = async (jalurId: string | number, prodiId?: string | number): Promise<SelectOption[]> => {
    try {
      const result = await spmbService.resolveGelombang(jalurId, 'online', prodiId);
      const candidates = result.mode === 'otomatis' && result.gelombang ? [result.gelombang] : result.options;
      setGelombangRaw(candidates);
      const options = candidates.map((g) => ({
        value: String(g.id),
        label: g.nama,
      }));
      setGelombangOptions(options);
      return options;
    } catch (error) {
      console.error(error);
      return [];
    }
  };

  const [savingStepLoading, setSavingStepLoading] = useState(false);

  const handleNextStep = async () => {
    let fieldsToValidate: string[] = [];
    if (currentStep === 1) fieldsToValidate = ['jalur_id', 'gelombang_id', 'program_studi_id'];
    else if (currentStep === 2) fieldsToValidate = [
      'nama_lengkap', 'kewarganegaraan_id', 'kewarganegaraan',
      ...(isWna
        ? ['nomor_paspor', 'negara_penerbit_paspor', 'negara_kewarganegaraan', 'kode_negara_kewarganegaraan']
        : ['nik']),
      'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'status_sipil',
    ];
    else if (currentStep === 3) fieldsToValidate = [
      'no_hp', 'negara_domisili', 'alamat',
      ...(!isWna && hasIndonesianResidence ? ['provinsi', 'kota_kabupaten', 'kecamatan'] : []),
    ];
    else if (currentStep === 4) fieldsToValidate = ['asal_sekolah', 'alamat_sekolah', 'jurusan_sekolah', 'tahun_lulus'];
    else if (currentStep === 5) fieldsToValidate = ['nama_ayah', 'nama_ibu', 'alamat_ortu', 'info_daftar', 'ket_info_daftar'];

    const isValid = await trigger(fieldsToValidate as any);
    if (isValid) {
      // Auto-save step data to backend immediately
      setSavingStepLoading(true);
      try {
        const rawValues = getValues();
        const payload: any = {
          ...rawValues,
          kewarganegaraan_id: rawValues.kewarganegaraan_id ? Number(rawValues.kewarganegaraan_id) : null,
          program_studi_id: rawValues.program_studi_id ? Number(rawValues.program_studi_id) : 1,
          gelombang_id: rawValues.gelombang_id ? Number(rawValues.gelombang_id) : 1,
        };
        if (rawValues.program_studi_pilihan2_id) {
          payload.program_studi_pilihan2_id = Number(rawValues.program_studi_pilihan2_id);
        }
        // Identitas baru diisi di Langkah 2; jangan ikut divalidasi saat menyimpan Langkah 1.
        if (currentStep === 1) {
          delete payload.nik;
          delete payload.nomor_paspor;
        }
        const saveResponse = await spmbService.submitBiodata(payload);
        const nextStep = Math.min(currentStep + 1, STEPS.length);
        setCurrentStep(nextStep);
        if (typeof window !== 'undefined') {
          localStorage.setItem('spmb_reg_current_step', String(nextStep));
        }
        toast.success(`Draft Langkah ${currentStep} tersimpan`, { duration: 1500 });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err: any) {
        console.error('Auto-save step error:', err);
        toast.error(err?.response?.data?.message || 'Gagal menyimpan draft langkah ini. Silakan coba lagi.');
        return;
      } finally {
        setSavingStepLoading(false);
      }
    } else {
      toast.error('Mohon lengkapi kolom bertanda * yang wajib diisi');
    }
  };

  const handlePrevStep = () => {
    const prevStep = Math.max(currentStep - 1, 1);
    setCurrentStep(prevStep);
    if (typeof window !== 'undefined') {
      localStorage.setItem('spmb_reg_current_step', String(prevStep));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Tanpa handler ini, kolom tidak valid di langkah lain membuat tombol kirim diam tanpa pesan dan tanpa request.
  const onInvalid = (invalid: FieldErrors<SpmbFormValues>) => {
    const problems = (Object.keys(invalid) as (keyof SpmbFormValues)[])
      .map((name) => ({
        step: FIELD_LOCATIONS[name]?.step ?? currentStep,
        text: `${FIELD_LOCATIONS[name]?.label ?? name}: ${invalid[name]?.message ?? 'tidak valid'}`,
      }))
      .sort((a, b) => a.step - b.step);
    if (problems.length === 0) return;

    const target = problems[0].step;
    toast.error(`Pendaftaran belum dapat dikirim. ${problems.map((item) => item.text).join(' • ')}`, { duration: 8000 });
    setCurrentStep(target);
    if (typeof window !== 'undefined') {
      localStorage.setItem('spmb_reg_current_step', String(target));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const onSubmit = async (data: any) => {
    setLoading(true);
    try {
      data.program_studi_id = data.program_studi_id ? Number(data.program_studi_id) : 1;
      await spmbService.submitBiodata({
        ...data,
        jalur_masuk_id: Number(data.jalur_id),
        kode_diskon: String(data.kode_diskon || '').trim().toUpperCase() || null,
      });
      if (isEditingBiodata) {
        // Pendaftaran sudah terkirim (bukan draft): hanya perbarui biodata, jangan terbitkan invoice/finalize ulang.
        const refreshedEdit = await spmbService.getMyPendaftaran();
        setIsEditingBiodata(false);
        toast.success('Biodata pendaftaran berhasil diperbarui.');
        setSuksesData((prev: any) => ({ ...prev, ...refreshedEdit?.data }));
        return;
      }
      const invoice = await spmbService.issueRegistrationInvoice({
        kode_diskon: String(data.kode_diskon || '').trim().toUpperCase() || null,
      });
      setTagihanTerbit(invoice?.data?.tagihan_list || []);
      const finalized = await spmbService.finalizePendaftaran();
      const refreshed = await spmbService.getMyPendaftaran();
      if (typeof window !== 'undefined') {
        localStorage.removeItem('spmb_reg_current_step');
      }
      setDiscountLocked(true);
      toast.success(finalized?.message || 'Pendaftaran berhasil dikirim dan invoice diterbitkan.');
      setSuksesData({
        ...refreshed?.data,
        pendaftaran: finalized?.data || refreshed?.data?.pendaftaran,
        tagihan: invoice?.data,
        tagihan_list: invoice?.data?.tagihan_list || refreshed?.data?.tagihan_list || [],
      });
    } catch (error: any) {
      const validationMessage = Object.values(error?.response?.data?.errors || {})
        .flat()
        .find((message): message is string => typeof message === 'string');
      toast.error(validationMessage || error?.response?.data?.message || 'Gagal menyimpan pendaftaran. Silakan periksa kembali kelengkapan data Anda.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedVa(true);
    toast.success('Nomor Virtual Account berhasil disalin!');
    setTimeout(() => setCopiedVa(false), 3000);
  };

  const formValues = getValues();
  const selectedJalurObj = jalurRaw.find((j) => String(j.id) === String(selectedJalur));
  const selectedGelombangObj = gelombangRaw.find((g) => String(g.id) === String(selectedGelombang));
  const selectedProdiObj = prodiRaw.find((p) => String(p.id) === String(selectedProdi));
  const progressPct = Math.round((currentStep / STEPS.length) * 100);

  const mixLight = (base: string, pct: number) => `color-mix(in srgb, ${base} ${pct}%, white)`;
  const mixDark = (base: string, pct: number) => `color-mix(in srgb, ${base} ${pct}%, black)`;

  const dynamicStyles = moduleColor
    ? ({
        '--primary-50': mixLight(moduleColor, 10),
        '--primary-100': mixLight(moduleColor, 20),
        '--primary-200': mixLight(moduleColor, 40),
        '--primary-300': mixLight(moduleColor, 60),
        '--primary-400': mixLight(moduleColor, 80),
        '--primary-500': moduleColor,
        '--primary-600': mixDark(moduleColor, 80),
        '--primary-700': mixDark(moduleColor, 60),
        '--primary-800': mixDark(moduleColor, 40),
        '--primary-900': mixDark(moduleColor, 20),
        
        '--color-primary-50': mixLight(moduleColor, 10),
        '--color-primary-100': mixLight(moduleColor, 20),
        '--color-primary-200': mixLight(moduleColor, 40),
        '--color-primary-300': mixLight(moduleColor, 60),
        '--color-primary-400': mixLight(moduleColor, 80),
        '--color-primary-500': moduleColor,
        '--color-primary-600': mixDark(moduleColor, 80),
        '--color-primary-700': mixDark(moduleColor, 60),
        '--color-primary-800': mixDark(moduleColor, 40),
        '--color-primary-900': mixDark(moduleColor, 20),
      } as React.CSSProperties)
    : {};

  // ── Initial Check Loading State ──────────────────────────────────────────
  if (isCheckingRegistration) {
    return (
      <div className="animate-fade-in space-y-6 max-w-2xl mx-auto py-16 text-center" style={dynamicStyles}>
        <div className="p-8 bg-white border border-slate-200/80 rounded-2xl shadow-sm space-y-4 flex flex-col items-center justify-center">
          <Loader2 size={36} className="animate-spin text-primary-600 mb-1" />
          <div className="space-y-1">
            <h3 className="font-bold text-slate-800 text-base">Memeriksa Status Pendaftaran...</h3>
            <p className="text-xs text-slate-500">Mohon tunggu sebentar, kami sedang memuat data Anda.</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Success State View ──────────────────────────────────────────────────
  if (suksesData && !isEditingBiodata) {
    const { pendaftaran, tagihan } = suksesData || {};
    const vaObj = tagihan?.virtual_account || tagihan?.tagihan?.virtual_account || suksesData?.virtual_account;
    const vaNumber = vaObj?.va_number || '';
    const rawBank = vaObj?.bank_kode || vaObj?.bank_code || vaObj?.bank_nama || '';
    const bankCode = rawBank ? rawBank.replace(/^Bank\s+/i, '').trim().toUpperCase() : '';
    const registrationBills = (suksesData.tagihan_list || tagihan?.tagihan_list || []).filter((item: { tagihan: { tipe_referensi?: string | null } }) => item.tagihan.tipe_referensi !== 'spmb_daftar_ulang');
    const hasRegistrationInvoice = registrationBills.length > 0 || Boolean(tagihan?.tagihan?.id || tagihan?.id);
    const mappedBills = registrationBills.some((item: { tagihan: { payment_gateway_config_id?: number | null } }) => !!item.tagihan.payment_gateway_config_id);
    const amountForBill = (bill: { total_tagihan?: number | string; total_denda?: number | string; total_potongan?: number | string }) => Math.max(0, Number(bill.total_tagihan || 0) + Number(bill.total_denda || 0) - Number(bill.total_potongan || 0));
    const totalBayar = registrationBills.length ? registrationBills.reduce((sum: number, item: { tagihan: Parameters<typeof amountForBill>[0] }) => sum + amountForBill(item.tagihan), 0) : amountForBill(tagihan?.tagihan || tagihan || {});
    const totalTampilan = hasRegistrationInvoice ? totalBayar : Number(biayaPendaftaranSukses?.total || 0);
    // Midtrans/Xendit: biaya admin sudah ada di tagihan. H2H: ditambahkan saat billing bank.
    const adminTermasuk = registrationBills.reduce((sum: number, item: { biaya_admin_termasuk?: number }) => sum + Number(item.biaya_admin_termasuk || 0), 0);
    const nominalTampilan = Math.max(0, totalTampilan - adminTermasuk);
    const adminH2h = totalTampilan <= 0 ? 0 : !hasRegistrationInvoice
      ? Number(biayaPendaftaranSukses?.admin || 0)
      : registrationBills.reduce((sum: number, item: { tagihan: { payment_gateway_name?: string | null; h2h_admin_fee?: number | string | null } }) =>
          item.tagihan.payment_gateway_name === 'bsn_h2h' ? sum + Number(item.tagihan.h2h_admin_fee ?? biayaPendaftaranSukses?.admin ?? 0) : sum, 0);
    const adminTampilan = adminTermasuk + adminH2h;

    return (
      <div className="animate-fade-in space-y-6 max-w-3xl mx-auto py-4" style={dynamicStyles}>
        <PageHeader
          title="Pendaftaran Berhasil"
          description="Terima kasih, data pendaftaran Anda telah berhasil tercatat dalam sistem SPMB."
        />

        <div className="card p-6 sm:p-8 border border-slate-200/80 bg-white text-center shadow-md rounded-2xl">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100 shadow-sm">
            <CheckCircle2 size={36} />
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-1">
            Pendaftaran Berhasil Dikirim!
          </h2>
          <p className="text-slate-500 text-sm max-w-md mx-auto mb-5">
            Nomor Registrasi Pendaftaran Anda:
          </p>

          <div className="inline-flex items-center gap-3 bg-slate-50 border border-slate-200/90 px-4 py-2 rounded-xl text-base sm:text-lg font-mono font-bold text-slate-900 mb-8 shadow-inner">
            <span>{pendaftaran?.no_pendaftaran || 'REG-2026-SPMB-001'}</span>
            <button
              type="button"
              onClick={() => copyToClipboard(pendaftaran?.no_pendaftaran || '')}
              className="text-xs text-primary-600 font-semibold hover:underline flex items-center gap-1 border-l border-slate-200 pl-2"
            >
              <Copy size={14} /> Salin
            </button>
          </div>

          {/* ── UNGGAH BERKAS / DOKUMEN PENDAFTARAN (DI ATAS RINCIAN PEMBAYARAN) ── */}
          <div className="card p-5 sm:p-6 bg-white border border-slate-200/90 rounded-2xl shadow-2xs mb-6 text-left">
            <DokumenUploadPanel
              documents={berkasRequirements}
              loading={loadingBerkas}
              uploadedBerkas={uploadedBerkas}
              onUpload={handleFileUpload}
              uploadingState={uploadingState}
            />
          </div>


          {/* Payment Card (Production Ready & Premium) */}
          <div className="card p-5 sm:p-7 text-left border-primary-200/80 bg-gradient-to-b from-primary-50/50 via-white to-white mb-6 shadow-sm rounded-2xl">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 mb-5">
              <div className="p-2.5 bg-primary-600 text-white rounded-xl shadow-sm">
                <CreditCard size={22} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Instruksi &amp; Rincian Pembayaran</h3>
                <p className="text-xs text-slate-500">Tagihan Pendaftaran SPMB Kampus</p>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              {mappedBills ? <p className="text-xs">Tagihan mengikuti kanal pembayaran pada komponen biaya. Buka halaman Pembayaran SPMB untuk melihat seluruh tagihan dan melanjutkan pembayaran.</p> : !hasRegistrationInvoice ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Tagihan pendaftaran belum diterbitkan. Instruksi Virtual Account akan muncul setelah invoice terbit dan kanal VA tersedia.
                </p>
              ) : !vaNumber ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Tagihan sudah tersedia, tetapi nomor Virtual Account belum diterbitkan. Buka halaman Pembayaran SPMB untuk melihat instruksi yang tersedia.
                </p>
              ) : <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-100 gap-1">
                <span className="text-slate-500 font-medium">Bank Tujuan</span>
                <span className="font-extrabold text-slate-800 uppercase tracking-wide bg-slate-100 px-3 py-1 rounded-lg border border-slate-200/60 text-xs sm:text-sm self-start sm:self-auto">
                  {bankCode ? `${bankCode} VIRTUAL ACCOUNT` : 'VIRTUAL ACCOUNT'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-3 border-b border-slate-100 gap-2">
                <span className="text-slate-500 font-medium">Nomor Virtual Account</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-black text-primary-700 text-xl sm:text-2xl tracking-wider">
                    {vaNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(vaNumber)}
                    className="inline-flex items-center gap-1.5 bg-primary-50 border border-primary-200 hover:bg-primary-100 text-primary-700 font-bold px-2.5 py-1.5 rounded-lg text-xs transition-colors shadow-sm"
                    title="Salin Nomor VA"
                  >
                    <Copy size={14} />
                    <span>Salin</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-100 gap-1">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <Clock size={15} className="text-amber-600" /> Batas Waktu Pembayaran (VA Active)
                </span>
                <span className="font-bold text-amber-900 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200/80 text-xs sm:text-sm self-start sm:self-auto">
                  {(() => {
                    const vaObj = suksesData?.tagihan?.virtual_account || suksesData?.virtual_account;
                    const rawExp = vaObj?.expired_at || suksesData?.tagihan?.tagihan?.jatuh_tempo || suksesData?.tagihan?.jatuh_tempo;
                    if (!rawExp) return 'Tidak tersedia';
                    return new Date(rawExp).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }) + ' WIB';
                  })()}
                </span>
              </div>

              </>}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-100 gap-1">
                <span className="text-slate-500 font-medium">Nominal Biaya Pendaftaran</span>
                <span className="font-bold text-slate-800">
                  {totalTampilan > 0 || hasRegistrationInvoice ? `Rp ${nominalTampilan.toLocaleString('id-ID')}` : 'Belum diatur'}
                </span>
              </div>
              {adminTampilan > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-100 gap-1">
                  <span className="text-slate-500 font-medium">Nominal Biaya Admin (Payment Gateway)</span>
                  <span className="font-bold text-slate-800">Rp {adminTampilan.toLocaleString('id-ID')}</span>
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1">
                <span className="text-slate-500 font-medium">Total Pembayaran</span>
                <span className="font-black text-xl sm:text-2xl text-primary-900">
                  {totalTampilan > 0 || hasRegistrationInvoice
                    ? `Rp ${(nominalTampilan + adminTampilan).toLocaleString('id-ID')}`
                    : 'Belum diatur'}
                </span>
              </div>
              {!hasRegistrationInvoice && totalTampilan > 0 && (
                <p className="text-right text-2xs text-slate-500">
                  Total berdasarkan Master Biaya. Invoice belum diterbitkan.
                </p>
              )}
            </div>
          </div>

          {/* ── 3. STATUS PEMBAYARAN (DI PALING BAWAH) ── */}
          <div className="card p-5 sm:p-6 bg-white border border-slate-200/90 rounded-2xl shadow-2xs mb-6 text-left space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Status Pembayaran Tagihan</h4>
                  <p className="text-2xs text-slate-500">Status verifikasi real-time dari sistem keuangan SIKEU</p>
                </div>
              </div>

              <div>
                {pendaftaran?.status_pembayaran === 'lunas' ? (
                  <span className="badge badge-green text-xs font-extrabold px-3 py-1">
                    ✓ LUNAS
                  </span>
                ) : !hasRegistrationInvoice ? (
                  <span className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-1 rounded-full">
                    Tagihan Belum Terbit
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold px-3 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                    Menunggu Pembayaran
                  </span>
                )}
              </div>
            </div>

            {pendaftaran?.status_pembayaran === 'lunas' ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
                <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
                <span>Pembayaran Berhasil Dilunasi &amp; Terverifikasi oleh SIKEU!</span>
              </div>
            ) : !hasRegistrationInvoice ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  {totalTampilan > 0
                    ? 'Terbitkan invoice dari nominal Master Biaya untuk melanjutkan ke pembayaran.'
                    : 'Pembayaran belum dapat dilakukan karena komponen beban pendaftaran belum diatur.'}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={issuingRegistrationInvoice}
                  disabled={issuingRegistrationInvoice || totalTampilan <= 0}
                  onClick={() => {
                    if (!discountLocked && !String(getValues('kode_diskon') || '').trim()) setShowTanpaKode(true);
                    else handleRegistrationPayment(true);
                  }}
                  className="w-full sm:w-auto text-xs font-bold shrink-0"
                  icon={<CreditCard size={16} />}
                >
                  Buat Tagihan &amp; Bayar
                </Button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Buka halaman pembayaran untuk melihat kanal dan sisa tagihan Anda.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleRegistrationPayment(false)}
                  className="w-full sm:w-auto text-xs font-bold shrink-0"
                  icon={<CreditCard size={16} />}
                >
                  Bayar Sekarang
                </Button>
                {!mappedBills && hasRegistrationInvoice && <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={loadingReset}
                  onClick={async () => {
                    setLoadingReset(true);
                    try {
                      const res = await spmbService.reissueVa();
                      toast.success('Nomor Virtual Account berhasil diperbarui!');
                      if (res.data) {
                        setSuksesData(res.data);
                      }
                    } catch (err: any) {
                      toast.error(err.response?.data?.message || 'Gagal memperbarui nomor Virtual Account');
                    } finally {
                      setLoadingReset(false);
                    }
                  }}
                  className="w-full sm:w-auto bg-white border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold shrink-0"
                >
                  🔄 Terbitkan Ulang VA
                </Button>}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button 
              type="button" 
              variant="outline" 
              size="lg" 
              onClick={handleStartEditBiodata} 
              className="w-full sm:w-auto font-bold border-slate-300 text-slate-700 hover:bg-slate-50 min-h-[46px]"
              icon={<Edit3 size={16} />}
            >
              Edit / Perbarui Biodata
            </Button>
            <Button onClick={() => router.push('/spmb/dashboard')} size="lg" className="w-full sm:w-auto min-h-[46px] font-extrabold">
              Ke Dashboard SPMB <ArrowRight size={16} />
            </Button>
          </div>
        </div>

        <ConfirmDialog
          isOpen={showTanpaKode}
          onClose={() => setShowTanpaKode(false)}
          onConfirm={() => { setShowTanpaKode(false); return handleRegistrationPayment(true); }}
          title="Anda belum mengisi kode diskon"
          message="Setelah tagihan dibuat, kode diskon tidak dapat Anda masukkan sendiri. Punya kode? Pilih Edit / Perbarui Biodata dan isi di langkah terakhir."
          confirmText="Buat tagihan tanpa kode"
          cancelText="Kembali"
          variant="warning"
        />
      </div>
    );
  }

  // ── Wizard View ──────────────────────────────────────────────────────────
  return (
    <div className="animate-fade-in space-y-6 pb-16" style={dynamicStyles}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <PageHeader
        title="Form Registrasi SPMB"
        description="Lengkapi 6 tahapan pendaftaran di bawah ini untuk mendaftar sebagai Calon Mahasiswa Baru"
      />

      {isEditingBiodata && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3 text-amber-900 text-sm font-bold shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <Edit3 size={18} className="text-amber-600 shrink-0" />
            <span>Mode Edit / Perbarui Biodata Pendaftaran</span>
          </div>
          <Button 
            type="button" 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsEditingBiodata(false)}
            className="text-amber-800 hover:bg-amber-100 text-xs font-bold shrink-0"
          >
            Batal Edit / Kembali
          </Button>
        </div>
      )}

      {/* ── Compact Banner Header ───────────────────────────────────── */}
      <div
        className="card p-4 sm:p-5 overflow-hidden relative shadow-md"
        style={{
          background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 60%, #1e40af 100%)',
          color: '#ffffff',
          borderColor: 'transparent',
        }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <GraduationCap size={24} style={{ color: '#ffffff' }} />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider block" style={{ color: '#dbeafe' }}>
                Penerimaan Mahasiswa Baru 2026/2027
              </span>
              <h2 className="text-lg font-bold leading-tight" style={{ color: '#ffffff' }}>
                Wizard Pendaftaran Pendaftar
              </h2>
            </div>
          </div>

          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium self-start sm:self-auto"
            style={{
              background: 'rgba(0, 0, 0, 0.25)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#ffffff',
            }}
          >
            <ShieldCheck size={14} style={{ color: '#34d399' }} />
            <span>Formulir Resmi SPMB</span>
          </div>
        </div>
      </div>

      {/* ── Wizard Main Container ───────────────────────────────────── */}
      <div className="card overflow-hidden">
        {/* Stepper Header (Desktop & Tablet) */}
        <div className="hidden sm:block p-5 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center justify-between relative">
            {STEPS.map((step, idx) => {
              const IconComp = step.icon;
              const isDone = currentStep > step.id;
              const isCurrent = currentStep === step.id;

              return (
                <div key={step.id} className="flex flex-col items-center text-center relative z-10 flex-1">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isDone
                        ? 'bg-emerald-500 text-white'
                        : isCurrent
                        ? 'bg-primary-600 text-white ring-4 ring-primary-100 shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-400'
                    }`}
                  >
                    {isDone ? <CheckCircle2 size={18} /> : step.id}
                  </div>
                  <span className={`text-xs font-semibold mt-1.5 ${isCurrent ? 'text-primary-700' : 'text-slate-500'}`}>
                    {step.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stepper Progress Bar (Mobile) */}
        <div className="sm:hidden p-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center justify-between text-xs font-semibold mb-2">
            <span className="text-primary-700">
              Langkah {currentStep} dari {STEPS.length}: {STEPS[currentStep - 1].title}
            </span>
            <span className="text-slate-500">{progressPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-primary-600 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="p-5 sm:p-8 space-y-6">

          {/* ── STEP 1: JALUR & GELOMBANG ────────────────────────────────── */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
                  <MapPin size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Pilihan Jalur, Prodi &amp; Gelombang</h3>
                  <p className="text-xs text-slate-500">Pilih jalur pendaftaran, program studi, lalu gelombang penerimaan.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Controller
                  name="jalur_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Jalur Pendaftaran *"
                      options={jalurOptions}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="-- Pilih Jalur Masuk --"
                      error={errors.jalur_id?.message}
                      hint="Pilih salah satu jalur pendaftaran yang sesuai kualifikasi Anda."
                    />
                  )}
                />

                <Controller
                  name="program_studi_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Pilihan Program Studi Utama *"
                      options={prodiPilihan1Options}
                      isDisabled={!selectedJalur}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="-- Pilih Program Studi Pilihan --"
                      error={errors.program_studi_id?.message}
                      hint="Pilih program studi jenjang S1/D3 yang ingin Anda tuju."
                    />
                  )}
                />

                {/* Gelombang Penerimaan (Berdasarkan Jalur + Program Studi) */}
                <Controller
                  name="gelombang_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Gelombang Penerimaan *"
                      options={gelombangOptions}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={
                        !selectedJalur || !selectedProdi
                          ? 'Pilih Jalur dan Program Studi terlebih dahulu'
                          : gelombangOptions.length === 0
                          ? 'Tidak ada gelombang aktif untuk pilihan ini'
                          : '-- Pilih Gelombang --'
                      }
                      isDisabled={!selectedJalur || !selectedProdi || gelombangOptions.length === 0}
                      error={errors.gelombang_id?.message}
                      hint={
                        !selectedJalur || !selectedProdi
                          ? 'Pilih jalur pendaftaran dan program studi terlebih dahulu.'
                          : gelombangOptions.length === 0
                          ? 'Belum ada gelombang pendaftaran aktif untuk jalur dan program studi ini.'
                          : 'Gelombang disesuaikan dengan jalur dan program studi.'
                      }
                    />
                  )}
                />
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <div className="flex items-center gap-2">
                  <Gift size={16} className="text-[var(--module-primary)]" />
                  <h4 className="font-bold text-slate-900 text-sm">Punya Kode Referral?</h4>
                  <span className="text-2xs text-slate-500 font-medium">(Opsional)</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {referralLocked
                    ? 'Kode referral sudah tersimpan dan tidak dapat diganti.'
                    : 'Masukkan kode rujukan dari mahasiswa/alumni jika Anda mendaftar melalui rekomendasi mereka. Kode hanya dapat diisi sekali.'}
                </p>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Kode Referral"
                      placeholder="REF-A1B2C3"
                      error={errors.used_referral_code?.message}
                      className="font-mono tracking-wider uppercase"
                      {...register('used_referral_code')}
                      readOnly={referralLocked}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0"
                    icon={<Search size={16} />}
                    onClick={checkReferralCode}
                    disabled={referralLocked}
                    loading={referralCheck.status === 'checking'}
                  >
                    Cek
                  </Button>
                </div>
                {referralCheck.status === 'valid' && (
                  <p className="text-xs text-[var(--module-primary)] font-semibold flex items-center gap-2">
                    <CheckCircle2 size={16} /> Valid — direferensikan oleh {referralCheck.name}.
                  </p>
                )}
                {referralCheck.status === 'invalid' && (
                  <p className="text-xs text-[var(--danger)] font-semibold flex items-center gap-2">
                    <XCircle size={16} /> {referralCheck.message}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── STEP 2: BIODATA DIRI ────────────────────────────────────── */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <User size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Biodata Identitas Diri</h3>
                  <p className="text-xs text-slate-500">Isi data pribadi lengkap sesuai Kartu Tanda Penduduk (KTP) / Ijazah.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Input
                  label="Nama Lengkap *"
                  placeholder="Sesuai ijazah tanpa gelar"
                  error={errors.nama_lengkap?.message}
                  {...register('nama_lengkap')}
                />
                <Controller
                  name="kewarganegaraan_id"
                  control={control}
                  render={({ field }) => (
                    <AsyncSelect
                      label="Kewarganegaraan *"
                      loadOptions={async (search) => {
                        const options = nationalityOptions.length ? nationalityOptions : await fetchNationalityOptions();
                        return options
                          .filter((option) => `${option.label} ${option.code}`.toLowerCase().includes(search.toLowerCase()))
                          .map(({ value, label }) => ({ value, label }));
                      }}
                      defaultOptions
                      value={field.value}
                      onChange={(option: { value: string } | null) => {
                        const selected = nationalityOptions.find((item) => item.value === String(option?.value || ''));
                        field.onChange(selected?.value || '');
                        setValue('kewarganegaraan', selected?.code || '');
                        if (selected?.code === 'WNA') setValue('nik', '');
                        if (selected?.code === 'WNI') {
                          setValue('nomor_paspor', '');
                          setValue('negara_penerbit_paspor', '');
                        }
                      }}
                      error={errors.kewarganegaraan_id?.message}
                      placeholder="Pilih kewarganegaraan"
                    />
                  )}
                />
              </div>

              {isWna ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Input
                    label="Nomor Paspor *"
                    placeholder="Nomor paspor yang masih berlaku"
                    maxLength={50}
                    error={errors.nomor_paspor?.message}
                    {...register('nomor_paspor')}
                  />
                  <Input
                    label="Negara Penerbit Paspor *"
                    placeholder="Contoh: Malaysia"
                    error={errors.negara_penerbit_paspor?.message}
                    {...register('negara_penerbit_paspor')}
                  />
                  <Input
                    label="Negara Kewarganegaraan *"
                    placeholder="Contoh: Malaysia"
                    error={errors.negara_kewarganegaraan?.message}
                    {...register('negara_kewarganegaraan')}
                  />
                  <Input
                    label="Kode Negara (ISO 2 Huruf) *"
                    placeholder="Contoh: MY"
                    maxLength={2}
                    error={errors.kode_negara_kewarganegaraan?.message}
                    {...register('kode_negara_kewarganegaraan')}
                  />
                </div>
              ) : (
                <Input
                  label="NIK (Nomor Induk Kependudukan) *"
                  placeholder="16 digit NIK sesuai KTP/KK"
                  maxLength={16}
                  error={errors.nik?.message}
                  {...register('nik')}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <Input
                  label="Tempat Lahir *"
                  placeholder="Kota/Kabupaten lahir"
                  error={errors.tempat_lahir?.message}
                  {...register('tempat_lahir')}
                />
                <Input
                  type="date"
                  label="Tanggal Lahir *"
                  error={errors.tanggal_lahir?.message}
                  {...register('tanggal_lahir')}
                />
                <Controller
                  name="jenis_kelamin"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Jenis Kelamin *"
                      options={[
                        { value: 'L', label: 'Laki-Laki' },
                        { value: 'P', label: 'Perempuan' },
                      ]}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="-- Pilih --"
                      error={errors.jenis_kelamin?.message}
                    />
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <Controller
                  name="status_sipil"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Status Sipil *"
                      placeholder="-- Pilih Status Sipil --"
                      options={STATUS_SIPIL_OPTIONS}
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.status_sipil?.message}
                    />
                  )}
                />
                <Controller
                  name="agama"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Agama"
                      placeholder="-- Pilih Agama --"
                      options={AGAMA_OPTIONS}
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.agama?.message}
                    />
                  )}
                />
              </div>

            </div>
          )}

          {/* ── STEP 3: KONTAK & ALAMAT ─────────────────────────────────── */}
          {currentStep === 3 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <MapPin size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Data Kontak &amp; Alamat Tinggal</h3>
                  <p className="text-xs text-slate-500">Nomor kontak aktif dan domisili tempat tinggal pendaftar saat ini.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Input
                  label="No. Telepon / HP *"
                  type="tel"
                  placeholder="Contoh: 081234567890"
                  error={errors.no_hp?.message}
                  {...register('no_hp')}
                />
              </div>

              <SpmbResidenceFields control={control} setValue={setValue} errors={errors} isWna={isWna} />

              <Textarea
                label="Alamat Lengkap *"
                placeholder={hasIndonesianResidence ? 'Jalan, No. Rumah, RT/RW, Kelurahan/Desa' : 'Street address, building, unit, postal details'}
                rows={3}
                error={errors.alamat?.message}
                {...register('alamat')}
              />
            </div>
          )}

          {/* ── STEP 4: RIWAYAT AKADEMIK ─────────────────────────────────── */}
          {currentStep === 4 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Riwayat Pendidikan Sekolah Asal</h3>
                  <p className="text-xs text-slate-500">Informasi SMA / SMK / MA / Sekolah sederajat tempat Anda lulus.</p>
                </div>
              </div>

              <div className="mb-4">
                <Controller
                  name="asal_lulusan"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Asal Lulusan *"
                      placeholder="-- Pilih Asal Lulusan --"
                      options={ASAL_LULUSAN_OPTIONS}
                      value={field.value}
                      onChange={field.onChange}
                      isDisabled={!ptEnabled}
                      hint={ptEnabled ? undefined : 'Jalur pendaftaran yang dipilih hanya menerima lulusan sekolah.'}
                      error={errors.asal_lulusan?.message}
                    />
                  )}
                />
              </div>

              {watch('asal_lulusan') === 'sekolah' ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Controller
                      name="asal_sekolah"
                      control={control}
                      render={({ field }) => (
                        <AsyncSelect
                          label="Nama Sekolah Asal"
                          required
                          isCreatable
                          loadOptions={spmbReferenceService.searchSchools}
                          value={field.value}
                          onChange={(option: SelectOption | null) => {
                            const school = option as (SelectOption & { address?: string; __isNew__?: boolean }) | null;
                  if (school?.__isNew__) {
                    spmbReferenceService.createSchool(String(school.value))
                      .then(({ created }) => toast.success(created ? 'Sekolah baru disimpan ke master sekolah.' : 'Sekolah sudah ada di master sekolah.'))
                      .catch(() => toast.error('Gagal menyimpan sekolah baru ke master sekolah.'));
                  }
                            field.onChange(school?.value || '');
                            if (school?.address) setValue('alamat_sekolah', school.address);
                          }}
                          placeholder="Cari atau ketik nama sekolah"
                          error={errors.asal_sekolah?.message}
                        />
                      )}
                    />
                  </div>

                  <Textarea
                    label="Alamat Sekolah *"
                    placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten"
                    rows={2}
                    error={errors.alamat_sekolah?.message}
                    {...register('alamat_sekolah')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <Input
                      label="Jurusan Sekolah *"
                      placeholder="IPA / IPS / RPL / TKJ"
                      error={errors.jurusan_sekolah?.message}
                      {...register('jurusan_sekolah')}
                    />
                    <Input
                      label="Tahun Lulus *"
                      placeholder="2024 / 2025"
                      error={errors.tahun_lulus?.message}
                      {...register('tahun_lulus')}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Input
                      label="Asal Perguruan Tinggi *"
                      placeholder="Nama Kampus Asal"
                      error={errors.asal_pt?.message}
                      {...register('asal_pt')}
                    />
                      <Controller
                        name="jenis_pt"
                        control={control}
                        render={({ field }) => (
                          <Select
                            label="Jenis Perguruan Tinggi *"
                            placeholder="-- Pilih Jenis PT --"
                            options={JENIS_PT_OPTIONS}
                            value={field.value}
                            onChange={field.onChange}
                            error={errors.jenis_pt?.message}
                          />
                        )}
                      />
                  </div>

                  <Textarea
                    label="Alamat Perguruan Tinggi *"
                    placeholder="Alamat lengkap PT Asal"
                    rows={2}
                    error={errors.alamat_pt?.message}
                    {...register('alamat_pt')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <Controller
                        name="jenjang_pt"
                        control={control}
                        render={({ field }) => (
                          <Select
                            label="Jenjang Program Studi *"
                            placeholder="-- Pilih Jenjang --"
                            options={JENJANG_PT_OPTIONS}
                            value={field.value}
                            onChange={field.onChange}
                            error={errors.jenjang_pt?.message}
                          />
                        )}
                      />
                    <Input
                      label="Program Studi *"
                      placeholder="Nama Program Studi Asal"
                      error={errors.progdi_pt?.message}
                      {...register('progdi_pt')}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <Input
                      label="IPK *"
                      placeholder="Contoh: 3.50"
                      type="number"
                      step="0.01"
                      error={errors.ipk_pt?.message}
                      {...register('ipk_pt')}
                    />
                    <Input
                      label="NIM *"
                      placeholder="Nomor Induk Mahasiswa"
                      error={errors.nim_pt?.message}
                      {...register('nim_pt')}
                    />
                    <Input
                      label="Tahun Lulus/Keluar *"
                      placeholder="2024"
                      error={errors.tahun_lulus_pt?.message}
                      {...register('tahun_lulus_pt')}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── STEP 5: DATA ORANG TUA / WALI ────────────────────────────── */}
          {currentStep === 5 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Users size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Data Orang Tua / Wali</h3>
                  <p className="text-xs text-slate-500">Informasi identitas ayah dan ibu kandung atau wali calon mahasiswa.</p>
                </div>
              </div>

              <div className="space-y-4 p-4 bg-slate-50/70 border border-slate-100 rounded-xl">
                <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                  Biodata Utama &amp; Alamat Orang Tua / Penanggung Jawab
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <p className="text-xs text-slate-600">Lengkapi nama dan nomor telepon Ayah, Ibu, atau Wali pada bagian masing-masing.</p>
                </div>
                <Textarea
                  label="Alamat Orang Tua *"
                  placeholder="Alamat lengkap tempat tinggal orang tua"
                  rows={2}
                  error={errors.alamat_ortu?.message}
                  {...register('alamat_ortu')}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4 p-4 bg-slate-50/70 border border-slate-100 rounded-xl">
                  <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                    Informasi Ayah Kandung
                  </h4>
                  <Input
                    label="Nama Ayah *"
                    placeholder="Nama lengkap Ayah kandung"
                    error={errors.nama_ayah?.message}
                    {...register('nama_ayah')}
                  />
                  <Controller name="pekerjaan_ayah" control={control} render={({ field }) => (
                    <Select label="Pekerjaan Ayah" options={PEKERJAAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                  <Input label="Nomor Telepon Ayah" type="tel" {...register('telepon_ayah')} />
                  <Controller name="penghasilan_ayah" control={control} render={({ field }) => (
                    <Select label="Penghasilan Ayah" options={PENGHASILAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                </div>

                <div className="space-y-4 p-4 bg-slate-50/70 border border-slate-100 rounded-xl">
                  <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                    Informasi Ibu Kandung
                  </h4>
                  <Input
                    label="Nama Ibu *"
                    placeholder="Nama lengkap Ibu kandung"
                    error={errors.nama_ibu?.message}
                    {...register('nama_ibu')}
                  />
                  <Controller name="pekerjaan_ibu" control={control} render={({ field }) => (
                    <Select label="Pekerjaan Ibu" options={PEKERJAAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                  <Input label="Nomor Telepon Ibu" type="tel" {...register('telepon_ibu')} />
                  <Controller name="penghasilan_ibu" control={control} render={({ field }) => (
                    <Select label="Penghasilan Ibu" options={PENGHASILAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                </div>
              </div>

              <div className="space-y-4 p-4 bg-slate-50/70 border border-slate-100 rounded-xl">
                <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">Informasi Wali</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label="Nama Wali" {...register('nama_wali')} />
                  <Input label="Nomor Telepon Wali" type="tel" {...register('telepon_wali')} />
                  <Controller name="pekerjaan_wali" control={control} render={({ field }) => (
                    <Select label="Pekerjaan Wali" options={PEKERJAAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                  <Controller name="penghasilan_wali" control={control} render={({ field }) => (
                    <Select label="Penghasilan Wali" options={PENGHASILAN_OPTIONS} value={field.value} onChange={field.onChange} />
                  )} />
                </div>
              </div>

              <div className="space-y-4 p-4 bg-slate-50/70 border border-slate-100 rounded-xl">
                <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                  Informasi Tambahan &amp; Sumber Informasi
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Controller
                    name="info_daftar"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label="Info Pendaftaran *"
                        placeholder="-- Pilih Sumber Info --"
                        options={INFO_DAFTAR_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.info_daftar?.message}
                      />
                    )}
                  />
                  <Input
                    label="Keterangan Info *"
                    placeholder="Isi rincian sumber info atau tanda (-)"
                    error={errors.ket_info_daftar?.message}
                    {...register('ket_info_daftar')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 6: REVIEW KONFIRMASI ────────────────────────────────── */}
          {currentStep === 6 && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <CheckSquare size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Konfirmasi Review Pendaftaran</h3>
                  <p className="text-xs text-slate-500">Periksa kembali seluruh rangkuman data Anda sebelum dikirim. Unggah berkas bersifat opsional.</p>
                </div>
              </div>

              {/* Review Summary Grid */}
              <div className="space-y-4 text-sm">
                {/* Step 1 Review */}
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                      1. Jalur &amp; Gelombang
                    </span>
                    <button type="button" onClick={() => setCurrentStep(1)} className="text-xs font-semibold hover:underline flex items-center gap-1 text-[var(--module-primary)]">
                      <Edit3 size={12} /> Edit
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div><span className="text-slate-400">Jalur:</span> <span className="font-semibold text-slate-800">{selectedJalurObj?.nama || '-'}</span></div>
                    <div><span className="text-slate-400">Gelombang:</span> <span className="font-semibold text-slate-800">{selectedGelombangObj?.nama || '-'}</span></div>
                    <div className="sm:col-span-2"><span className="text-slate-400">Prodi Pilihan:</span> <span className="font-semibold text-slate-800">{selectedProdiObj?.nama || '-'}</span></div>
                  </div>
                </div>

                {/* Step 2 Review */}
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                      2. Biodata Diri
                    </span>
                    <button type="button" onClick={() => setCurrentStep(2)} className="text-xs font-semibold hover:underline flex items-center gap-1 text-[var(--module-primary)]">
                      <Edit3 size={12} /> Edit
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div><span className="text-slate-400">Nama:</span> <span className="font-semibold text-slate-800">{formValues.nama_lengkap || '-'}</span></div>
                    <div><span className="text-slate-400">{isWna ? 'Paspor:' : 'NIK:'}</span> <span className="font-semibold text-slate-800">{isWna ? formValues.nomor_paspor || '-' : formValues.nik || '-'}</span></div>
                    <div><span className="text-slate-400">Kewarganegaraan:</span> <span className="font-semibold text-slate-800">{nationalityOptions.find((option) => option.value === nationalityId)?.label || '-'}</span></div>
                    <div><span className="text-slate-400">TTL:</span> <span className="font-semibold text-slate-800">{formValues.tempat_lahir}, {formValues.tanggal_lahir}</span></div>
                    <div><span className="text-slate-400">Gender:</span> <span className="font-semibold text-slate-800">{formValues.jenis_kelamin === 'L' ? 'Laki-Laki' : 'Perempuan'}</span></div>
                  </div>
                </div>

                {/* Step 3 & 4 Review */}
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                      3 &amp; 4. Kontak &amp; Akademik
                    </span>
                    <button type="button" onClick={() => setCurrentStep(3)} className="text-xs font-semibold hover:underline flex items-center gap-1 text-[var(--module-primary)]">
                      <Edit3 size={12} /> Edit
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {formValues.asal_lulusan === 'sekolah' ? (
                      <div><span className="text-slate-400">Sekolah Asal:</span> <span className="font-semibold text-slate-800">{formValues.asal_sekolah || '-'}</span></div>
                    ) : (
                      <div><span className="text-slate-400">PT Asal:</span> <span className="font-semibold text-slate-800">{formValues.asal_pt || '-'}</span></div>
                    )}
                    <div className="sm:col-span-2"><span className="text-slate-400">Alamat:</span> <span className="font-semibold text-slate-800">{[formValues.alamat, formValues.kecamatan, formValues.kota_kabupaten, formValues.provinsi, formValues.negara_domisili].filter(Boolean).join(', ') || '-'}</span></div>
                  </div>
                </div>

                {/* Referral Review */}
                {formValues.used_referral_code ? (
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Kode Referral
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={<Edit2 size={16} />}
                        onClick={() => setCurrentStep(1)}
                      >
                        Edit
                      </Button>
                    </div>
                    <div className="text-xs">
                      <span className="font-mono font-bold text-slate-800">{formValues.used_referral_code}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Kode diskon & nominal pendaftaran: ditempatkan di langkah terakhir */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Tag size={16} className="text-[var(--module-primary)]" />
                  <h4 className="font-bold text-slate-900 text-sm">Kode Diskon Pendaftaran</h4>
                  <span className="text-2xs text-slate-500 font-medium">(Opsional)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Kode hanya mengurangi komponen Master Biaya SPMB yang ditandai sebagai beban pendaftaran. Komponen daftar ulang tidak termasuk.
                </p>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Kode Diskon"
                      placeholder="Masukkan kode diskon"
                      className="font-mono uppercase tracking-wider"
                      disabled={discountLocked}
                      error={errors.kode_diskon?.message}
                      {...register('kode_diskon')}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0"
                    icon={<Search size={16} />}
                    onClick={checkDiscountCode}
                    loading={discountCheck.status === 'checking'}
                  >
                    Cek
                  </Button>
                </div>
                {discountLocked ? (
                  <p className="text-2xs text-slate-500">
                    Invoice pendaftaran sudah terbit. Kode diskon tidak dapat ditambah atau diganti.
                  </p>
                ) : discountCodeValue ? (
                  <p className="text-2xs text-slate-500">
                    Kode tersimpan sebagai pilihan draft dan belum memakai kuota. Kode baru diklaim saat invoice diterbitkan.
                  </p>
                ) : null}
                {discountCheck.status === 'valid' && discountCheck.preview && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex flex-col gap-2">
                    <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={15} />{discountCheck.message}</p>
                    <p>Potongan: <strong>Rp {Number(discountCheck.preview.nominal_diskon).toLocaleString('id-ID')}</strong></p>
                    {Number(discountCheck.preview.nominal_diskon_daftar_ulang) > 0 && (
                      <p>Perkiraan potongan saat daftar ulang: <strong>Rp {Number(discountCheck.preview.nominal_diskon_daftar_ulang).toLocaleString('id-ID')}</strong></p>
                    )}
                    {(discountCheck.preview.rincian || []).map((line) => (
                      <p key={`${line.tahap}-${line.komponen_biaya_id}`}>{line.nama} ({line.tahap === 'pendaftaran' ? 'pendaftaran' : 'daftar ulang'}): Rp {Number(line.nominal_diskon).toLocaleString('id-ID')}</p>
                    ))}
                    <p>Total komponen pendaftaran setelah potongan: <strong>Rp {Number(discountCheck.preview.total_setelah_diskon).toLocaleString('id-ID')}</strong></p>
                  </div>
                )}
                {discountCheck.status === 'invalid' && (
                  <p className="flex items-center gap-2 text-xs font-semibold text-[var(--danger)]"><XCircle size={15} />{discountCheck.message}</p>
                )}
              </div>

              {selectedJalur && selectedGelombang && (() => {
                const invoice = tagihanTerbit.filter((item) => item.tagihan.tipe_referensi !== 'spmb_daftar_ulang');
                const adaInvoice = invoice.length > 0;
                const potongan = adaInvoice
                  ? invoice.reduce((sum, { tagihan }) => sum + Number(tagihan.total_potongan || 0), 0)
                  : discountCheck.status === 'valid' ? Number(discountCheck.preview?.nominal_diskon || 0) : 0;
                const adminTermasuk = invoice.reduce((sum, item) => sum + Number(item.biaya_admin_termasuk || 0), 0);
                const bruto = adaInvoice
                  ? invoice.reduce((sum, { tagihan }) => sum + Number(tagihan.total_tagihan || 0) + Number(tagihan.total_denda || 0), 0) - adminTermasuk
                  : tarif;
                const nominal = adaInvoice
                  ? Math.max(0, bruto - potongan)
                  : potongan > 0 ? Number(discountCheck.preview?.total_setelah_diskon || 0) : tarif;
                const admin = !adaInvoice
                  ? (nominal > 0 ? biayaAdmin : biayaAdminTetap)
                  : adminTermasuk + invoice.reduce((sum, { tagihan }) => nominal > 0 && tagihan.payment_gateway_name === 'bsn_h2h'
                    ? sum + Number(tagihan.h2h_admin_fee ?? biayaAdmin) : sum, 0);
                return (
                <div className="p-4 rounded-xl border border-[var(--module-primary-subtle)] bg-[var(--module-primary-subtle)]">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Rincian Beban Awal Pendaftaran</h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Komponen biaya yang dibebankan saat pendaftaran untuk jalur <strong className="text-slate-800">{selectedJalurObj?.nama}</strong>.
                      </p>
                    </div>
                    <div className="text-lg font-extrabold text-[var(--module-primary)]">
                      {loadingTarif ? <Loader2 size={16} className="animate-spin" /> : !adaInvoice && tarif <= 0 ? 'Belum diatur' : potongan > 0 ? (
                        <span className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold text-slate-400 line-through">Rp {bruto.toLocaleString('id-ID')}</span>
                          <span>Rp {nominal.toLocaleString('id-ID')}</span>
                        </span>
                      ) : `Rp ${nominal.toLocaleString('id-ID')}`}
                    </div>
                  </div>

                  {bebanPendaftaran.length > 0 && (
                    <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--module-primary-subtle)] pt-4">
                      {bebanPendaftaran.map((item) => (
                        <li key={item.komponen_biaya_id} className="flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-700">
                            {item.nama} <span className="text-slate-400 font-mono">({item.kode})</span>
                          </span>
                          <span className="font-semibold text-slate-800">
                            Rp {Number(item.nominal).toLocaleString('id-ID')}
                          </span>
                        </li>
                      ))}
                      {potongan > 0 && (
                        <li className="flex items-center justify-between gap-3 text-xs text-emerald-700">
                          <span>{adaInvoice ? 'Potongan pada invoice' : <>Potongan kode diskon <span className="font-mono">({discountCheck.preview?.kode})</span></>}</span>
                          <span className="font-semibold">- Rp {potongan.toLocaleString('id-ID')}</span>
                        </li>
                      )}
                    </ul>
                  )}

                  {(adaInvoice || tarif > 0) && (
                      <dl className="mt-4 flex flex-col gap-2 border-t border-[var(--module-primary-subtle)] pt-4 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-slate-700">Nominal Biaya Pendaftaran</dt>
                          <dd className="font-semibold text-slate-800">Rp {nominal.toLocaleString('id-ID')}</dd>
                        </div>
                        {admin > 0 && (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-slate-700">Nominal Biaya Admin (Payment Gateway)</dt>
                            <dd className="font-semibold text-slate-800">Rp {admin.toLocaleString('id-ID')}</dd>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <dt className="font-bold text-slate-900">Total Pembayaran</dt>
                          <dd className="font-extrabold text-[var(--module-primary)]">Rp {(nominal + admin).toLocaleString('id-ID')}</dd>
                        </div>
                      </dl>
                  )}

                  {totalBebanDaftarUlang > 0 && (() => {
                    const potonganKode = discountCheck.status === 'valid' ? Number(discountCheck.preview?.nominal_diskon_daftar_ulang || 0) : 0;
                    const bersih = Math.max(0, totalBebanDaftarUlang - potonganGelombang - potonganKode);
                    const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
                    return (
                      <div className="mt-4 flex flex-col gap-2 text-2xs text-slate-500">
                        <p>
                          Komponen lain (
                          {bersih < totalBebanDaftarUlang && <span className="line-through mr-1">{rupiah(totalBebanDaftarUlang)}</span>}
                          <strong className="text-slate-700">{rupiah(bersih)}</strong>) dibebankan saat daftar ulang.
                        </p>
                        {potonganGelombang > 0 && <p className="text-emerald-700">Potongan gelombang: - {rupiah(potonganGelombang)}</p>}
                        {potonganKode > 0 && <p className="text-emerald-700">Potongan kode diskon: - {rupiah(potonganKode)}</p>}
                      </div>
                    );
                  })()}

                  {biayaSource !== 'master' && (
                    <p className="mt-3 text-2xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Komponen beban pendaftaran belum dikonfigurasi di Master Biaya SPMB untuk tipe jalur dan program studi ini. Tagihan belum dapat diterbitkan.
                    </p>
                  )}
                </div>
                );
              })()}

              {!isEditingBiodata && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <DokumenUploadPanel
                    documents={berkasRequirements}
                    loading={loadingBerkas}
                    uploadedBerkas={uploadedBerkas}
                    onUpload={handleFileUpload}
                    uploadingState={uploadingState}
                  />
                </div>
              )}

              {/* Final Warning Box */}
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-3 text-rose-900">
                <AlertTriangle size={20} className="text-rose-600 flex-shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold mb-1">Perhatian Sebelum Mengirim:</p>
                  <p>
                    Pastikan seluruh data yang diisikan adalah benar. Setelah menekan tombol kirim,
                    tagihan Virtual Account pendaftaran akan otomatis diterbitkan.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Wizard Bottom Navigation Buttons ────────────────────────── */}
          <div className="flex items-center justify-between pt-6 border-t border-slate-100 gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handlePrevStep}
              disabled={currentStep === 1 || loading}
              icon={<ArrowLeft size={16} />}
            >
              Kembali
            </Button>

            {currentStep < STEPS.length ? (
              <Button 
                type="button" 
                variant="primary" 
                onClick={handleNextStep}
                loading={savingStepLoading}
                disabled={savingStepLoading}
              >
                <span>{savingStepLoading ? 'Menyimpan...' : 'Lanjut'}</span>
                {!savingStepLoading && <ArrowRight size={16} />}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                loading={loading}
                disabled={!isMounted || loading}
                icon={<CheckCircle2 size={16} />}
              >
                {loading ? 'Mengirim Pendaftaran...' : 'Konfirmasi & Kirim Pendaftaran'}
              </Button>
            )}
          </div>

        </form>
      </div>
    </div>
  );
}
