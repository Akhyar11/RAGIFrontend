'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Boxes } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { sinapraService } from '@/services/sinapra.service';
import { simpegService } from '@/services/simpeg.service';
import { siakadService } from '@/services/siakad.service';
import { referensiService } from '@/services/referensi.service';
import type { AsetFormPayload, KategoriAset, Ruangan, MasterVendor } from '@/types/sinapra.types';

export default function EditAsetPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const asetId = parseInt(resolvedParams.id);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedKategoriObj, setSelectedKategoriObj] = useState<{ value: string; label: string } | null>(null);
  const [selectedRuanganObj, setSelectedRuanganObj] = useState<{ value: string; label: string } | null>(null);
  const [selectedProdiObj, setSelectedProdiObj] = useState<{ value: string; label: string } | null>(null);
  const [selectedPegawaiObj, setSelectedPegawaiObj] = useState<{ value: string; label: string } | null>(null);
  const [selectedVendorObj, setSelectedVendorObj] = useState<{ value: string; label: string } | null>(null);
  const [asalPengadaanOptions, setAsalPengadaanOptions] = useState<{ value: string; label: string }[]>([]);

  const [formData, setFormData] = useState<AsetFormPayload>({
    kategori_id: 0,
    ruangan_id: undefined,
    program_studi_id: null,
    penanggung_jawab_pegawai_id: undefined,
    vendor_id: null,
    kode_aset: '',
    nama: '',
    merk: '',
    nomor_seri: '',
    tanggal_perolehan: '',
    tanggal_pengadaan: '',
    asal_pengadaan: '',
    jumlah: 1,
    harga_perolehan: 0,
    kondisi: 'baik',
    status: 'tersedia',
    is_borrowable: true,
    spesifikasi: '',
    keterangan: '',
  });

  useEffect(() => {
    let active = true;
    referensiService
      .getByTipe('sumber_anggaran_pengadaan', 'sinapra')
      .then((list) => {
        if (!active) return;
        setAsalPengadaanOptions(
          (Array.isArray(list) ? list : []).map((item) => ({
            value: item.nama,
            label: item.nama,
          }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const fetchDetail = async () => {
      setIsLoading(true);
      try {
        const res = await sinapraService.getAsetDetail(asetId);
        const data = res.data;
        if (data) {
          if (data.kategori) {
            setSelectedKategoriObj({ value: data.kategori.id.toString(), label: `${data.kategori.kode} - ${data.kategori.nama}` });
          }
          if (data.ruangan) {
            setSelectedRuanganObj({ value: data.ruangan.id.toString(), label: `${data.ruangan.kode} - ${data.ruangan.nama}` });
          }
          if (data.program_studi) {
            setSelectedProdiObj({
              value: data.program_studi.id.toString(),
              label: `${data.program_studi.nama} (${data.program_studi.kode_prodi})`,
            });
          }
          if (data.penanggung_jawab) {
            setSelectedPegawaiObj({
              value: data.penanggung_jawab.id.toString(),
              label: `${data.penanggung_jawab.nama_lengkap}${data.penanggung_jawab.nip ? ` (${data.penanggung_jawab.nip})` : ''} - ${data.penanggung_jawab.unit_kerja?.nama || 'Tanpa Unit'}`
            });
          }
          if (data.vendor) {
            setSelectedVendorObj({
              value: data.vendor.id.toString(),
              label: `${data.vendor.kode} - ${data.vendor.nama}`,
            });
          }

          setFormData({
            kategori_id: data.kategori_id,
            ruangan_id: data.ruangan_id || undefined,
            program_studi_id: data.program_studi_id || null,
            penanggung_jawab_pegawai_id: data.penanggung_jawab_pegawai_id || undefined,
            vendor_id: data.vendor_id || null,
            kode_aset: data.kode_aset,
            nama: data.nama,
            merk: data.merk || '',
            nomor_seri: data.nomor_seri || '',
            tanggal_perolehan: data.tanggal_perolehan ? data.tanggal_perolehan.split('T')[0] : '',
            tanggal_pengadaan: data.tanggal_pengadaan ? data.tanggal_pengadaan.split('T')[0] : '',
            asal_pengadaan: data.asal_pengadaan || '',
            jumlah: data.jumlah ?? 1,
            harga_perolehan: data.harga_perolehan,
            kondisi: data.kondisi,
            status: data.status,
            is_borrowable: data.is_borrowable !== false,
            spesifikasi: data.spesifikasi || '',
            keterangan: data.keterangan || '',
          });
        }
      } catch {
        toast.error('Gagal memuat detail barang aset.');
        router.push('/sinapra/aset');
      } finally {
        setIsLoading(false);
      }
    };

    if (asetId) fetchDetail();
  }, [asetId, router]);

  const loadKategoriOptions = async (inputValue: string) => {
    try {
      const res: any = await sinapraService.getKategoriList({ search: inputValue });
      let list = res?.data?.items || res?.data || res || [];
      if (Array.isArray(list)) {
        return list.map((k: KategoriAset) => ({ value: k.id.toString(), label: `${k.kode} - ${k.nama}` }));
      }
      return [];
    } catch {
      return [];
    }
  };

  const loadRuanganOptions = async (inputValue: string) => {
    try {
      const res: any = await sinapraService.getRuanganList({ search: inputValue });
      let list = res?.data?.items || res?.data || res || [];
      if (Array.isArray(list)) {
        return list.map((r: Ruangan) => ({ value: r.id.toString(), label: `${r.kode} - ${r.nama}` }));
      }
      return [];
    } catch {
      return [];
    }
  };

  const loadProdiOptions = async (inputValue: string) => {
    try {
      const res: any = await siakadService.getProdi({ search: inputValue });
      const list = res?.data || res || [];
      if (Array.isArray(list)) {
        return list.map((p: any) => ({
          value: p.id.toString(),
          label: `${p.nama} (${p.kode_prodi})`,
        }));
      }
      return [];
    } catch {
      return [];
    }
  };

  const loadPegawaiOptions = async (inputValue: string) => {
    try {
      const res: any = await simpegService.getPegawaiList({ search: inputValue, per_page: 20 });
      let list = res?.data?.data || res?.data?.items || res?.data || [];
      if (Array.isArray(list)) {
        return list.map((p: any) => ({
          value: p.id.toString(),
          label: `${p.nama_lengkap}${p.nip ? ` (${p.nip})` : ''} - ${p.unit_kerja?.nama || 'Tanpa Unit'}`,
        }));
      }
      return [];
    } catch {
      return [];
    }
  };

  const loadVendorOptions = async (inputValue: string) => {
    try {
      const res = await sinapraService.getMasterVendorList({ search: inputValue, is_active: true });
      const raw = res?.data as unknown;
      const list = Array.isArray(raw)
        ? raw
        : (raw as { items?: MasterVendor[] } | undefined)?.items || [];
      if (Array.isArray(list)) {
        return list.map((v: MasterVendor) => ({
          value: v.id.toString(),
          label: `${v.kode} - ${v.nama}`,
        }));
      }
      return [];
    } catch {
      return [];
    }
  };

  const mergedAsalOptions =
    formData.asal_pengadaan &&
    !asalPengadaanOptions.some((opt) => opt.value === formData.asal_pengadaan)
      ? [{ value: formData.asal_pengadaan, label: formData.asal_pengadaan }, ...asalPengadaanOptions]
      : asalPengadaanOptions;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kategori_id || !formData.kode_aset || !formData.nama || !formData.harga_perolehan) {
      toast.error('Kategori, Kode Aset, Nama Barang, dan Harga Perolehan wajib diisi!');
      return;
    }

    setIsSubmitting(true);
    try {
      await sinapraService.updateAset(asetId, formData);
      toast.success('Data barang inventaris aset berhasil diperbarui!');
      router.push('/sinapra/aset');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui barang aset.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-slate-500">Memuat data aset...</div>;
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={`Edit Inventaris Aset — ${formData.nama}`}
        description="Perbarui informasi spesifikasi, kondisi fisik, dan lokasi penempatan aset (Modul SINAPRA)"
        action={
          <Button
            variant="outline"
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/sinapra/aset')}
          >
            Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="card">
        <div className="card-body p-6 space-y-6">
          <div className="border-b pb-4">
            <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
              <Boxes className="text-[var(--module-primary)]" size={20} /> Informasi Detail Aset
            </h3>
            <p className="text-xs text-slate-500">Lengkapi data fisik, perolehan, dan lokasi penempatan aset.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AsyncSelect
              label="Kategori Aset"
              required
              placeholder="Cari kategori..."
              value={selectedKategoriObj}
              onChange={(sel: any) => {
                setSelectedKategoriObj(sel);
                setFormData({ ...formData, kategori_id: sel ? parseInt(sel.value) : 0 });
              }}
              loadOptions={loadKategoriOptions}
            />

            <Input
              label="Kode Aset / Tagging"
              required
              placeholder="cth: AST-2026-001"
              value={formData.kode_aset}
              onChange={(e) => setFormData({ ...formData, kode_aset: e.target.value })}
            />

            <Input
              label="Nama Barang / Aset"
              required
              placeholder="cth: Laptop Dell Latitude 5420"
              value={formData.nama}
              onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
            />

            <Input
              label="Merk / Tipe"
              placeholder="cth: Dell Latitude 5420 Intel i7"
              value={formData.merk || ''}
              onChange={(e) => setFormData({ ...formData, merk: e.target.value })}
            />

            <Input
              label="Nomor Seri (Serial Number)"
              placeholder="cth: SN-9988776655"
              value={formData.nomor_seri || ''}
              onChange={(e) => setFormData({ ...formData, nomor_seri: e.target.value })}
            />

            <Input
              label="Tanggal Perolehan / Pembelian"
              type="date"
              required
              value={formData.tanggal_perolehan}
              onChange={(e) => setFormData({ ...formData, tanggal_perolehan: e.target.value })}
            />

            <Input
              label="Tanggal Pengadaan"
              type="date"
              value={formData.tanggal_pengadaan || ''}
              onChange={(e) => setFormData({ ...formData, tanggal_pengadaan: e.target.value })}
            />

            <Select
              label="Asal Pengadaan"
              value={formData.asal_pengadaan || ''}
              onChange={(val) => setFormData({ ...formData, asal_pengadaan: val ? String(val) : '' })}
              options={[
                { value: '', label: '-- Pilih Asal Pengadaan --' },
                ...mergedAsalOptions,
              ]}
            />

            <AsyncSelect
              label="Supplier / Vendor"
              placeholder="Cari supplier atau vendor..."
              value={selectedVendorObj}
              onChange={(sel) => {
                const opt = sel as { value: string; label: string } | null;
                setSelectedVendorObj(opt);
                setFormData({ ...formData, vendor_id: opt ? parseInt(opt.value, 10) : null });
              }}
              loadOptions={loadVendorOptions}
              isClearable
            />

            <Input
              label="Jumlah (Unit)"
              type="number"
              min={1}
              max={10000}
              value={formData.jumlah ?? 1}
              onChange={(e) => setFormData({ ...formData, jumlah: Math.max(1, parseInt(e.target.value, 10) || 1) })}
            />

            <Input
              label="Harga Perolehan (Rp)"
              type="number"
              required
              min={0}
              placeholder="cth: 15000000"
              value={formData.harga_perolehan || ''}
              onChange={(e) => setFormData({ ...formData, harga_perolehan: parseFloat(e.target.value) || 0 })}
            />

            <AsyncSelect
              label="Lokasi Penempatan Ruangan"
              placeholder="Cari ruangan..."
              value={selectedRuanganObj}
              onChange={(sel: any) => {
                setSelectedRuanganObj(sel);
                setFormData({ ...formData, ruangan_id: sel ? parseInt(sel.value) : undefined });
              }}
              loadOptions={loadRuanganOptions}
            />

            <AsyncSelect
              label="Program Studi (Kepemilikan Aset Prodi)"
              placeholder="Pilih Prodi (Kosongkan jika Fasilitas Umum Kampus)..."
              value={selectedProdiObj}
              onChange={(sel: any) => {
                setSelectedProdiObj(sel);
                setFormData({ ...formData, program_studi_id: sel ? parseInt(sel.value) : null });
              }}
              loadOptions={loadProdiOptions}
              isClearable
            />

            <AsyncSelect
              label="PIC Pegawai (Penanggung Jawab Aset)"
              placeholder="Pilih pegawai pemegang laptop/kendaraan dinas..."
              value={selectedPegawaiObj}
              onChange={(sel: any) => {
                setSelectedPegawaiObj(sel);
                setFormData({ ...formData, penanggung_jawab_pegawai_id: sel ? parseInt(sel.value) : undefined });
              }}
              loadOptions={loadPegawaiOptions}
              isClearable
            />

            <Select
              label="Kondisi Fisik"
              value={formData.kondisi || 'baik'}
              onChange={(val) => setFormData({ ...formData, kondisi: val as any })}
              options={[
                { value: 'baik', label: 'Baik' },
                { value: 'rusak_ringan', label: 'Rusak Ringan' },
                { value: 'rusak_berat', label: 'Rusak Berat' },
              ]}
            />

            <Select
              label="Status Operasional"
              value={formData.status || 'tersedia'}
              onChange={(val) => setFormData({ ...formData, status: val as any })}
              options={[
                { value: 'tersedia', label: 'Tersedia' },
                { value: 'dipinjam', label: 'Dipinjam' },
                { value: 'maintenance', label: 'Maintenance' },
                { value: 'disetujui_diapkir', label: 'Diapkir / Non-aktif' },
              ]}
            />

            <Select
              label="Izin Peminjaman (Bisa Dipinjam?)"
              value={formData.is_borrowable !== false ? 'true' : 'false'}
              onChange={(val) => setFormData({ ...formData, is_borrowable: val === 'true' })}
              options={[
                { value: 'true', label: 'Bisa Dipinjam (Mahasiswa / Dosen / Civitas)' },
                { value: 'false', label: 'Tidak Bisa Dipinjam (Khusus Operasional / Lab Internal)' },
              ]}
              hint="Tentukan apakah alat/barang inventaris ini dapat diajukan pinjam."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label="Spesifikasi Tambahan"
              rows={3}
              placeholder="cth: RAM 16GB, SSD 512GB, Display 14 Inch FHD..."
              value={formData.spesifikasi || ''}
              onChange={(e) => setFormData({ ...formData, spesifikasi: e.target.value })}
            />

            <Textarea
              label="Catatan / Keterangan"
              rows={3}
              placeholder="Catatan sumber pengadaan, garansi, dll..."
              value={formData.keterangan || ''}
              onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="secondary" onClick={() => router.push('/sinapra/aset')}>
              Batal
            </Button>
            <Button variant="primary" type="submit" icon={<Save size={16} />} loading={isSubmitting}>
              Simpan Perubahan
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
