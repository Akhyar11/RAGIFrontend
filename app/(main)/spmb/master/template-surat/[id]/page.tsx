'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Edit, Download, FileText, Building2, UserRound, Layers, CalendarRange, Hash } from 'lucide-react';
import { spmbService } from '@/services/spmb.service';
import { TemplateSuratSpmb } from '@/types/spmb.types';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export default function DetailTemplateSuratPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;
  const router = useRouter();

  const [template, setTemplate] = useState<TemplateSuratSpmb | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);
        const res = await spmbService.getTemplateSuratDetail(id);
        if (res.data) {
          setTemplate(res.data);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Gagal memuat detail template surat';
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [id]);

  const handlePreviewPdf = async () => {
    if (!template) return;
    const toastId = toast.loading('Menyiapkan pratinjau dokumen PDF...');
    try {
      const blob = await spmbService.previewTemplateSuratPdf(template.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = `Preview-Template-${template.kode}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Pratinjau PDF berhasil diunduh', { id: toastId });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal membuat pratinjau PDF';
      toast.error(message, { id: toastId });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 animate-pulse">
        <div className="h-10 bg-slate-200 rounded w-1/3" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="card h-64 bg-slate-100 lg:col-span-1" />
          <div className="card h-96 bg-slate-100 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Detail Template Surat"
          description="Template surat tidak ditemukan"
          backUrl="/spmb/master/template-surat"
        />
        <div className="card p-6 text-center text-slate-500">
          Data template surat tidak ditemukan atau telah dihapus.
        </div>
      </div>
    );
  }

  const nomorFormat = `{nomor_urut}/${template.klasifikasi_surat?.kode || '{kode_klasifikasi}'}/${
    template.unit_surat?.kode || '{kode_unit}'
  }/{bulan_romawi}/{tahun}`;
  const jenisSurat = template.jenis_surat?.replace(/_/g, ' ') || '-';
  const namaPenandatangan = template.penandatangan?.nama || template.nama_penandatangan || '-';
  const jabatanPenandatangan = template.penandatangan?.jabatan || template.jabatan_penandatangan || '-';
  const nipPenandatangan = template.penandatangan?.nomor_induk || template.nip_penandatangan || '-';

  const infoRows: { icon: React.ReactNode; label: string; value: React.ReactNode }[] = [
    { icon: <Hash size={16} />, label: 'Kode Template', value: template.kode },
    { icon: <FileText size={16} />, label: 'Jenis Surat', value: <span className="capitalize">{jenisSurat}</span> },
    { icon: <Layers size={16} />, label: 'Berlaku untuk Jalur', value: template.jalur_masuk?.nama || 'Semua Jalur Pendaftaran' },
    { icon: <CalendarRange size={16} />, label: 'Berlaku untuk Gelombang', value: template.gelombang?.nama || 'Semua Gelombang' },
  ];

  return (
    <div className="animate-fade-in flex flex-col gap-4 md:gap-6">
      <PageHeader
        title={template.nama}
        description={`Pratinjau dan konfigurasi template dokumen ${template.kode}`}
        backUrl="/spmb/master/template-surat"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={handlePreviewPdf}
              icon={<Download size={16} />}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Pratinjau PDF
            </Button>
            <Button
              onClick={() => router.push(`/spmb/master/template-surat/${template.id}/edit`)}
              icon={<Edit size={16} />}
              style={{ backgroundColor: 'var(--module-primary)' }}
            >
              Edit Template
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 items-start">
        {/* ── Pratinjau Surat (di mobile tampil lebih dulu) ── */}
        <div className="lg:col-span-2 lg:order-2 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Pratinjau Dokumen</h3>
            {template.is_active ? (
              <Badge variant="success">Aktif</Badge>
            ) : (
              <Badge variant="danger">Tidak Aktif</Badge>
            )}
          </div>

          <div className="card p-4 sm:p-6 bg-white">
            <article className="font-serif text-slate-800 flex flex-col gap-4 text-xs leading-relaxed break-words">
              {/* Kop */}
              <header
                className="text-center flex flex-col gap-2 pb-4 border-b-2"
                style={{ borderColor: 'var(--module-primary)' }}
              >
                <div
                  className="mx-auto w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'var(--module-primary-subtle, #f1f5f9)', color: 'var(--module-primary)' }}
                >
                  <Building2 size={20} />
                </div>
                <p className="text-sm font-bold uppercase tracking-wide text-slate-900">
                  {template.kop_nama_institusi || 'Nama Institusi'}
                </p>
                <p className="font-semibold uppercase text-slate-700">{template.kop_nama_sub || 'Sub Unit / Panitia'}</p>
                <p className="text-2xs text-slate-500 whitespace-pre-line">{template.kop_alamat_kontak || '-'}</p>
              </header>

              {/* Judul & nomor */}
              <div className="text-center flex flex-col gap-2">
                <p className="text-sm font-bold uppercase underline underline-offset-4 text-slate-900">
                  {template.judul_surat || 'Judul Dokumen'}
                </p>
                <code className="mx-auto max-w-full text-2xs font-mono bg-slate-100 px-2 py-1 rounded text-slate-700 break-all">
                  Nomor: {nomorFormat}
                </code>
              </div>

              {/* Konsideran */}
              <section className="flex flex-col gap-2">
                <span className="text-2xs font-sans uppercase tracking-wider text-slate-400">Konsideran</span>
                <p className="whitespace-pre-line text-justify">{template.teks_pembuka || '-'}</p>
              </section>

              {/* Diktum */}
              <section
                className="rounded-lg p-4 text-center font-semibold border"
                style={{
                  backgroundColor: 'var(--module-primary-subtle, #f8fafc)',
                  borderColor: 'var(--module-primary)',
                  color: 'var(--module-primary)',
                }}
              >
                <span className="block text-2xs font-sans uppercase tracking-wider opacity-70 mb-2">Diktum Keputusan</span>
                {template.teks_keputusan || '-'}
              </section>

              {/* Petunjuk */}
              <section className="flex flex-col gap-2">
                <span className="text-2xs font-sans uppercase tracking-wider text-slate-400">Petunjuk Daftar Ulang</span>
                <p className="whitespace-pre-line text-justify">{template.petunjuk_daftar_ulang || '-'}</p>
              </section>

              {/* Pengesahan */}
              <section className="flex justify-end pt-2">
                <div className="text-center flex flex-col gap-2 min-w-0 max-w-[16rem]">
                  <p>{template.kota_penetapan || 'Kota'}, [tanggal penetapan]</p>
                  <p className="font-semibold">{jabatanPenandatangan}</p>
                  <div className="h-16 flex items-center justify-center text-2xs font-sans text-slate-300 italic">
                    {template.tanda_tangan_gambar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={template.tanda_tangan_gambar} alt="Tanda tangan" className="h-16 w-auto" />
                    ) : (
                      'tanda tangan'
                    )}
                  </div>
                  <p className="font-bold underline underline-offset-2">{namaPenandatangan}</p>
                  <p className="text-2xs">NIP/NIDN: {nipPenandatangan}</p>
                </div>
              </section>

              {template.catatan_kaki && (
                <footer className="pt-4 border-t border-slate-200 text-2xs italic text-slate-500">
                  {template.catatan_kaki}
                </footer>
              )}
            </article>
          </div>
        </div>

        {/* ── Panel Samping: Metadata ── */}
        <div className="lg:col-span-1 lg:order-1 flex flex-col gap-4">
          <div className="card p-4 flex flex-col gap-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b pb-2">
              Identitas Template
            </h3>
            <dl className="flex flex-col gap-4">
              {infoRows.map((row) => (
                <div key={row.label} className="flex items-start gap-3">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--module-primary-subtle, #f1f5f9)', color: 'var(--module-primary)' }}
                  >
                    {row.icon}
                  </span>
                  <div className="min-w-0">
                    <dt className="text-2xs uppercase text-slate-400">{row.label}</dt>
                    <dd className="text-xs font-semibold text-slate-800 break-words">{row.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>

          <div className="card p-4 flex flex-col gap-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b pb-2">
              Penandatangan
            </h3>
            <div className="flex items-start gap-3">
              <span
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--module-primary-subtle, #f1f5f9)', color: 'var(--module-primary)' }}
              >
                <UserRound size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 break-words">{namaPenandatangan}</p>
                <p className="text-2xs text-slate-500 break-words">{jabatanPenandatangan}</p>
                <p className="text-2xs font-mono text-slate-500">{nipPenandatangan}</p>
                {template.penandatangan && (
                  <span className="mt-2 inline-block"><Badge variant="blue">Terhubung SIMPEG</Badge></span>
                )}
              </div>
            </div>
            <p className="text-2xs text-slate-500">
              Nomor resmi diterbitkan dan disetujui melalui Arsip.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
