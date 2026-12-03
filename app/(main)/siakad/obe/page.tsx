'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
Award,
  BookOpen,
  Target,
  FileText,
  CheckCircle2,
  AlertCircle,
  Plus,
  Edit3,
  Trash2,
  Search,
  Eye,
  Check,
  X,
  Printer,
  Calendar,
  Layers,
  Sparkles,
  BarChart3,
  TrendingUp,
  Clock,
  Send,
  MoreVertical,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SIAKAD_OPTION_TYPES, useSiakadOptions } from '@/lib/siakad-options';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { ObeMasterSection } from '@/components/siakad/ObeMasterSection';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';

export type ObeTabKey =
  | 'dashboard'
  | 'audit_pemetaan'
  | 'grafik_capaian'
  | 'master_kurikulum'
  | 'cpl'
  | 'cpmk'
  | 'rps'
  | 'profil_lulusan'
  | 'bahan_kajian'
  | 'kepatuhan_dosen';

export interface ObeWorkspaceProps {
  initialTab?: ObeTabKey;
  visibleTabs?: ObeTabKey[];
  title?: string;
  description?: string;
  breadcrumbLabel?: string;
  requiredPermission?: string;
}

export function ObeWorkspace({
  initialTab = 'dashboard',
  visibleTabs = [
    'dashboard',
    'master_kurikulum',
    'audit_pemetaan',
    'grafik_capaian',
    'cpl',
    'cpmk',
    'rps',
    'profil_lulusan',
    'bahan_kajian',
    'kepatuhan_dosen',
  ],
  title = 'Kurikulum & Rencana Pembelajaran Semester (RPS OBE)',
  description = 'Perumusan CPL, penurunan CPMK, penyusunan rancangan pembelajaran (RPS 16 Minggu), dan verifikasi Kaprodi.',
  breadcrumbLabel = 'Kurikulum OBE',
  requiredPermission,
}: ObeWorkspaceProps) {
  const router = useRouter();
  const { user, hasRole, hasPermission, isSuperAdmin } = useAuth();
  // Akun dianggap Admin OBE jika terdaftar di siakad_admin_prodis secara aktif
  const userAdminProdis = ((user as any)?.siakad_admin_prodis || (user as any)?.siakadAdminProdis || []).filter((p: any) => p.is_active !== false);
  const isAdminObe = userAdminProdis.length > 0;
  // Hak verifikasi RPS diperoleh jika user adalah SuperAdmin atau memiliki wewenang can_approve_rps pada prodi penugasan
  const canApproveRps = isSuperAdmin || userAdminProdis.some((p: any) => p.can_approve_rps !== false);

  // Pengecekan izin: hanya superadmin, akun yang diplot sebagai Admin OBE di prodi, atau permission eksplisit
  const isAllowed =
    isSuperAdmin ||
    isAdminObe ||
    (requiredPermission ? hasPermission(requiredPermission) : false);
  const [activeTab, setActiveTab] = useState<ObeTabKey>(
    visibleTabs.includes(initialTab) ? initialTab : visibleTabs[0]
  );
  const [prodis, setProdis] = useState<any[]>([]);
  const [selectedProdiId, setSelectedProdiId] = useState<number | ''>('');
  const [loading, setLoading] = useState(true);

  // Dashboard Data
  const [dashboardData, setDashboardData] = useState<any | null>(null);

  // Audit Pemetaan Data
  const [auditData, setAuditData] = useState<any | null>(null);
  const [filterAuditStatus, setFilterAuditStatus] = useState<string>('all');
  const [searchAuditMk, setSearchAuditMk] = useState<string>('');

  // Kepatuhan / Ketertiban Dosen Nilai Data
  const [kepatuhanData, setKepatuhanData] = useState<any | null>(null);

  // Grafik Capaian CPL/CPMK (bar + drill-down)
  const [grafikCpl, setGrafikCpl] = useState<any[]>([]);
  const [grafikCpmk, setGrafikCpmk] = useState<any[]>([]);
  const [grafikAngkatan, setGrafikAngkatan] = useState<string>('');
  const [grafikTaId, setGrafikTaId] = useState<string>('');
  const [grafikMkId, setGrafikMkId] = useState<string>('');
  const [tahunList, setTahunList] = useState<any[]>([]);
  const [drillMkId, setDrillMkId] = useState<number | null>(null);

  // Dosen murni: hanya MK yang diajarnya (mendukung lintas prodi)
  const isDosenOnly = hasRole('dosen') && !isSuperAdmin && !isAdminObe;
  // Verifikator RPS: SuperAdmin atau personel prodi dengan wewenang can_approve_rps dari database
  const isRpsVerifier = isSuperAdmin || canApproveRps;
  const [taughtMkIds, setTaughtMkIds] = useState<number[]>([]);
  const [taughtLoaded, setTaughtLoaded] = useState(false);

  useEffect(() => {
    if (!isDosenOnly) {
      setTaughtLoaded(true);
      return;
    }
    siakadService
      .getKelas({ my_teaching_only: true, per_page: 200 })
      .then((res) => {
        const ids: number[] = (res.data || []).map((k: any) => Number(k.mata_kuliah_id)).filter(Boolean);
        setTaughtMkIds([...new Set(ids)]);
      })
      .catch(() => setTaughtMkIds([]))
      .finally(() => setTaughtLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDosenOnly]);


  const fetchGrafik = async () => {
    try {
      setLoading(true);
      const [cplRes, cpmkRes, taRes, mkRes] = await Promise.all([
        siakadService.getGrafikCpl({
          program_studi_id: selectedProdiId || undefined,
          angkatan: grafikAngkatan ? Number(grafikAngkatan) : undefined,
          tahun_akademik_id: grafikTaId ? Number(grafikTaId) : undefined,
        }),
        siakadService.getGrafikCpmk({
          program_studi_id: selectedProdiId || undefined,
          mata_kuliah_id: grafikMkId ? Number(grafikMkId) : undefined,
          angkatan: grafikAngkatan ? Number(grafikAngkatan) : undefined,
          tahun_akademik_id: grafikTaId ? Number(grafikTaId) : undefined,
        }),
        siakadService.getTahunAkademiks().catch(() => null),
        siakadService.getMataKuliahs({ program_studi_id: selectedProdiId || undefined, per_page: 200 }).catch(() => null),
      ]);
      if (cplRes.data) setGrafikCpl(Array.isArray(cplRes.data) ? cplRes.data : []);
      if (cpmkRes.data) setGrafikCpmk(Array.isArray(cpmkRes.data) ? cpmkRes.data : []);
      if (taRes?.data) setTahunList(taRes.data);
      if (mkRes?.data) setMatakuliahList(Array.isArray(mkRes.data) ? mkRes.data : []);
    } catch {
      toast.error('Gagal memuat grafik capaian');
    } finally {
      setLoading(false);
    }
  };

  // CPL Data
  const [cplList, setCplList] = useState<any[]>([]);
  const [isCplModalOpen, setIsCplModalOpen] = useState(false);
  const [editingCpl, setEditingCpl] = useState<any | null>(null);
  const [cplForm, setCplForm] = useState({
    program_studi_id: 1,
    kode_cpl: '',
    kategori: '',
    deskripsi: '',
  });
  const kategoriCplOptions = useSiakadOptions(SIAKAD_OPTION_TYPES.KATEGORI_CPL);

  // CPMK Data
  const [matakuliahList, setMatakuliahList] = useState<any[]>([]);
  const mkTerlihat = isDosenOnly ? matakuliahList.filter((m: any) => taughtMkIds.includes(m.id)) : matakuliahList;
  const [selectedMkId, setSelectedMkId] = useState<number | ''>('');
  const [cpmkList, setCpmkList] = useState<any[]>([]);
  const [isCpmkModalOpen, setIsCpmkModalOpen] = useState(false);
  const [editingCpmk, setEditingCpmk] = useState<any | null>(null);
  const [cpmkForm, setCpmkForm] = useState({
    mata_kuliah_id: 1,
    cpl_id: '',
    kode_cpmk: '',
    deskripsi: '',
    bobot_persentase: 30,
  });

  // RPS Data
  const [rpsList, setRpsList] = useState<any[]>([]);
  const [selectedRpsDetail, setSelectedRpsDetail] = useState<any | null>(null);
  const [isRpsDetailOpen, setIsRpsDetailOpen] = useState(false);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [savingVerif, setSavingVerif] = useState(false);
  const [isPrintRpsOpen, setIsPrintRpsOpen] = useState(false);

  const [saving, setSaving] = useState(false);

  // Profil Lulusan States
  const [plList, setPlList] = useState<any[]>([]);
  const [isPlModalOpen, setIsPlModalOpen] = useState(false);
  const [editingPl, setEditingPl] = useState<any | null>(null);
  const [plForm, setPlForm] = useState({
    kode_pl: '',
    nama: '',
    deskripsi: '',
    urutan: 1,
  });
  const [isMapCplModalOpen, setIsMapCplModalOpen] = useState(false);
  const [selectedPlForMapping, setSelectedPlForMapping] = useState<any | null>(null);
  const [selectedCplIds, setSelectedCplIds] = useState<number[]>([]);

  // Bahan Kajian States
  const [bkList, setBkList] = useState<any[]>([]);
  const [isBkModalOpen, setIsBkModalOpen] = useState(false);
  const [editingBk, setEditingBk] = useState<any | null>(null);
  const [bkForm, setBkForm] = useState({
    kode_bk: '',
    nama_bk: '',
    deskripsi: '',
  });
  const [isMapBkModalOpen, setIsMapBkModalOpen] = useState(false);
  const [selectedMkForMapping, setSelectedMkForMapping] = useState<any | null>(null);
  const [selectedBkIds, setSelectedBkIds] = useState<number[]>([]);

  const fetchPl = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getProfilLulusans({
        program_studi_id: selectedProdiId || undefined,
      });
      if (res.data) setPlList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error('Gagal memuat profil lulusan');
    } finally {
      setLoading(false);
    }
  };

  const fetchBk = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getBahanKajians({
        program_studi_id: selectedProdiId || undefined,
      });
      if (res.data) setBkList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error('Gagal memuat bahan kajian');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...plForm,
        program_studi_id: Number(selectedProdiId),
        id: editingPl ? editingPl.id : undefined,
      };
      await siakadService.storeProfilLulusan(payload);
      toast.success(editingPl ? 'Profil lulusan berhasil diperbarui' : 'Profil lulusan berhasil ditambahkan');
      setIsPlModalOpen(false);
      fetchPl();
    } catch (err) {
      toast.error('Gagal menyimpan profil lulusan');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePl = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus profil lulusan ini?')) return;
    try {
      await siakadService.deleteProfilLulusan(id);
      toast.success('Profil lulusan berhasil dihapus');
      fetchPl();
    } catch (err) {
      toast.error('Gagal menghapus profil lulusan');
    }
  };

  const handleSavePlCplMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await siakadService.mapProfilLulusanCpl({
        profil_lulusan_id: selectedPlForMapping.id,
        cpl_ids: selectedCplIds,
      });
      toast.success('Pemetaan Cpl berhasil disimpan');
      setIsMapCplModalOpen(false);
      fetchPl();
    } catch (err) {
      toast.error('Gagal menyimpan pemetaan CPL');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...bkForm,
        program_studi_id: Number(selectedProdiId),
        id: editingBk ? editingBk.id : undefined,
      };
      await siakadService.storeBahanKajian(payload);
      toast.success(editingBk ? 'Bahan kajian berhasil diperbarui' : 'Bahan kajian berhasil ditambahkan');
      setIsBkModalOpen(false);
      fetchBk();
    } catch (err) {
      toast.error('Gagal menyimpan bahan kajian');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBk = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus bahan kajian ini?')) return;
    try {
      await siakadService.deleteBahanKajian(id);
      toast.success('Bahan kajian berhasil dihapus');
      fetchBk();
    } catch (err) {
      toast.error('Gagal menghapus bahan kajian');
    }
  };

  const handleSaveMkBkMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await siakadService.mapMataKuliahBahanKajian({
        mata_kuliah_id: selectedMkForMapping.id,
        bahan_kajian_ids: selectedBkIds,
      });
      toast.success('Pemetaan Bahan Kajian berhasil disimpan');
      setIsMapBkModalOpen(false);
      fetchMatakuliah();
    } catch (err) {
      toast.error('Gagal menyimpan pemetaan Bahan Kajian');
    } finally {
      setSaving(false);
    }
  };

  const plColumns: ColumnDef<any>[] = [
    {
      key: 'kode_pl',
      label: 'KODE PL',
      render: (row) => <span className="font-mono font-black text-indigo-700 text-xs">{row.kode_pl}</span>,
    },
    {
      key: 'nama',
      label: 'PROFIL LULUSAN',
      render: (row) => <span className="font-bold text-slate-900 text-xs">{row.nama}</span>,
    },
    {
      key: 'deskripsi',
      label: 'DESKRIPSI / RUMUSAN KOMPETENSI',
      render: (row) => <span className="text-slate-700 text-xs leading-relaxed">{row.deskripsi}</span>,
    },
    {
      key: 'cpls',
      label: 'CPL YANG DIDUKUNG',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.cpls?.length > 0 ? (
            row.cpls.map((c: any) => (
              <Badge key={c.id} variant="purple" className="font-bold text-[10px] uppercase">
                {c.kode_cpl}
              </Badge>
            ))
          ) : (
            <span className="text-slate-400 text-2xs italic">Belum terpetakan</span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <div className="flex items-center gap-1.5 justify-end">
          <Button
            variant="outline"
            icon={<Sparkles size={11} />}
            className="text-2xs py-1 px-2.5 h-auto font-black text-amber-700 hover:bg-amber-50 border-amber-200"
            onClick={() => {
              setSelectedPlForMapping(row);
              setSelectedCplIds(row.cpls?.map((c: any) => c.id) || []);
              setIsMapCplModalOpen(true);
            }}
          >
            Petakan CPL
          </Button>
          <Button
            variant="outline"
            icon={<Edit3 size={11} />}
            className="text-2xs py-1 px-2.5 h-auto font-bold text-slate-700"
            onClick={() => {
              setEditingPl(row);
              setPlForm({
                kode_pl: row.kode_pl,
                nama: row.nama,
                deskripsi: row.deskripsi || '',
                urutan: row.urutan || 1,
              });
              setIsPlModalOpen(true);
            }}
          >
            Edit
          </Button>
          <Button
            variant="outline"
            icon={<Trash2 size={11} />}
            className="text-2xs py-1 px-2.5 h-auto font-bold text-red-600 hover:bg-red-50 border-red-200"
            onClick={() => handleDeletePl(row.id)}
          >
            Hapus
          </Button>
        </div>
      ),
    },
  ];

  const bkColumns: ColumnDef<any>[] = [
    {
      key: 'kode_bk',
      label: 'KODE BK',
      render: (row) => <span className="font-mono font-black text-emerald-700 text-xs">{row.kode_bk}</span>,
    },
    {
      key: 'nama_bk',
      label: 'NAMA BAHAN KAJIAN',
      render: (row) => <span className="font-bold text-slate-900 text-xs">{row.nama_bk}</span>,
    },
    {
      key: 'deskripsi',
      label: 'DESKRIPSI BAHAN KAJIAN / KEDALAMAN',
      render: (row) => <span className="text-slate-700 text-xs leading-relaxed">{row.deskripsi}</span>,
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <div className="flex items-center gap-1.5 justify-end">
          <Button
            variant="outline"
            icon={<Edit3 size={11} />}
            className="text-2xs py-1 px-2.5 h-auto font-bold text-slate-700"
            onClick={() => {
              setEditingBk(row);
              setBkForm({
                kode_bk: row.kode_bk,
                nama_bk: row.nama_bk,
                deskripsi: row.deskripsi || '',
              });
              setIsBkModalOpen(true);
            }}
          >
            Edit
          </Button>
          <Button
            variant="outline"
            icon={<Trash2 size={11} />}
            className="text-2xs py-1 px-2.5 h-auto font-bold text-red-600 hover:bg-red-50 border-red-200"
            onClick={() => handleDeleteBk(row.id)}
          >
            Hapus
          </Button>
        </div>
      ),
    },
  ];

  const mkObeColumns: ColumnDef<any>[] = [
    {
      key: 'kode_mk',
      label: 'KODE & MATA KULIAH',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 text-xs block">{row.nama}</span>
          <span className="font-mono text-2xs text-slate-400">{row.kode_mk} • {row.total_sks} SKS • Smt {row.semester_default || '-'}</span>
        </div>
      ),
    },
    {
      key: 'bahan_kajian',
      label: 'BAHAN KAJIAN TERPETAKAN',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.bahan_kajians?.length > 0 ? (
            row.bahan_kajians.map((b: any) => (
              <Badge key={b.id} variant="green" className="font-bold text-[10px] uppercase">
                {b.kode_bk} - {b.nama_bk}
              </Badge>
            ))
          ) : (
            <span className="text-slate-400 text-2xs italic">Belum ada bahan kajian terpetakan</span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'AKSI PEMETAAN',
      align: 'right',
      render: (row) => (
        <Button
          variant="outline"
          icon={<Sparkles size={11} />}
          className="text-2xs py-1 px-2.5 h-auto font-black text-emerald-700 hover:bg-emerald-50 border-emerald-200"
          onClick={() => {
            setSelectedMkForMapping(row);
            setSelectedBkIds(row.bahan_kajians?.map((b: any) => b.id) || []);
            setIsMapBkModalOpen(true);
          }}
        >
          Petakan Bahan Kajian
        </Button>
      ),
    },
  ];

  const fetchProdis = async () => {
    try {
      const res = await siakadService.getProdi();
      if (res.data && res.data.length > 0) {
        setProdis(res.data);
        if (!selectedProdiId) {
          setSelectedProdiId(res.data[0].id);
        }
      }
    } catch (err) {}
  };

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getObeDashboard({
        program_studi_id: selectedProdiId || undefined,
      });
      if (res.data) setDashboardData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCpl = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getCpl({
        program_studi_id: selectedProdiId || undefined,
      });
      if (res.data) setCplList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error('Gagal memuat daftar CPL');
    } finally {
      setLoading(false);
    }
  };

  const fetchMatakuliah = async () => {
    try {
      const res = await siakadService.getMataKuliahs({
        program_studi_id: selectedProdiId || undefined,
        per_page: 200,
      });
      if (res.data) {
        const list = Array.isArray(res.data) ? res.data : [];
        setMatakuliahList(list);
        // Pertahankan MK terpilih (mis. dari tombol "Petakan CPMK" di tab audit)
        // bila masih ada di daftar; hanya default ke pertama bila kosong/tak ada.
        setSelectedMkId((prev) => {
          if (prev && list.some((m: { id: number | string }) => m.id === prev)) return prev;
          return list[0] ? list[0].id : '';
        });
      }
    } catch (err) {}
  };

  const fetchCpmk = async () => {
    if (!selectedMkId) return;
    try {
      setLoading(true);
      const res = await siakadService.getCpmk({
        mata_kuliah_id: selectedMkId,
      });
      if (res.data) setCpmkList(Array.isArray(res.data) ? res.data : []);
      fetchSubCpmk();
    } catch (err) {
      toast.error('Gagal memuat CPMK mata kuliah');
    } finally {
      setLoading(false);
    }
  };

  const fetchRps = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getRps({
        program_studi_id: selectedProdiId || undefined,
      });
      if (res.data) setRpsList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error('Gagal memuat dokumen RPS');
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditPemetaan = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getAuditPemetaan({
        program_studi_id: selectedProdiId ? Number(selectedProdiId) : undefined,
      });
      if (res.data) setAuditData(res.data);
    } catch (err: any) {
      toast.error('Gagal memuat audit pemetaan OBE mata kuliah');
    } finally {
      setLoading(false);
    }
  };

  const fetchKepatuhanDosen = async () => {
    try {
      setLoading(true);
      const res = await siakadService.getDosenKepatuhanNilai();
      if (res.data) setKepatuhanData(res.data);
    } catch (err: any) {
      toast.error('Gagal memuat data ketertiban pengisian nilai dosen');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProdis();
  }, []);

  useEffect(() => {
    if (selectedProdiId) {
      if (activeTab === 'dashboard') fetchDashboard();
      if (activeTab === 'audit_pemetaan') fetchAuditPemetaan();
      if (activeTab === 'grafik_capaian') fetchGrafik();
      if (activeTab === 'kepatuhan_dosen') fetchKepatuhanDosen();
      if (activeTab === 'cpl') fetchCpl();
      if (activeTab === 'cpmk') {
        fetchMatakuliah();
        fetchCpl();
      }
      if (activeTab === 'rps') fetchRps();
      if (activeTab === 'profil_lulusan') fetchPl();
      if (activeTab === 'bahan_kajian') {
        fetchBk();
        fetchMatakuliah();
      }
    }
  }, [selectedProdiId, activeTab]);

  useEffect(() => {
    if (selectedMkId && activeTab === 'cpmk') {
      fetchCpmk();
    }
  }, [selectedMkId, activeTab]);

  // CPL Handlers
  const handleSaveCpl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await siakadService.storeCpl({
        ...cplForm,
        program_studi_id: selectedProdiId,
      });
      toast.success('CPL berhasil disimpan');
      setIsCplModalOpen(false);
      fetchCpl();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Gagal menyimpan CPL');
    } finally {
      setSaving(false);
    }
  };

  // SubCPMK per CPMK (expandable)
  const [subMap, setSubMap] = useState<Record<number, any[]>>({});
  const [subDraft, setSubDraft] = useState<Record<number, { kode: string; deskripsi: string }>>({});
  const [savingSub, setSavingSub] = useState(false);

  const fetchSubCpmk = async () => {
    try {
      const res = await siakadService.getSubCpmk();
      const list: any[] = Array.isArray(res.data) ? res.data : [];
      const grouped: Record<number, any[]> = {};
      list.forEach((s: any) => {
        if (!grouped[s.cpmk_id]) grouped[s.cpmk_id] = [];
        grouped[s.cpmk_id].push(s);
      });
      setSubMap(grouped);
    } catch {
      setSubMap({});
    }
  };

  const handleSaveSub = async (cpmkId: number) => {
    const d = subDraft[cpmkId];
    if (!d?.kode?.trim() || !d?.deskripsi?.trim()) {
      toast.error('Kode dan deskripsi SubCPMK wajib diisi');
      return;
    }
    try {
      setSavingSub(true);
      await siakadService.storeSubCpmk({ cpmk_id: cpmkId, kode_sub_cpmk: d.kode.trim(), deskripsi: d.deskripsi.trim() });
      toast.success('SubCPMK berhasil ditambahkan');
      setSubDraft((prev) => ({ ...prev, [cpmkId]: { kode: '', deskripsi: '' } }));
      fetchSubCpmk();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan SubCPMK');
    } finally {
      setSavingSub(false);
    }
  };

  const handleDeleteSub = async (id: number) => {
    try {
      await siakadService.deleteSubCpmk(id);
      toast.success('SubCPMK dihapus');
      fetchSubCpmk();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus SubCPMK');
    }
  };
  // CPMK Handlers
  const handleSaveCpmk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await siakadService.storeCpmk({
        ...cpmkForm,
        mata_kuliah_id: selectedMkId,
      });
      toast.success('CPMK berhasil disimpan');
      setIsCpmkModalOpen(false);
      fetchCpmk();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Gagal menyimpan CPMK');
    } finally {
      setSaving(false);
    }
  };

  // RPS Approval Handlers
  const handleOpenDetailRps = async (rps: any) => {
    if (!rps?.id) {
      if (rps?.mata_kuliah_id) {
        router.push(`/siakad/obe/rps/kelola/create?mata_kuliah_id=${rps.mata_kuliah_id}`);
      } else {
        toast.error('Dokumen RPS belum dibuat untuk mata kuliah ini.');
      }
      return;
    }
    try {
      const res = await siakadService.showRps(rps.id);
      if (res.data) {
        setSelectedRpsDetail(res.data);
        setIsRpsDetailOpen(true);
      }
    } catch (err) {
      toast.error('Gagal membuka rincian RPS');
    }
  };

  const handleSubmitRpsToKaprodi = async (id: number) => {
    try {
      await siakadService.submitRps(id);
      toast.success('Dokumen RPS berhasil diajukan ke Kaprodi untuk verifikasi');
      fetchRps();
      if (selectedRpsDetail?.id === id) {
        handleOpenDetailRps(selectedRpsDetail);
      }
    } catch (err: any) {
      toast.error('Gagal mengajukan RPS');
    }
  };

  const handleApproveRps = async (id: number, status: 'disetujui' | 'revisi', notes?: string) => {
    try {
      setSavingVerif(true);
      await siakadService.approveRps(id, {
        status,
        catatan_revisi: notes,
      });
      toast.success(status === 'disetujui' ? 'RPS berhasil diverifikasi dan disetujui Kaprodi' : 'Catatan revisi berhasil dikirimkan ke Dosen');
      setIsRevisionModalOpen(false);
      setRevisionNotes('');
      fetchRps();
      if (selectedRpsDetail?.id === id) {
        handleOpenDetailRps(selectedRpsDetail);
      }
    } catch (err: any) {
      toast.error('Gagal memproses approval RPS');
    } finally {
      setSavingVerif(false);
    }
  };

  const selectedProdiObj = prodis.find((p) => p.id === Number(selectedProdiId));

  const cplColumns: ColumnDef<any>[] = [
    {
      key: 'kode_cpl',
      label: 'KODE CPL',
      render: (row) => (
        <span className="font-mono font-black text-primary-700 text-xs">
          {row.kode_cpl}
        </span>
      ),
    },
    {
      key: 'kategori',
      label: 'RANAH / KATEGORI',
      render: (row) => (
        <Badge variant="purple" className="uppercase font-bold text-2xs">
          {row.kategori?.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'deskripsi',
      label: 'DESKRIPSI CAPAIAN PEMBELAJARAN LULUSAN',
      render: (row) => (
        <span className="leading-relaxed font-normal text-slate-800 text-xs">
          {row.deskripsi}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: () => <Badge variant="green">Aktif</Badge>,
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <Button
          variant="outline"
          icon={<Edit3 size={12} />}
          className="text-2xs py-1 px-2.5 h-auto font-bold"
          onClick={() => {
            setEditingCpl(row);
            setCplForm({
              program_studi_id: row.program_studi_id,
              kode_cpl: row.kode_cpl,
              kategori: row.kategori,
              deskripsi: row.deskripsi,
            });
            setIsCplModalOpen(true);
          }}
        >
          Edit
        </Button>
      ),
    },
  ];

  const cpmkColumns: ColumnDef<any>[] = [
    {
      key: 'kode_cpmk',
      label: 'KODE CPMK',
      render: (row) => (
        <span className="font-mono font-black text-primary-700 text-xs">
          {row.kode_cpmk}
        </span>
      ),
    },
    {
      key: 'cpl',
      label: 'KORELASI CPL',
      render: (row) =>
        row.cpl ? (
          <Badge variant="blue" className="font-mono font-bold" title={row.cpl.deskripsi}>
            {row.cpl.kode_cpl}
          </Badge>
        ) : (
          <span className="text-slate-400 text-xs">-</span>
        ),
    },
    {
      key: 'deskripsi',
      label: 'DESKRIPSI CAPAIAN MATA KULIAH',
      render: (row) => (
        <span className="leading-relaxed font-normal text-slate-800 text-xs">
          {row.deskripsi}
        </span>
      ),
    },
    {
      key: 'bobot',
      label: 'BOBOT (%)',
      align: 'center',
      render: (row) => (
        <span className="font-mono font-bold text-slate-900 text-xs">
          {row.bobot_persentase}%
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <Button
          variant="outline"
          icon={<Edit3 size={12} />}
          className="text-2xs py-1 px-2.5 h-auto font-bold"
          onClick={() => {
            setEditingCpmk(row);
            setCpmkForm({
              mata_kuliah_id: row.mata_kuliah_id,
              cpl_id: row.cpl_id || '',
              kode_cpmk: row.kode_cpmk,
              deskripsi: row.deskripsi,
              bobot_persentase: row.bobot_persentase || 30,
            });
            setIsCpmkModalOpen(true);
          }}
        >
          Edit
        </Button>
      ),
    },
  ];

  const rpsColumns: ColumnDef<any>[] = [
    {
      key: 'mata_kuliah',
      label: 'KODE & MATA KULIAH',
      render: (row) => (
        <div>
          <span className="font-extrabold text-slate-900 block text-xs">
            {row.mata_kuliah?.nama}
          </span>
          <span className="text-2xs text-slate-400 font-mono">
            {row.mata_kuliah?.kode_mk} • Tahun {row.tahun_ajaran}
          </span>
        </div>
      ),
    },
    {
      key: 'sks',
      label: 'SMT / SKS',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-800 text-xs block">
            Smt {row.semester}
          </span>
          <span className="text-2xs text-primary-700 font-bold">
            {row.mata_kuliah?.total_sks || 3} SKS
          </span>
        </div>
      ),
    },
    {
      key: 'dosen',
      label: 'DOSEN PENGEMBANG RPS',
      render: (row) => (
        <span className="font-semibold text-slate-800 text-xs">
          {row.dosen_pengembang?.nama_lengkap || 'Tim Kurikulum Prodi'}
        </span>
      ),
    },
    {
      key: 'kaprodi',
      label: 'VERIFIKATOR KAPRODI',
      render: (row) => (
        <span className="font-semibold text-slate-800 text-xs">
          {row.kaprodi?.nama_lengkap || 'Kaprodi'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS VERIFIKASI',
      align: 'center',
      render: (row) => {
        if (!row.id || row.has_rps === false) {
          return <Badge variant="gray">Belum Ada RPS</Badge>;
        }
        if (row.status === 'disetujui') {
          return <Badge variant="green">✓ Disetujui</Badge>;
        }
        if (row.status === 'diajukan') {
          return <Badge variant="amber">⏳ Menunggu Verifikasi</Badge>;
        }
        if (row.status === 'revisi') {
          return <Badge variant="rose" title={row.catatan_revisi}>⚠️ Perlu Revisi</Badge>;
        }
        return <Badge variant="gray">Draft Penyusunan</Badge>;
      },
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) =>
        row.id ? (
          <Button
            variant="primary"
            icon={<Eye size={12} />}
            className="text-2xs py-1.5 px-3 h-auto font-bold shadow-xs"
            onClick={() => handleOpenDetailRps(row)}
          >
            Detail & Verifikasi
          </Button>
        ) : (
          <Button
            variant="outline"
            icon={<Plus size={12} />}
            className="text-2xs py-1.5 px-3 h-auto font-bold shadow-xs"
            onClick={() => router.push(`/siakad/obe/rps/kelola/create?mata_kuliah_id=${row.mata_kuliah_id}`)}
          >
            Buat RPS
          </Button>
        ),
    },
  ];

  return (
    <div>
      {!isAllowed ? (
        <div className="space-y-6 animate-fade-in print:hidden">
          <PageHeader
            title={title}
            description={description}
            breadcrumbs={[
              { label: 'Portal SSO', href: '/dashboard' },
              { label: 'SIAKAD', href: '/siakad' },
              { label: breadcrumbLabel },
            ]}
          />
          <div className="card p-12 text-center space-y-2">
            <p className="text-sm font-extrabold text-slate-900">Akses Terbatas: Akun Belum Ditugaskan</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Menu Kurikulum & Rencana Pembelajaran Semester (OBE) ini hanya dapat diakses oleh akun yang telah di-ploting sebagai <strong>Admin OBE</strong> pada Program Studi atau Administrator Sistem.
            </p>
            {(isSuperAdmin || hasPermission('siakad.master.manage')) && (
              <div className="pt-2">
                <Button size="sm" onClick={() => router.push('/siakad/master/fakultas')}>
                  Buka Master Fakultas
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
      <>
      <div className="space-y-6 animate-fade-in print:hidden">
        <PageHeader
          title={title}
          description={description}
          breadcrumbs={[
            { label: 'Portal SSO', href: '/dashboard' },
            { label: 'SIAKAD', href: '/siakad' },
            { label: breadcrumbLabel },
          ]}
          action={
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-bold text-slate-500">Program Studi:</span>
              {prodis.length <= 1 ? (
                <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-lg text-xs font-bold text-amber-900">
                  {selectedProdiObj?.nama || 'Homebase Prodi'} ({selectedProdiObj?.jenjang || '-'})
                </span>
              ) : (
                <select
                  value={selectedProdiId}
                  onChange={(e) => setSelectedProdiId(Number(e.target.value))}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 outline-none cursor-pointer"
                >
                  {prodis.map((p) => (
                    <option key={p.id} value={p.id}>{p.nama} ({p.jenjang})</option>
                  ))}
                </select>
              )}
            </div>
          }
        />

      {/* Tab Navigation — hanya tab milik route ini yang tampil */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        {(
          [
            { key: 'dashboard', label: 'Pemantauan & Monitoring OBE', icon: <BarChart3 size={16} /> },
            { key: 'master_kurikulum', label: 'Master Kurikulum OBE', icon: <BookOpen size={16} /> },
            { key: 'audit_pemetaan', label: `Audit Pemetaan MK (${auditData?.summary?.total_matakuliah ?? matakuliahList.length})`, icon: <ShieldCheck size={16} /> },
            { key: 'grafik_capaian', label: 'Grafik Capaian CPL/CPMK', icon: <BarChart3 size={16} /> },
            { key: 'cpl', label: `Perumusan CPL Prodi (${cplList.length})`, icon: <Award size={16} /> },
            { key: 'cpmk', label: 'Pemetaan CPMK Mata Kuliah', icon: <Target size={16} /> },
            { key: 'rps', label: 'Dokumen RPS & Verifikasi Kaprodi', icon: <FileText size={16} /> },
            { key: 'kepatuhan_dosen', label: 'Ketertiban Dosen Nilai (SIMPEG)', icon: <UserCheck size={16} /> },
            { key: 'profil_lulusan', label: `Profil Lulusan (${plList.length})`, icon: <Layers size={16} /> },
            { key: 'bahan_kajian', label: `Bahan Kajian (${bkList.length})`, icon: <BookOpen size={16} /> },
          ] as { key: ObeTabKey; label: string; icon: ReactNode }[]
        )
          .filter((t) => visibleTabs.includes(t.key))
          .map((t) => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold border-b-2 transition -mb-px cursor-pointer whitespace-nowrap ${
                activeTab === t.key
                  ? 'border-primary-600 text-primary-600 bg-primary-50/40 rounded-t-xl'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
      </div>

      {/* ======================================================== */}
      {/* TAB MASTER KURIKULUM OBE */}
      {/* ======================================================== */}
      {activeTab === 'master_kurikulum' && (
        <ObeMasterSection
          prodis={prodis}
          selectedProdiId={selectedProdiId}
          onProdiChange={(pId) => setSelectedProdiId(Number(pId))}
        />
      )}

      {/* ======================================================== */}
      {/* TAB 1: PEMANTAUAN & MONITORING OBE */}
      {/* ======================================================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-fade-in">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-5 space-y-1">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">CPL Terumuskan</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {dashboardData?.summary?.total_cpl ?? 0}
              </span>
              <p className="text-2xs text-slate-400">Standar SN-Dikti / IABEE</p>
            </div>

            <div className="card p-5 space-y-1">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">CPMK Terpetakan</span>
              <span className="text-2xl font-black text-primary-700 font-mono">
                {dashboardData?.summary?.total_cpmk ?? 0}
              </span>
              <p className="text-2xs text-slate-400">Lintas Seluruh Mata Kuliah</p>
            </div>

            <div className="card p-5 space-y-1">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">Mata Kuliah Ber-RPS</span>
              <span className="text-2xl font-black text-emerald-700 font-mono">
                {dashboardData?.summary?.total_rps ?? 0} / {dashboardData?.summary?.total_matakuliah ?? 0}
              </span>
              <p className="text-2xs text-emerald-600 font-bold">
                {dashboardData?.summary?.persentase_rps_approved ?? 0}% Terverifikasi
              </p>
            </div>

            <div className="card p-5 space-y-1">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">RPS Disetujui Kaprodi</span>
              <span className="text-2xl font-black text-purple-700 font-mono">
                {dashboardData?.summary?.rps_disetujui ?? 0}
              </span>
              <p className="text-2xs text-purple-600 font-bold">Siap Pembelajaran Aktif</p>
            </div>
          </div>

          {/* CPL Fulfillment by Category Progress */}
          <div className="card p-6 space-y-5">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <TrendingUp size={16} className="text-primary-600" />
                Rata-rata Ketercapaian CPL Lulusan per Ranah Kompetensi ({selectedProdiObj?.nama || 'Prodi'})
              </h3>
              <p className="text-xs text-slate-500">
                Data agregat asesmen portofolio mahasiswa per ranah CPL yang dihitung dari penilaian riil.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  label: '1. Ranah Sikap & Tata Nilai (Sikap)',
                  key: 'sikap',
                  score: Number(dashboardData?.cpl_kategori_stats?.sikap || 0),
                  color: 'emerald',
                },
                {
                  label: '2. Ranah Penguasaan Pengetahuan (Pengetahuan)',
                  key: 'pengetahuan',
                  score: Number(dashboardData?.cpl_kategori_stats?.pengetahuan || 0),
                  color: 'primary',
                },
                {
                  label: '3. Ranah Keterampilan Umum & Kolaborasi (KU)',
                  key: 'keterampilan_umum',
                  score: Number(dashboardData?.cpl_kategori_stats?.keterampilan_umum || 0),
                  color: 'emerald',
                },
                {
                  label: '4. Ranah Keterampilan Khusus / Keahlian (KK)',
                  key: 'keterampilan_khusus',
                  score: Number(dashboardData?.cpl_kategori_stats?.keterampilan_khusus || 0),
                  color: 'primary',
                },
              ].map((item) => {
                const isPassed = item.score >= 65;
                return (
                  <div key={item.key} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-slate-800">{item.label}</span>
                      <span className={`font-mono font-black text-sm ${isPassed && item.score > 0 ? 'text-emerald-700' : item.score > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                        {item.score > 0 ? `${item.score.toFixed(1)}%` : '0.0%'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isPassed && item.score > 0
                            ? 'bg-emerald-500'
                            : item.score > 0
                            ? 'bg-amber-500'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, item.score))}%` }}
                      />
                    </div>
                    <span className="text-2xs text-slate-500 block">
                      Target Threshold: ≥65% {item.score >= 65 ? '(Tercapai Sangat Baik)' : item.score > 0 ? '(Di Bawah Target)' : '(Belum Ada Asesmen Masuk)'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: FOKUS AUDIT PEMETAAN MATA KULIAH & BOBOT 100% */}
      {/* ======================================================== */}
      {activeTab === 'audit_pemetaan' && (
        <div className="space-y-5 animate-fade-in">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-4 space-y-1 bg-white border border-slate-200">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">Total Mata Kuliah</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {auditData?.summary?.total_matakuliah || 0}
              </span>
              <p className="text-2xs text-slate-400">Kurikulum Aktif {selectedProdiObj?.nama}</p>
            </div>

            <div className="card p-4 space-y-1 bg-emerald-50/50 border border-emerald-200">
              <span className="text-2xs font-bold text-emerald-800 uppercase tracking-wider block">Siap Dinilai (100% Bobot)</span>
              <span className="text-2xl font-black text-emerald-700 font-mono">
                {auditData?.summary?.siap_dinilai || 0}
              </span>
              <p className="text-2xs text-emerald-600 font-bold">Dosen Dapat Input Nilai</p>
            </div>

            <div className="card p-4 space-y-1 bg-amber-50/50 border border-amber-200">
              <span className="text-2xs font-bold text-amber-800 uppercase tracking-wider block">Bobot Belum 100%</span>
              <span className="text-2xl font-black text-amber-700 font-mono">
                {auditData?.summary?.belum_lengkap || 0}
              </span>
              <p className="text-2xs text-amber-600 font-bold">Input Nilai Dikunci</p>
            </div>

            <div className="card p-4 space-y-1 bg-rose-50/50 border border-rose-200">
              <span className="text-2xs font-bold text-rose-800 uppercase tracking-wider block">Belum Ada CPMK</span>
              <span className="text-2xl font-black text-rose-700 font-mono">
                {auditData?.summary?.tanpa_cpmk || 0}
              </span>
              <p className="text-2xs text-rose-600 font-bold">Perlu Segera Dipetakan</p>
            </div>
          </div>

          {/* Table Container Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldCheck size={16} className="text-primary-600" />
                  Matriks Audit Kelayakan Penilaian Mata Kuliah OBE
                </h3>
                <p className="text-xs text-slate-500">
                  Memantau kelengkapan pemetaan CPL, CPMK, akumulasi bobot 100%, serta status dosen pengampu kelas.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Cari kode / nama MK..."
                  value={searchAuditMk}
                  onChange={(e) => setSearchAuditMk(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-primary-500 w-48"
                />

                <select
                  value={filterAuditStatus}
                  onChange={(e) => setFilterAuditStatus(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none bg-slate-50 cursor-pointer"
                >
                  <option value="all">Semua Status Bobot</option>
                  <option value="siap">✓ Siap Dinilai (Tepat 100%)</option>
                  <option value="belum_100">⚠️ Belum 100%</option>
                  <option value="tanpa_cpmk">🔴 Belum Ada CPMK</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-2xs">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">SMT</th>
                    <th className="py-3 px-4">KODE & MATA KULIAH</th>
                    <th className="py-3 px-3 text-center">SKS</th>
                    <th className="py-3 px-3 text-center">CPL TERKAIT</th>
                    <th className="py-3 px-3 text-center">JML CPMK</th>
                    <th className="py-3 px-3 text-center">TOTAL BOBOT CPMK</th>
                    <th className="py-3 px-3 text-center">STATUS PENILAIAN</th>
                    <th className="py-3 px-4">DOSEN PENGAMPU & KELAS</th>
                    <th className="py-3 px-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        Memuat data audit pemetaan...
                      </td>
                    </tr>
                  ) : (auditData?.audit_items || [])
                    .filter((item: any) => {
                      if (filterAuditStatus === 'siap') return item.siap_dinilai;
                      if (filterAuditStatus === 'belum_100') return !item.siap_dinilai && item.cpmk_count > 0;
                      if (filterAuditStatus === 'tanpa_cpmk') return item.cpmk_count === 0;
                      return true;
                    })
                    .filter((item: any) => {
                      if (!searchAuditMk) return true;
                      const q = searchAuditMk.toLowerCase();
                      return (item.nama || '').toLowerCase().includes(q) || (item.kode_mk || '').toLowerCase().includes(q);
                    })
                    .map((item: any) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-500">
                          {item.semester_default || '-'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 block">{item.nama}</span>
                          <span className="font-mono text-2xs text-slate-400">{item.kode_mk}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold">
                          {item.total_sks} SKS
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-2xs font-bold ${
                            item.cpl_count > 0 ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {item.cpl_count} CPL
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold">
                          {item.cpmk_count} CPMK
                        </td>
                        <td className="py-3 px-3 text-center font-mono">
                          <span className={`px-2 py-1 rounded text-xs font-black inline-block ${
                            item.status_bobot === 'lengkap_100'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : item.status_bobot === 'belum_ada_cpmk'
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}>
                            {item.total_bobot_cpmk}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          {item.siap_dinilai ? (
                            <Badge variant="green" className="text-2xs font-bold whitespace-nowrap">
                              ✓ Siap Dinilai
                            </Badge>
                          ) : (
                            <Badge variant="rose" className="text-2xs font-bold whitespace-nowrap" title="Dosen belum diizinkan menilai hingga bobot tepat 100%">
                              🔒 Input Dikunci
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item.dosen_pengampu?.length > 0 ? (
                            <div className="space-y-0.5">
                              {item.dosen_pengampu.map((dp: any, idx: number) => (
                                <span key={idx} className="block text-2xs font-semibold text-slate-800">
                                  • {dp.nama_lengkap} <span className="text-slate-400">({dp.kelas})</span>
                                </span>
                              ))}
                              <span className="text-2xs text-primary-700 font-bold block mt-1">
                                {item.total_kelas} Kelas • {item.total_mahasiswa_krs} Mhs Aktif
                              </span>
                            </div>
                          ) : (
                            <span className="text-2xs text-slate-400 italic">Belum ada pengampu kelas</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Button
                            variant="outline"
                            className="text-2xs py-1 px-2.5 h-auto font-bold text-primary-700 border-primary-300 hover:bg-primary-50 whitespace-nowrap"
                            onClick={() => {
                              setSelectedMkId(item.id);
                              setActiveTab('cpmk');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                          >
                            Petakan CPMK →
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: GRAFIK CAPAIAN CPL & CPMK (BATANG + DRILL-DOWN) */}
      {/* ======================================================== */}
      {activeTab === 'grafik_capaian' && (
        <div className="space-y-5 animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="label">Angkatan Mahasiswa</label>
              <input
                type="number"
                placeholder="Semua angkatan"
                value={grafikAngkatan}
                onChange={(e) => setGrafikAngkatan(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-primary-500 font-mono"
              />
            </div>
            <div>
              <label className="label">Periode Penilaian</label>
              <select
                value={grafikTaId}
                onChange={(e) => setGrafikTaId(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs outline-none bg-white"
              >
                <option value="">Semua periode</option>
                {tahunList.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.nama}{t.is_active ? ' — Aktif' : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Mata Kuliah (drill CPMK)</label>
              <select
                value={grafikMkId}
                onChange={(e) => { setGrafikMkId(e.target.value); setDrillMkId(null); }}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-xs outline-none bg-white"
              >
                <option value="">Semua MK prodi</option>
                {mkTerlihat.map((m: any) => (
                  <option key={m.id} value={m.id}>{m.kode_mk} — {m.nama}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button variant="primary" className="text-xs font-bold w-full" onClick={fetchGrafik} disabled={loading}>
                {loading ? 'Memuat...' : 'Terapkan Filter'}
              </Button>
            </div>
          </div>

          {/* Grafik batang CPL */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <BarChart3 size={16} className="text-primary-600" />
                Rata-rata Capaian CPL ({selectedProdiObj?.nama})
              </h3>
              <p className="text-xs text-slate-500">Target kelulusan ≥ 65. Klik batang untuk detail tidak tersedia — rincian per MK ada di bawah.</p>
            </div>
            {loading ? (
              <p className="text-xs text-slate-400 py-6 text-center">Memuat grafik...</p>
            ) : grafikCpl.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center italic">Belum ada data capaian pada filter ini.</p>
            ) : (
              <div className="space-y-3">
                {grafikCpl.map((c: any) => (
                  <div key={c.cpl_id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        <span className="font-mono text-primary-700 mr-1.5">{c.kode_cpl}</span>
                        {c.deskripsi?.substring(0, 80)}{(c.deskripsi || '').length > 80 ? '...' : ''}
                      </span>
                      <span className={`font-mono font-black ${c.is_tercapai ? 'text-emerald-700' : 'text-amber-600'}`}>
                        {Number(c.skor_rata_rata).toFixed(1)}% <span className="text-2xs text-slate-400 font-normal">({c.total_mahasiswa} mhs)</span>
                      </span>
                    </div>
                    <div className="relative w-full bg-slate-100 h-5 rounded-lg overflow-hidden">
                      <div
                        className={`h-full rounded-lg transition-all ${c.is_tercapai ? 'bg-emerald-500' : c.total_pengukuran > 0 ? 'bg-amber-500' : 'bg-slate-200'}`}
                        style={{ width: `${Math.min(100, Math.max(0, Number(c.skor_rata_rata)))}%` }}
                      />
                      <div className="absolute inset-y-0 border-l-2 border-dashed border-rose-400" style={{ left: '65%' }} title="Target 65" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grafik batang CPMK + drill-down per MK → mahasiswa */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Target size={16} className="text-primary-600" />
              Rata-rata Capaian CPMK per Mata Kuliah
            </h3>
            {loading ? (
              <p className="text-xs text-slate-400 py-6 text-center">Memuat grafik...</p>
            ) : grafikCpmk.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center italic">Belum ada data capaian pada filter ini.</p>
            ) : (
              <div className="space-y-4">
                {grafikCpmk.map((mk: any) => (
                  <div key={mk.mata_kuliah_id} className="border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setDrillMkId(drillMkId === mk.mata_kuliah_id ? null : mk.mata_kuliah_id)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <span className="text-xs font-extrabold text-slate-900">{mk.kode_mk} — {mk.nama} <span className="text-2xs text-slate-400 font-normal">({mk.total_sks} SKS)</span></span>
                      <span className="text-2xs font-bold text-primary-600">{drillMkId === mk.mata_kuliah_id ? 'Tutup rincian ▲' : 'Rincian mahasiswa ▼'}</span>
                    </button>
                    <div className="p-4 space-y-3">
                      {(mk.cpmks || []).map((c: any) => (
                        <div key={c.cpmk_id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-700">
                              <span className="font-mono text-purple-700 mr-1.5">{c.kode_cpmk}</span>
                              Bobot {c.bobot_persentase}%
                            </span>
                            <span className={`font-mono font-black ${c.is_tercapai ? 'text-emerald-700' : 'text-amber-600'}`}>
                              {Number(c.skor_rata_rata).toFixed(1)}% <span className="text-2xs text-slate-400 font-normal">({c.total_mahasiswa} mhs)</span>
                            </span>
                          </div>
                          <div className="relative w-full bg-slate-100 h-4 rounded-lg overflow-hidden">
                            <div
                              className={`h-full rounded-lg ${c.is_tercapai ? 'bg-purple-500' : c.total_mahasiswa > 0 ? 'bg-amber-500' : 'bg-slate-200'}`}
                              style={{ width: `${Math.min(100, Math.max(0, Number(c.skor_rata_rata)))}%` }}
                            />
                            <div className="absolute inset-y-0 border-l-2 border-dashed border-rose-400" style={{ left: '65%' }} />
                          </div>
                        </div>
                      ))}
                      {drillMkId === mk.mata_kuliah_id && (
                        <div className="pt-2 border-t border-slate-100">
                          <DataTable
                            columns={[
                              {
                                key: 'mhs',
                                label: 'NIM & MAHASISWA',
                                render: (r: any) => (
                                  <div>
                                    <span className="font-bold text-slate-900 block text-xs">{r.nama_lengkap}</span>
                                    <span className="font-mono text-2xs text-slate-400">{r.nim}</span>
                                  </div>
                                ),
                              },
                              ...(mk.cpmks || []).map((c: any) => ({
                                key: `cpmk-${c.cpmk_id}`,
                                label: c.kode_cpmk,
                                align: 'center' as const,
                                render: (r: any) => {
                                  const s = (r.per_cpmk || {})[c.cpmk_id];
                                  if (!s) return <span className="text-slate-300">-</span>;
                                  return (
                                    <span className={`font-mono font-bold text-xs ${s.is_tercapai ? 'text-emerald-700' : 'text-rose-600'}`}>
                                      {Number(s.skor).toFixed(1)}
                                    </span>
                                  );
                                },
                              })),
                              {
                                key: 'huruf',
                                label: 'HURUF',
                                align: 'center' as const,
                                render: (r: any) => <Badge variant="blue">{r.nilai_huruf || '-'}</Badge>,
                              },
                            ]}
                            data={(() => {
                              const byMhs: Record<string, any> = {};
                              (mk.cpmks || []).forEach((c: any) => {
                                (c.mahasiswa || []).forEach((s: any) => {
                                  const k = s.nim || s.nama_lengkap;
                                  if (!byMhs[k]) byMhs[k] = { nim: s.nim, nama_lengkap: s.nama_lengkap, nilai_huruf: s.nilai_huruf, per_cpmk: {} };
                                  byMhs[k].per_cpmk[c.cpmk_id] = s;
                                });
                              });
                              return Object.values(byMhs);
                            })()}
                            emptyMessage="Belum ada mahasiswa dinilai."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: KETERTIBAN & KEPATUHAN PENGISIAN NILAI DOSEN (SIMPEG) */}
      {/* ======================================================== */}
      {activeTab === 'kepatuhan_dosen' && (
        <div className="space-y-5 animate-fade-in">
          {/* Header Info Deadline Periode Nilai */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-900">
            <div>
              <p className="font-extrabold text-sm flex items-center gap-2">
                <UserCheck size={18} className="text-blue-700" />
                Pemantauan Ketertiban Pengisian Nilai Dosen (Semester Aktif)
              </p>
              <p className="text-blue-700 text-2xs mt-0.5">
                Data ketertiban ini menjadi indikator kinerja akademik dosen dan dasar penilaian SKP pada modul SIMPEG serta pertimbangan insentif pengajaran.
              </p>
            </div>

            <div className="bg-white px-3 py-2 rounded-xl border border-blue-200 text-right">
              <span className="text-2xs font-bold text-slate-500 block uppercase">Batas Akhir Input Nilai (BAAK)</span>
              <span className="text-xs font-black text-rose-600 font-mono">
                {kepatuhanData?.periode_nilai?.selesai
                  ? new Date(kepatuhanData.periode_nilai.selesai).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                  : 'Belum diatur di Periode Akademik'}
              </span>
            </div>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-4 space-y-1 bg-white border border-slate-200">
              <span className="text-2xs font-bold text-slate-500 uppercase tracking-wider block">Dosen Pengampu Aktif</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {kepatuhanData?.summary?.total_dosen_mengajar || 0}
              </span>
              <p className="text-2xs text-slate-400">Total Dosen Semester Ini</p>
            </div>

            <div className="card p-4 space-y-1 bg-emerald-50 border border-emerald-200">
              <span className="text-2xs font-bold text-emerald-800 uppercase tracking-wider block">Tertib (Nilai Final 100%)</span>
              <span className="text-2xl font-black text-emerald-700 font-mono">
                {kepatuhanData?.summary?.dosen_selesai_100 || 0}
              </span>
              <p className="text-2xs text-emerald-600 font-bold">Kinerja Maksimal (100)</p>
            </div>

            <div className="card p-4 space-y-1 bg-amber-50 border border-amber-200">
              <span className="text-2xs font-bold text-amber-800 uppercase tracking-wider block">Sedang Menginput</span>
              <span className="text-2xl font-black text-amber-700 font-mono">
                {kepatuhanData?.summary?.dosen_sedang_berjalan || 0}
              </span>
              <p className="text-2xs text-amber-600 font-bold">Dalam Batas Waktu</p>
            </div>

            <div className="card p-4 space-y-1 bg-rose-50 border border-rose-200">
              <span className="text-2xs font-bold text-rose-800 uppercase tracking-wider block">Terlambat Melewati Deadline</span>
              <span className="text-2xl font-black text-rose-700 font-mono">
                {kepatuhanData?.summary?.dosen_terlambat || 0}
              </span>
              <p className="text-2xs text-rose-600 font-bold">Pinalti Nilai SKP SIMPEG</p>
            </div>
          </div>

          {/* Table Kepatuhan Dosen */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <h4 className="font-extrabold text-sm text-slate-900">
              Daftar Rekap Kepatuhan Nilai & Skor Kinerja Dosen
            </h4>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-2xs">
                  <tr>
                    <th className="py-3 px-4">NAMA DOSEN PENGAMPU</th>
                    <th className="py-3 px-3 text-center">NIDN / NIP</th>
                    <th className="py-3 px-3 text-center">KELAS DIAMPU</th>
                    <th className="py-3 px-3 text-center">MAHASISWA</th>
                    <th className="py-3 px-3 text-center">PROGRES INPUT</th>
                    <th className="py-3 px-3 text-center">PROGRES FINALISASI</th>
                    <th className="py-3 px-3 text-center">STATUS KEPATUHAN</th>
                    <th className="py-3 px-3 text-center">SKOR KINERJA AKADEMIK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Memuat data ketertiban dosen...
                      </td>
                    </tr>
                  ) : (kepatuhanData?.dosen_kepatuhan || []).map((d: any) => (
                    <tr key={d.dosen_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{d.nama_lengkap}</span>
                        {d.pegawai_id && (
                          <span className="text-2xs text-primary-700 font-semibold">Terkoneksi Pegawai SIMPEG #{d.pegawai_id}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-2xs text-slate-500">
                        {d.nidn || d.nip || '-'}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold">
                        {d.total_kelas} Kelas ({d.kelas_selesai} Selesai)
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        {d.total_mahasiswa} Mhs
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        <span className="font-bold text-slate-800">{d.persentase_input}%</span>
                        <div className="w-16 mx-auto bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1">
                          <div className="bg-primary-500 h-full rounded-full" style={{ width: `${d.persentase_input}%` }} />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        <span className="font-bold text-emerald-700">{d.persentase_final}%</span>
                        <div className="w-16 mx-auto bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1">
                          <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${d.persentase_final}%` }} />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge
                          variant={
                            d.status_kepatuhan === 'lengkap_final'
                              ? 'green'
                              : d.status_kepatuhan === 'terlambat'
                              ? 'rose'
                              : 'amber'
                          }
                          className="capitalize text-2xs font-bold"
                        >
                          {String(d.status_kepatuhan || '').replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-center font-mono">
                        <span className={`px-2.5 py-1 rounded text-xs font-black inline-block ${
                          d.skor_kinerja_akademik >= 85
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : d.skor_kinerja_akademik >= 65
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}>
                          {d.skor_kinerja_akademik} / 100
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: PERUMUSAN CPL PRODI */}
      {/* ======================================================== */}
      {activeTab === 'cpl' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Award size={16} className="text-primary-600" />
                Capaian Pembelajaran Lulusan (CPL) - {selectedProdiObj?.nama}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Standar kompetensi lulusan yang harus dipenuhi mahasiswa selama masa studi.
              </p>
            </div>

            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => {
                setEditingCpl(null);
                setCplForm({
                  program_studi_id: Number(selectedProdiId),
                  kode_cpl: `CPL-0${cplList.length + 1}`,
                  kategori: '',
                  deskripsi: '',
                });
                setIsCplModalOpen(true);
              }}
            >
              Tambah Rumusan CPL
            </Button>
          </div>

          <DataTable
            columns={cplColumns}
            data={cplList}
            isLoading={loading}
            emptyMessage="Belum ada CPL yang dirumuskan untuk program studi ini."
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2.5: MATRIKS KORELASI CPL ↔ MATA KULIAH (CHECKLIST) */}
      {/* ======================================================== */}
      {/* TAB 3: PEMETAAN CPMK MATA KULIAH */}
      {/* ======================================================== */}
      {activeTab === 'cpmk' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Target size={16} className="text-primary-600" />
                Capaian Pembelajaran Mata Kuliah (CPMK)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Penurunan CPL program studi menjadi target capaian spesifik per mata kuliah.
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="min-w-[280px] sm:min-w-[340px]">
                <Select
                  options={mkTerlihat.map((m) => ({
                    value: m.id,
                    label: `${m.kode_mk} - ${m.nama} (${m.total_sks} SKS, Smt ${m.semester_default || '-'})`,
                  }))}
                  value={selectedMkId}
                  onChange={(val) => setSelectedMkId(Number(val))}
                  placeholder="Ketik / pilih mata kuliah..."
                  className="text-xs font-bold"
                />
              </div>

              <Button
                variant="primary"
                icon={<Plus size={15} />}
                onClick={() => {
                  setEditingCpmk(null);
                  setCpmkForm({
                    mata_kuliah_id: Number(selectedMkId),
                    cpl_id: cplList[0]?.id || '',
                    kode_cpmk: `CPMK-${cpmkList.length + 1}`,
                    deskripsi: '',
                    bobot_persentase: 35,
                  });
                  setIsCpmkModalOpen(true);
                }}
              >
                Tambah CPMK
              </Button>
            </div>
          </div>

          {/* Bobot Accumulation Visualizer */}
          {cpmkList.length > 0 && (() => {
            const totalBobot = cpmkList.reduce((acc, curr) => acc + (Number(curr.bobot_persentase) || 0), 0);
            const isPerfect = Math.abs(totalBobot - 100) < 0.01;
            return (
              <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                isPerfect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className={isPerfect ? 'text-emerald-600' : 'text-amber-600'} />
                  <span>
                    Total Bobot CPMK Terpetakan: <strong className="font-mono text-sm">{totalBobot.toFixed(0)}%</strong> / 100%
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded font-extrabold text-2xs ${
                  isPerfect ? 'bg-emerald-200 text-emerald-800' : 'bg-amber-200 text-amber-800'
                }`}>
                  {isPerfect ? '✓ Bobot Tepat 100%' : `Sisa / Selisih: ${(100 - totalBobot).toFixed(0)}%`}
                </span>
              </div>
            );
          })()}

          <DataTable
            columns={cpmkColumns}
            data={cpmkList}
            isLoading={loading}
            emptyMessage="Belum ada CPMK untuk mata kuliah ini."
            renderExpandedRow={(row: any) => {
              const subs = subMap[row.id] || [];
              const draft = subDraft[row.id] || { kode: '', deskripsi: '' };
              return (
                <div className="space-y-2">
                  <p className="text-2xs font-extrabold uppercase tracking-wider text-slate-500">
                    SubCPMK dari {row.kode_cpmk} ({subs.length})
                  </p>
                  {subs.length === 0 && (
                    <p className="text-2xs text-slate-400 italic">Belum ada SubCPMK — dipakai untuk menautkan soal bank soal.</p>
                  )}
                  {subs.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <div className="text-xs min-w-0">
                        <strong className="font-mono text-slate-900">{s.kode_sub_cpmk}</strong>
                        <span className="text-slate-600"> — {s.deskripsi}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(s.id)}
                        className="text-rose-600 text-2xs font-bold shrink-0 hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-white border border-dashed border-slate-300 rounded-lg p-2.5">
                    <div className="sm:col-span-3">
                      <Input
                        placeholder="Kode, cth. Sub-1"
                        value={draft.kode}
                        onChange={(e) => setSubDraft((p) => ({ ...p, [row.id]: { ...draft, kode: e.target.value } }))}
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <Input
                        placeholder="Deskripsi kemampuan spesifik..."
                        value={draft.deskripsi}
                        onChange={(e) => setSubDraft((p) => ({ ...p, [row.id]: { ...draft, deskripsi: e.target.value } }))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        variant="primary"
                        className="text-2xs font-bold w-full"
                        disabled={savingSub}
                        onClick={() => handleSaveSub(row.id)}
                      >
                        + Tambah
                      </Button>
                    </div>
                  </div>
                </div>
              );
            }}
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: DOKUMEN RPS & ALUR VERIFIKASI / APPROVAL KAPRODI */}
      {/* ======================================================== */}
      {activeTab === 'rps' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <FileText size={16} className="text-primary-600" />
              Rencana Pembelajaran Semester (RPS) & Status Verifikasi Kaprodi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar dokumen RPS mata kuliah kurikulum OBE, evaluasi 16 pertemuan, dan persetujuan Ketua Program Studi.
            </p>
          </div>

          {isDosenOnly && taughtLoaded && taughtMkIds.length === 0 && (
            <p className="text-2xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Anda belum mengampu kelas pada periode ini — RPS yang tampil dibatasi MK yang Anda ampu.
            </p>
          )}
          <DataTable
            columns={rpsColumns}
            data={isDosenOnly ? rpsList.filter((r: any) => taughtMkIds.includes(r.mata_kuliah_id)) : rpsList}
            isLoading={loading}
            emptyMessage="Belum ada dokumen RPS yang terdaftar."
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* DRAWER / MODAL DETAIL RPS & APPROVAL PRODI */}
      {/* ======================================================== */}
      {isRpsDetailOpen && selectedRpsDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="badge badge-purple text-2xs font-bold uppercase">
                    RPS Standar SN-Dikti
                  </span>
                  <span className={`badge text-2xs font-bold ${selectedRpsDetail.status === 'disetujui' ? 'badge-green' : selectedRpsDetail.status === 'diajukan' ? 'badge-yellow' : 'badge-gray'}`}>
                    Status: {String(selectedRpsDetail.status || '').toUpperCase()}
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-slate-900 mt-1">
                  {selectedRpsDetail.mata_kuliah?.nama} ({selectedRpsDetail.mata_kuliah?.kode_mk})
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  icon={<Printer size={14} />}
                  className="text-xs font-bold"
                  onClick={() => setIsPrintRpsOpen(true)}
                >
                  Cetak RPS
                </Button>
                <button onClick={() => setIsRpsDetailOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">
                  ✕
                </button>
              </div>
            </div>

            {/* Banner Alur Approval Kaprodi */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="text-2xs font-bold text-slate-500 uppercase block">Otoritas Pengesahan Kurikulum</span>
                <p className="text-xs text-slate-700">
                  Dosen Pengembang: <strong>{selectedRpsDetail.dosen_pengembang?.nama_lengkap || 'Dosen Pengembang'}</strong> • Kaprodi: <strong>{selectedRpsDetail.kaprodi?.nama_lengkap || 'Kaprodi'}</strong>
                </p>
                {selectedRpsDetail.catatan_revisi && (
                  <p className="text-xs text-rose-700 bg-rose-50 p-2 rounded-lg mt-2 border border-rose-200">
                    <strong>Catatan Revisi Kaprodi:</strong> {selectedRpsDetail.catatan_revisi}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedRpsDetail.status !== 'disetujui' && selectedRpsDetail.status !== 'diajukan' && !isRpsVerifier && (
                  <Button
                    variant="primary"
                    icon={<Send size={16} />}
                    className="text-xs font-bold"
                    onClick={() => handleSubmitRpsToKaprodi(selectedRpsDetail.id)}
                  >
                    Ajukan ke Kaprodi
                  </Button>
                )}

                {isRpsVerifier && (
                  <>
                    <Button
                      variant="primary"
                      icon={<Check size={16} />}
                      className="text-xs font-bold"
                      onClick={() => handleApproveRps(selectedRpsDetail.id, 'disetujui')}
                      loading={savingVerif}
                      disabled={savingVerif}
                    >
                      Setujui RPS (Kaprodi)
                    </Button>

                    <Button
                      variant="outline"
                      icon={<X size={16} className="text-rose-600" />}
                      className="text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50"
                      onClick={() => setIsRevisionModalOpen(true)}
                      disabled={savingVerif}
                    >
                      Minta Revisi
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Rincian Capaian CPMK & Pustaka */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="font-extrabold text-slate-900 block">Capaian Pembelajaran (CPMK):</span>
                <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
                  {selectedRpsDetail.mata_kuliah?.cpmks?.map((c: any) => (
                    <li key={c.id}>
                      <strong>{c.kode_cpmk} ({c.bobot_persentase}%):</strong> {c.deskripsi}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="font-extrabold text-slate-900 block">Pustaka & Referensi:</span>
                <p className="text-slate-700 whitespace-pre-line">{selectedRpsDetail.pustaka_utama || '-'}</p>
              </div>
            </div>

            {/* Kelas & Jadwal yang memakai RPS ini */}
            <div className="space-y-2">
              <span className="font-extrabold text-xs text-slate-900 block">Kelas & Jadwal Pemakai RPS Ini ({(selectedRpsDetail.kelas_pemakai || []).length} kelas):</span>
              {(selectedRpsDetail.kelas_pemakai || []).length === 0 ? (
                <p className="text-2xs text-slate-400 italic">Belum ada kelas dibuka untuk mata kuliah ini.</p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">KELAS</th>
                        <th className="py-2 px-3">PERIODE</th>
                        <th className="py-2 px-3">JADWAL & RUANG</th>
                        <th className="py-2 px-3">PENGAMPU</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedRpsDetail.kelas_pemakai || []).map((k: any) => (
                        <tr key={k.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-bold text-slate-900">{k.nama_kelas} <span className="font-mono text-2xs text-slate-400">({k.kode_kelas})</span></td>
                          <td className="py-2 px-3 text-slate-600">{k.tahun_akademik?.nama || '-'}</td>
                          <td className="py-2 px-3 text-slate-600 capitalize">{k.hari || '-'} {k.jam_mulai ? k.jam_mulai.substring(0, 5) : ''}-{k.jam_selesai ? k.jam_selesai.substring(0, 5) : ''} • {k.ruangan?.nama || 'Belum ada ruang'}</td>
                          <td className="py-2 px-3 text-slate-600">{(k.dosen_pengampu || []).map((dp: any) => dp.dosen?.nama_lengkap).filter(Boolean).join(', ') || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Rencana 16 Pertemuan Mingguan */}
            <div className="space-y-2">
              <span className="font-extrabold text-xs text-slate-900 block">Rencana Kegiatan Pembelajaran Mingguan (16 Pertemuan):</span>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-12 text-center">MG</th>
                      <th className="py-2.5 px-3 w-48">KEMAMPUAN AKHIR (SUB-CPMK)</th>
                      <th className="py-2.5 px-3">BAHAN KAJIAN / MATERI</th>
                      <th className="py-2.5 px-3 w-40">METODE PEMBELAJARAN</th>
                      <th className="py-2.5 px-3 text-center w-16">BOBOT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {selectedRpsDetail.mingguan?.map((m: any) => (
                      <tr key={m.id} className={m.minggu_ke === 8 || m.minggu_ke === 16 ? 'bg-primary-50/60 font-bold' : 'hover:bg-slate-50'}>
                        <td className="py-2.5 px-3 text-center font-mono font-black">{m.minggu_ke}</td>
                        <td className="py-2.5 px-3 text-slate-900">{m.kemampuan_akhir}</td>
                        <td className="py-2.5 px-3 text-slate-700">{m.bahan_kajian}</td>
                        <td className="py-2.5 px-3 text-2xs text-slate-600">{m.bentuk_metode}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold">{m.bobot_penilaian}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: PROFIL LULUSAN */}
      {/* ======================================================== */}
      {activeTab === 'profil_lulusan' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Layers size={16} className="text-primary-600" />
                Profil Lulusan - {selectedProdiObj?.nama}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rumusan profil lulusan prodi dan pemetaan ke CPL.
              </p>
            </div>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => {
                setEditingPl(null);
                setPlForm({ kode_pl: '', nama: '', deskripsi: '', urutan: (plList?.length || 0) + 1 });
                setIsPlModalOpen(true);
              }}
            >
              Tambah Profil Lulusan
            </Button>
          </div>
          <DataTable
            columns={plColumns}
            data={Array.isArray(plList) ? plList : []}
            isLoading={loading}
            emptyMessage="Belum ada profil lulusan untuk program studi ini."
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: BAHAN KAJIAN */}
      {/* ======================================================== */}
      {activeTab === 'bahan_kajian' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen size={16} className="text-primary-600" />
                Bahan Kajian - {selectedProdiObj?.nama}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Bahan kajian prodi dan pemetaan ke mata kuliah.
              </p>
            </div>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => {
                setEditingBk(null);
                setBkForm({ kode_bk: '', nama_bk: '', deskripsi: '' });
                setIsBkModalOpen(true);
              }}
            >
              Tambah Bahan Kajian
            </Button>
          </div>
          <DataTable
            columns={bkColumns}
            data={Array.isArray(bkList) ? bkList : []}
            isLoading={loading}
            emptyMessage="Belum ada bahan kajian untuk program studi ini."
          />
          <div className="space-y-2">
            <h3 className="text-sm font-extrabold text-slate-900">Pemetaan Bahan Kajian per Mata Kuliah</h3>
            <DataTable
              columns={mkObeColumns}
              data={Array.isArray(matakuliahList) ? matakuliahList : []}
              isLoading={loading}
              emptyMessage="Belum ada mata kuliah."
            />
          </div>
        </div>
      )}

      {/* MODAL CATATAN REVISI RPS */}
      {isRevisionModalOpen && selectedRpsDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900">Catatan Revisi Dokumen RPS</h3>
            <textarea
              rows={4}
              placeholder="Tuliskan catatan perbaikan atau revisi RPS untuk dosen pengembang..."
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-xl text-xs outline-none focus:border-primary-500 font-medium"
              required
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" className="text-xs" onClick={() => setIsRevisionModalOpen(false)}>Batal</Button>
              <Button
                variant="danger"
                className="text-xs font-bold"
                icon={<Send size={16} />}
                onClick={() => handleApproveRps(selectedRpsDetail.id, 'revisi', revisionNotes)}
                loading={savingVerif}
                disabled={savingVerif || !revisionNotes.trim()}
              >
                Kirim Revisi ke Dosen
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT CPL */}
      {isCplModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">
                {editingCpl ? 'Edit Rumusan CPL' : 'Tambah Capaian Pembelajaran Lulusan (CPL)'}
              </h3>
              <button onClick={() => setIsCplModalOpen(false)} className="text-slate-400 font-bold">✕</button>
            </div>

            <form onSubmit={handleSaveCpl} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Kode CPL</label>
                <input
                  type="text"
                  value={cplForm.kode_cpl}
                  onChange={(e) => setCplForm({ ...cplForm, kode_cpl: e.target.value })}
                  placeholder="e.g. CPL-01, S-1, KU-1..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                  required
                />
              </div>

              <div>
                <Select
                  label="Ranah / Kategori CPL"
                  required
                  placeholder="Pilih kategori..."
                  options={kategoriCplOptions}
                  value={cplForm.kategori || ''}
                  onChange={(val: any) => setCplForm({ ...cplForm, kategori: String(val || '') })}
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Deskripsi Rumusan CPL</label>
                <textarea
                  rows={4}
                  value={cplForm.deskripsi}
                  onChange={(e) => setCplForm({ ...cplForm, deskripsi: e.target.value })}
                  placeholder="Tuliskan rumusan capaian pembelajaran lulusan..."
                  className="w-full p-3 border border-slate-300 rounded-xl font-medium"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsCplModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan CPL'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT CPMK */}
      {isCpmkModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-extrabold text-sm text-slate-900">
                {editingCpmk ? 'Edit CPMK Mata Kuliah' : 'Tambah CPMK Mata Kuliah'}
              </h3>
              <button onClick={() => setIsCpmkModalOpen(false)} className="text-slate-400 font-bold">✕</button>
            </div>

            <form onSubmit={handleSaveCpmk} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Kode CPMK</label>
                  <input
                    type="text"
                    value={cpmkForm.kode_cpmk}
                    onChange={(e) => setCpmkForm({ ...cpmkForm, kode_cpmk: e.target.value })}
                    placeholder="e.g. CPMK-1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Bobot Persentase (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={cpmkForm.bobot_persentase}
                    onChange={(e) => setCpmkForm({ ...cpmkForm, bobot_persentase: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Hubungkan ke CPL Program Studi</label>
                <select
                  value={cpmkForm.cpl_id}
                  onChange={(e) => setCpmkForm({ ...cpmkForm, cpl_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                >
                  <option value="">-- Pilih CPL Terkait --</option>
                  {cplList.map((c) => (
                    <option key={c.id} value={c.id}>{c.kode_cpl} - {(c.deskripsi || '').substring(0, 60)}...</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Deskripsi CPMK</label>
                <textarea
                  rows={4}
                  value={cpmkForm.deskripsi}
                  onChange={(e) => setCpmkForm({ ...cpmkForm, deskripsi: e.target.value })}
                  placeholder="Tuliskan kemampuan yang diharapkan setelah menyelesaikan mata kuliah..."
                  className="w-full p-3 border border-slate-300 rounded-xl font-medium"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsCpmkModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan CPMK'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>

      {/* ======================================================== */}
      {/* DOKUMEN CETAK RPS RESMI (SN-DIKTI / OBE) — KHUSUS PRINT */}
      {/* ======================================================== */}
      {/* Modal Form Profil Lulusan */}
      {isPlModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 animate-scale-in">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-900">
                {editingPl ? 'Edit Profil Lulusan' : 'Tambah Profil Lulusan'}
              </h3>
              <button onClick={() => setIsPlModalOpen(false)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={handleSavePl} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Kode PL</label>
                <input
                  type="text"
                  required
                  value={plForm.kode_pl}
                  onChange={(e) => setPlForm({ ...plForm, kode_pl: e.target.value })}
                  className="input w-full font-bold text-xs"
                  placeholder="Contoh: PL-01"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Nama Profil Lulusan</label>
                <input
                  type="text"
                  required
                  value={plForm.nama}
                  onChange={(e) => setPlForm({ ...plForm, nama: e.target.value })}
                  className="input w-full text-xs font-semibold"
                  placeholder="Contoh: Software Engineer, Data Scientist"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Deskripsi / Rumusan Kompetensi</label>
                <textarea
                  required
                  rows={4}
                  value={plForm.deskripsi}
                  onChange={(e) => setPlForm({ ...plForm, deskripsi: e.target.value })}
                  className="input w-full text-xs min-h-[80px]"
                  placeholder="Jelaskan kompetensi lulusan secara detail..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsPlModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Mapping CPL to PL */}
      {isMapCplModalOpen && selectedPlForMapping && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-100 animate-scale-in">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="font-black text-sm text-slate-900">Pemetaan CPL yang Didukung</h3>
                <p className="text-2xs text-slate-500 font-bold">{selectedPlForMapping.kode_pl} - {selectedPlForMapping.nama}</p>
              </div>
              <button onClick={() => setIsMapCplModalOpen(false)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={handleSavePlCplMapping} className="p-6 space-y-4">
              <p className="text-xs text-slate-500">Pilih satu atau beberapa CPL prodi yang diturunkan/didukung langsung oleh profil lulusan ini:</p>
              <div className="max-h-[250px] overflow-y-auto border border-slate-200 rounded-2xl p-4 divide-y divide-slate-100 space-y-2.5">
                {cplList.map((cpl) => (
                  <label key={cpl.id} className="flex items-start gap-3 pt-2.5 cursor-pointer first:pt-0">
                    <input
                      type="checkbox"
                      className="checkbox mt-0.5 shrink-0"
                      checked={selectedCplIds.includes(cpl.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCplIds([...selectedCplIds, cpl.id]);
                        } else {
                          setSelectedCplIds(selectedCplIds.filter((id) => id !== cpl.id));
                        }
                      }}
                    />
                    <div className="space-y-0.5">
                      <span className="font-mono font-black text-primary-700 text-xs block">{cpl.kode_cpl}</span>
                      <span className="text-xs text-slate-600 font-medium block leading-normal">{cpl.deskripsi}</span>
                    </div>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsMapCplModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Pemetaan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Form Bahan Kajian */}
      {isBkModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 animate-scale-in">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-900">
                {editingBk ? 'Edit Bahan Kajian' : 'Tambah Bahan Kajian'}
              </h3>
              <button onClick={() => setIsBkModalOpen(false)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={handleSaveBk} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Kode Bahan Kajian (BK)</label>
                <input
                  type="text"
                  required
                  value={bkForm.kode_bk}
                  onChange={(e) => setBkForm({ ...bkForm, kode_bk: e.target.value })}
                  className="input w-full font-bold text-xs"
                  placeholder="Contoh: BK-01"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Nama Bahan Kajian</label>
                <input
                  type="text"
                  required
                  value={bkForm.nama_bk}
                  onChange={(e) => setBkForm({ ...bkForm, nama_bk: e.target.value })}
                  className="input w-full text-xs font-semibold"
                  placeholder="Contoh: Rekayasa Perangkat Lunak, Data Science"
                />
              </div>

              <div className="space-y-1">
                <label className="text-2xs font-bold text-slate-500 uppercase">Deskripsi / Kedalaman & Ruang Lingkup</label>
                <textarea
                  required
                  rows={4}
                  value={bkForm.deskripsi}
                  onChange={(e) => setBkForm({ ...bkForm, deskripsi: e.target.value })}
                  className="input w-full text-xs min-h-[80px]"
                  placeholder="Jelaskan ruang lingkup dan kedalaman materi..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsBkModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Mapping Bahan Kajian to Mata Kuliah */}
      {isMapBkModalOpen && selectedMkForMapping && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-100 animate-scale-in">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="font-black text-sm text-slate-900">Pemetaan Bahan Kajian ke Mata Kuliah</h3>
                <p className="text-2xs text-slate-500 font-bold">{selectedMkForMapping.kode_mk} - {selectedMkForMapping.nama}</p>
              </div>
              <button onClick={() => setIsMapBkModalOpen(false)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={handleSaveMkBkMapping} className="p-6 space-y-4">
              <p className="text-xs text-slate-500">Pilih satu atau beberapa Bahan Kajian yang tercakup di dalam mata kuliah ini:</p>
              <div className="max-h-[250px] overflow-y-auto border border-slate-200 rounded-2xl p-4 divide-y divide-slate-100 space-y-2.5">
                {bkList.map((bk) => (
                  <label key={bk.id} className="flex items-start gap-3 pt-2.5 cursor-pointer first:pt-0">
                    <input
                      type="checkbox"
                      className="checkbox mt-0.5 shrink-0"
                      checked={selectedBkIds.includes(bk.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedBkIds([...selectedBkIds, bk.id]);
                        } else {
                          setSelectedBkIds(selectedBkIds.filter((id) => id !== bk.id));
                        }
                      }}
                    />
                    <div className="space-y-0.5">
                      <span className="font-mono font-black text-emerald-700 text-xs block">{bk.kode_bk} - {bk.nama_bk}</span>
                      <span className="text-xs text-slate-600 font-medium block leading-normal">{bk.deskripsi}</span>
                    </div>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="text-xs" onClick={() => setIsMapBkModalOpen(false)}>Batal</Button>
                <Button type="submit" variant="primary" className="text-xs font-bold" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Pemetaan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedRpsDetail && (
        <div className="hidden print:block printable-document print-document bg-white text-black p-8 font-serif leading-normal w-full">
          {/* Kop Dokumen Resmi */}
          <div className="border-b-2 border-black pb-3 mb-4 text-center">
            <h2 className="text-sm font-bold uppercase tracking-wider">KEMENTERIAN PENDIDIKAN TINGGI, RISET, DAN TEKNOLOGI</h2>
            <h1 className="text-base font-black uppercase tracking-tight">UNIVERSITAS NUSANTARA TERPADU</h1>
            <p className="text-xs">
              FAKULTAS TEKNOLOGI INFORMASI & KOMUNIKASI • PROGRAM STUDI {selectedProdiObj?.nama?.toUpperCase() || 'SISTEM INFORMASI'}
            </p>
            <p className="text-[10px] text-gray-600 mt-0.5 font-sans">
              Jl. Kampus Terpadu No. 1 • Website: siakad.kampus.ac.id • Email: akademik@kampus.ac.id
            </p>
          </div>

          <div className="text-center mb-5">
            <h3 className="text-sm font-black uppercase tracking-wide underline">
              RENCANA PEMBELAJARAN SEMESTER (RPS)
            </h3>
            <p className="text-xs font-semibold mt-0.5">
              Standar Kurikulum Berbasis Capaian Pembelajaran Lulusan (Outcome-Based Education / SN-DIKTI)
            </p>
          </div>

          {/* Tabel Identitas Mata Kuliah */}
          <table className="w-full border-collapse border border-black text-xs mb-4">
            <tbody>
              <tr className="border-b border-black">
                <td className="p-2 font-bold bg-gray-100 w-1/4 border-r border-black">MATA KULIAH</td>
                <td className="p-2 border-r border-black font-semibold">{selectedRpsDetail.mata_kuliah?.nama}</td>
                <td className="p-2 font-bold bg-gray-100 w-1/6 border-r border-black">KODE MK</td>
                <td className="p-2 font-mono font-bold">{selectedRpsDetail.mata_kuliah?.kode_mk}</td>
              </tr>
              <tr className="border-b border-black">
                <td className="p-2 font-bold bg-gray-100 border-r border-black">BOBOT / SKS</td>
                <td className="p-2 border-r border-black">{selectedRpsDetail.mata_kuliah?.total_sks || 3} SKS</td>
                <td className="p-2 font-bold bg-gray-100 border-r border-black">SEMESTER</td>
                <td className="p-2">Semester {selectedRpsDetail.mata_kuliah?.semester_anjuran || 1}</td>
              </tr>
              <tr className="border-b border-black">
                <td className="p-2 font-bold bg-gray-100 border-r border-black">DOSEN PENGEMBANG RPS</td>
                <td className="p-2 border-r border-black font-semibold">{selectedRpsDetail.dosen_pengembang?.nama_lengkap || 'Dosen Pengampu'}</td>
                <td className="p-2 font-bold bg-gray-100 border-r border-black">KETUA PRODI</td>
                <td className="p-2 font-semibold">{selectedRpsDetail.kaprodi?.nama_lengkap || 'Dr. Ir. Ahmad Santoso, M.Kom'}</td>
              </tr>
            </tbody>
          </table>

          {/* Deskripsi Singkat */}
          <div className="mb-4 text-xs">
            <h4 className="font-bold border-b border-black pb-1 mb-1.5 uppercase">I. DESKRIPSI SINGKAT MATA KULIAH</h4>
            <p className="text-justify leading-relaxed whitespace-pre-line pl-2">
              {selectedRpsDetail.deskripsi_singkat || 'Mata kuliah ini membahas konsep dasar, metodologi, implementasi sistem terstruktur dan studi kasus komprehensif.'}
            </p>
          </div>

          {/* Capaian Pembelajaran (CPMK) */}
          <div className="mb-4 text-xs">
            <h4 className="font-bold border-b border-black pb-1 mb-1.5 uppercase">II. CAPAIAN PEMBELAJARAN MATA KULIAH (CPMK)</h4>
            <table className="w-full border-collapse border border-black text-xs">
              <thead className="bg-gray-100">
                <tr className="border-b border-black text-center font-bold">
                  <th className="p-1.5 border-r border-black w-20">KODE</th>
                  <th className="p-1.5 border-r border-black">DESKRIPSI CAPAIAN PEMBELAJARAN (CPMK)</th>
                  <th className="p-1.5 w-20">BOBOT</th>
                </tr>
              </thead>
              <tbody>
                {selectedRpsDetail.mata_kuliah?.cpmks?.length ? (
                  selectedRpsDetail.mata_kuliah.cpmks.map((c: any) => (
                    <tr key={c.id} className="border-b border-black">
                      <td className="p-1.5 font-bold font-mono text-center border-r border-black">{c.kode_cpmk}</td>
                      <td className="p-1.5 border-r border-black">{c.deskripsi}</td>
                      <td className="p-1.5 text-center font-bold">{c.bobot_persentase}%</td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-b border-black">
                    <td colSpan={3} className="p-2 text-center italic">CPMK disusun sesuai panduan kurikulum OBE SN-DIKTI.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pustaka & Referensi */}
          <div className="mb-4 text-xs">
            <h4 className="font-bold border-b border-black pb-1 mb-1.5 uppercase">III. REFERENSI / PUSTAKA PEMBELAJARAN</h4>
            <div className="pl-2 space-y-1">
              <p><strong>Pustaka Utama (Wajib):</strong></p>
              <p className="whitespace-pre-line pl-4 text-gray-800">{selectedRpsDetail.pustaka_utama || '1. Pressman, R. S. Software Engineering: A Practitioner’s Approach.\n2. Tanenbaum, A. S. Modern Operating Systems.'}</p>
              <p className="mt-2"><strong>Pustaka Pendukung:</strong></p>
              <p className="whitespace-pre-line pl-4 text-gray-800">{selectedRpsDetail.pustaka_pendukung || '1. IEEE Transactions on Systems and Software.\n2. Dokumentasi Standar Industri Terkait.'}</p>
            </div>
          </div>

          {/* Rencana 16 Pertemuan Mingguan */}
          <div className="mb-6 text-xs">
            <h4 className="font-bold border-b border-black pb-1 mb-1.5 uppercase">IV. RENCANA KEGIATAN PEMBELAJARAN MINGGUAN (16 PERTEMUAN)</h4>
            <table className="w-full border-collapse border border-black text-[10px]">
              <thead className="bg-gray-100 font-bold text-center">
                <tr className="border-b border-black">
                  <th className="p-1 border-r border-black w-8">MG</th>
                  <th className="p-1 border-r border-black w-1/4">KEMAMPUAN AKHIR (SUB-CPMK)</th>
                  <th className="p-1 border-r border-black">BAHAN KAJIAN / MATERI POKOK</th>
                  <th className="p-1 border-r border-black w-28">BENTUK & METODE</th>
                  <th className="p-1 w-12">BOBOT</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 16 }, (_, i) => i + 1).map((mKe) => {
                  const mData = selectedRpsDetail.mingguan?.find((m: any) => m.minggu_ke === mKe) || {};
                  return (
                    <tr key={mKe} className={`border-b border-black ${mKe === 8 || mKe === 16 ? 'bg-gray-100 font-bold' : ''}`}>
                      <td className="p-1 text-center font-bold border-r border-black">{mKe}</td>
                      <td className="p-1 border-r border-black">{mData.kemampuan_akhir || (mKe === 8 ? 'Evaluasi Tengah Semester' : mKe === 16 ? 'Evaluasi Akhir Semester' : `Sub-CPMK Pertemuan ${mKe}`)}</td>
                      <td className="p-1 border-r border-black">{mData.bahan_kajian || (mKe === 8 ? 'Ujian Tengah Semester (UTS)' : mKe === 16 ? 'Evaluasi Akhir Semester (UAS / Proyek)' : `Topik Pembahasan Perkuliahan Minggu ${mKe}`)}</td>
                      <td className="p-1 border-r border-black text-center">{mData.bentuk_metode || 'Kuliah & PBL'}</td>
                      <td className="p-1 text-center font-bold">{mData.bobot_penilaian ?? (mKe === 8 ? 25 : mKe === 16 ? 30 : 3)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Lembar Pengesahan Tanda Tangan */}
          <div className="grid grid-cols-3 gap-4 pt-6 text-center text-xs break-inside-avoid">
            <div className="space-y-16">
              <div>
                <span className="block text-gray-600">Dosen Pengembang RPS,</span>
              </div>
              <div>
                <strong className="underline block">{selectedRpsDetail.dosen_pengembang?.nama_lengkap || 'Dosen Pengampu'}</strong>
                <span className="font-mono text-[10px]">NIDN: {selectedRpsDetail.dosen_pengembang?.nidn || '0412058001'}</span>
              </div>
            </div>

            <div className="space-y-16">
              <div>
                <span className="block text-gray-600">Koordinator RMK,</span>
              </div>
              <div>
                <strong className="underline block">{selectedRpsDetail.koordinator_rmk?.nama_lengkap || 'Koordinator Bidang Keahlian'}</strong>
                <span className="font-mono text-[10px]">NIDN: {selectedRpsDetail.koordinator_rmk?.nidn || '0419088502'}</span>
              </div>
            </div>

            <div className="space-y-16">
              <div>
                <span className="block text-gray-600">Ketua Program Studi,</span>
              </div>
              <div>
                <strong className="underline block">{selectedRpsDetail.kaprodi?.nama_lengkap || 'Dr. Ir. Ahmad Santoso, M.Kom'}</strong>
                <span className="font-mono text-[10px]">NIP: 198005122005011002</span>
              </div>
            </div>
          </div>

          {/* Footer Dokumen */}
          <div className="pt-8 border-t border-black mt-8 flex justify-between items-center text-[9px] font-mono text-gray-500">
            <span>DOKUMEN RPS RESMI UNIVERSITAS NUSANTARA TERPADU — SISTEM INFORMASI AKADEMIK TERPADU (SIAKAD)</span>
            <span>VERIFIED OBE COMPLIANT #{selectedRpsDetail.mata_kuliah?.kode_mk}-2026</span>
          </div>
        </div>
      )}
      </>)}
    </div>
  );
}

// Route default /siakad/obe = Pemantauan & Master Kurikulum OBE (Admin OBE, Kaprodi & BAAK)
export default function KurikulumObePage() {
  return (
    <ObeWorkspace
      initialTab="dashboard"
      visibleTabs={['dashboard', 'master_kurikulum', 'audit_pemetaan', 'grafik_capaian']}
      title="Pemantauan & Master OBE Homebase"
      description="Monitoring ketercapaian CPL, audit kesiapan penilaian MK (bobot 100%), dan pengelolaan master kurikulum homebase prodi."
      breadcrumbLabel="Pemantauan OBE"
    />
  );
}
