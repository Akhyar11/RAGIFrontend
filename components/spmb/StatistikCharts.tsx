'use client';

import { useState } from 'react';
import type { PeminatProdi, RekapKodeDiskon, TrenHarian, WaktuDaftar } from '@/types/spmb-statistik.types';

const PRIMARY = 'var(--module-primary, var(--primary-600))';
// Pasangan kategorikal yang sudah lolos uji buta warna; nilai selalu ditulis sebagai teks.
const SERI_1 = '#257de0';
const SERI_2 = '#f47230';

const angka = (n: number) => n.toLocaleString('id-ID');
export const persen = (n: number, dari: number) =>
  dari > 0 ? `${((n / dari) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : '0%';

export function ChartCard({ title, subtitle, action, className = '', children }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`card flex min-w-0 flex-col ${className}`}>
      <div className="card-header flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1 p-4">{children}</div>
    </section>
  );
}

const Kosong = () => <p className="py-6 text-center text-xs text-slate-500">Belum ada data.</p>;

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-slate-600">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function FunnelChart({ data }: { data: { label: string; value: number }[] }) {
  const awal = data[0]?.value ?? 0;
  if (!awal) return <Kosong />;

  return (
    <ol className="space-y-2">
      {data.map((item, i) => {
        const sebelum = i > 0 ? data[i - 1].value : item.value;
        return (
          <li key={item.label} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[10rem_1fr_11rem] sm:gap-3">
            <span className="text-xs font-medium text-slate-700">{item.label}</span>
            <div className="flex h-8 justify-center rounded bg-slate-50">
              <div
                className="h-full rounded transition-all duration-500"
                style={{ width: `${Math.min(100, (item.value / awal) * 100)}%`, minWidth: item.value ? 4 : 0, background: PRIMARY }}
              />
            </div>
            <span className="text-xs text-slate-500">
              <b className="text-slate-900">{angka(item.value)}</b> · {persen(item.value, awal)} dari total
              {i > 0 && sebelum > 0 && <span className="block">{persen(item.value, sebelum)} dari tahap sebelumnya</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const hariMs = 86_400_000;
const tanggalPendek = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Mengisi hari tanpa pendaftar agar sumbu waktu proporsional. */
function lengkapi(data: TrenHarian[]): TrenHarian[] {
  if (!data.length) return [];
  const peta = new Map(data.map((d) => [d.tanggal, d]));
  const hasil: TrenHarian[] = [];
  const akhir = Date.parse(data[data.length - 1].tanggal);
  for (let t = Date.parse(data[0].tanggal); t <= akhir; t += hariMs) {
    const tanggal = new Date(t).toISOString().slice(0, 10);
    hasil.push(peta.get(tanggal) ?? { tanggal, total: 0, bayar: 0 });
  }
  return hasil;
}

const RENTANG = [
  { label: '7 hari', hari: 7 },
  { label: '30 hari', hari: 30 },
  { label: '90 hari', hari: 90 },
  { label: 'Semua', hari: 0 },
] as const;

export function TrenPendaftaranChart({ data }: { data: TrenHarian[] }) {
  const [rentang, setRentang] = useState<number>(0);
  const [kumulatif, setKumulatif] = useState(true);
  const [tabel, setTabel] = useState(false);
  const [aktif, setAktif] = useState<number | null>(null);

  const semua = lengkapi(data);
  const terpotong = rentang ? semua.slice(-rentang) : semua;
  const titik = terpotong.reduce<TrenHarian[]>((hasil, d) => {
    const lalu = kumulatif ? hasil[hasil.length - 1] : undefined;
    hasil.push({ tanggal: d.tanggal, total: d.total + (lalu?.total ?? 0), bayar: d.bayar + (lalu?.bayar ?? 0) });
    return hasil;
  }, []);

  if (!titik.length) return <Kosong />;

  const maks = Math.max(4, Math.ceil(Math.max(...titik.map((d) => d.total)) / 4) * 4);
  const posisi = (i: number) => ((i + 0.5) / titik.length) * 100;
  const sorot = aktif !== null ? titik[aktif] : undefined;
  const seri = [
    { label: 'Sudah membayar', color: SERI_1 },
    { label: 'Belum membayar', color: SERI_2 },
  ];
  const tombol = (on: boolean) => `btn btn-sm ${on ? 'btn-primary' : 'btn-secondary'}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Legend items={seri} />
        <div className="flex flex-wrap gap-2">
          {RENTANG.map((r) => (
            <button key={r.label} type="button" className={tombol(rentang === r.hari)} onClick={() => { setRentang(r.hari); setAktif(null); }}>
              {r.label}
            </button>
          ))}
          <button type="button" className={tombol(kumulatif)} aria-pressed={kumulatif} onClick={() => setKumulatif(!kumulatif)}>Kumulatif</button>
          <button type="button" className={tombol(tabel)} aria-pressed={tabel} onClick={() => setTabel(!tabel)}>Tabel</button>
        </div>
      </div>

      {tabel ? (
        <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
          {[...titik].reverse().map((d) => (
            <li key={d.tanggal} className="flex justify-between gap-3 py-1.5">
              <span className="text-slate-600">{tanggalPendek(d.tanggal)}</span>
              <span className="text-slate-900"><b>{angka(d.total)}</b> mendaftar · {angka(d.bayar)} membayar</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex gap-2">
          <div className="flex h-60 w-8 flex-col justify-between text-right text-2xs text-slate-400">
            {[4, 3, 2, 1, 0].map((n) => <span key={n} className="-my-1.5">{angka((maks / 4) * n)}</span>)}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="relative h-60 touch-none"
              role="img"
              aria-label="Tren pendaftaran"
              onPointerLeave={() => setAktif(null)}
            >
              <div className="absolute inset-0 flex flex-col justify-between">
                {[4, 3, 2, 1, 0].map((n) => <span key={n} className="h-px bg-slate-200" />)}
              </div>
              <div className="absolute inset-0 flex items-end">
                {titik.map((d, i) => (
                  <div
                    key={d.tanggal}
                    className={`flex h-full min-w-0 flex-1 items-end justify-center px-px ${aktif === i ? 'bg-slate-100/70' : ''}`}
                    onPointerEnter={() => setAktif(i)}
                    onPointerDown={() => setAktif(i)}
                  >
                    <div className="flex w-full max-w-6 flex-col justify-end overflow-hidden rounded-t" style={{ height: `${(d.total / maks) * 100}%` }}>
                      <div style={{ flexGrow: d.total - d.bayar, background: SERI_2 }} />
                      <div style={{ flexGrow: d.bayar, background: SERI_1 }} />
                    </div>
                  </div>
                ))}
              </div>

              {sorot && aktif !== null && (
                <div
                  className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-md"
                  style={posisi(aktif) > 50 ? { right: `${100 - posisi(aktif) + 2}%` } : { left: `${posisi(aktif) + 2}%` }}
                >
                  <p className="font-bold text-slate-900">{tanggalPendek(sorot.tanggal)}</p>
                  <p className="text-slate-600">Mendaftar: {angka(sorot.total)}</p>
                  <p className="text-slate-600">Sudah membayar: {angka(sorot.bayar)} ({persen(sorot.bayar, sorot.total)})</p>
                </div>
              )}
            </div>
            <div className="mt-1 flex justify-between text-2xs text-slate-400">
              <span>{tanggalPendek(titik[0].tanggal)}</span>
              <span>{tanggalPendek(titik[titik.length - 1].tanggal)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function DonutChart({ data }: { data: { label: string; value: number }[] }) {
  const [aktif, setAktif] = useState<number | null>(null);
  const total = data.reduce((n, d) => n + d.value, 0);
  if (!total) return <Kosong />;

  const warna = [SERI_1, SERI_2, '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
  const sorot = aktif !== null ? data[aktif] : undefined;

  // Batas akhir tiap irisan dalam persen lingkaran.
  const batas = data.map((_, i) => (data.slice(0, i + 1).reduce((n, v) => n + v.value, 0) / total) * 100);
  const celah = data.filter((d) => d.value > 0).length > 1 ? 0.6 : 0;
  const irisan = data.map((d, i) => {
    const mulai = i ? batas[i - 1] : 0;
    const akhir = Math.max(mulai, batas[i] - celah);
    const isi = warna[i % warna.length];
    const tampil = aktif === null || aktif === i ? isi : `color-mix(in srgb, ${isi} 35%, white)`;
    return `${tampil} ${mulai}% ${akhir}%, white ${akhir}% ${batas[i]}%`;
  });

  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <div className="relative h-40 w-40">
        <div
          className="h-full w-full rounded-full"
          role="img"
          aria-label="Komposisi"
          style={{ background: `conic-gradient(${irisan.join(', ')})` }}
          onPointerMove={(e) => {
            const kotak = e.currentTarget.getBoundingClientRect();
            const dx = e.clientX - kotak.left - kotak.width / 2;
            const dy = e.clientY - kotak.top - kotak.height / 2;
            const posisi = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 100;
            const indeks = batas.findIndex((v) => posisi <= v);
            setAktif(indeks < 0 ? null : indeks);
          }}
          onPointerLeave={() => setAktif(null)}
        />
        <div className="pointer-events-none absolute inset-5 flex flex-col items-center justify-center rounded-full bg-white">
          <span className="text-2xl font-bold text-slate-900">{sorot ? persen(sorot.value, total) : angka(total)}</span>
          <span className="max-w-24 text-center text-2xs text-slate-500">{sorot?.label ?? 'pendaftar'}</span>
        </div>
      </div>
      <ul className="min-w-40 flex-1 space-y-1">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2 text-xs" onPointerEnter={() => setAktif(i)} onPointerLeave={() => setAktif(null)}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: warna[i % warna.length] }} />
            <span className="flex-1 text-slate-600">{d.label}</span>
            <b className="text-slate-900">{angka(d.value)}</b>
            <span className="w-12 text-right text-slate-500">{persen(d.value, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Batang horizontal satu seri; kelebihan baris dilipat menjadi "Lainnya". */
export function RankingChart({ data, batas = 8 }: { data: { label: string; value: number }[]; batas?: number }) {
  if (!data.length) return <Kosong />;

  const urut = [...data].sort((a, b) => b.value - a.value);
  const sisa = urut.slice(batas);
  const baris = sisa.length
    ? [...urut.slice(0, batas), { label: `Lainnya (${sisa.length})`, value: sisa.reduce((n, d) => n + d.value, 0) }]
    : urut;
  const total = urut.reduce((n, d) => n + d.value, 0);
  const maks = Math.max(1, ...baris.map((d) => d.value));

  return (
    <ul className="space-y-2">
      {baris.map((d) => (
        <li key={d.label} className="group" title={`${d.label}: ${angka(d.value)} (${persen(d.value, total)})`}>
          <div className="flex justify-between gap-3 text-xs">
            <span className="truncate text-slate-600">{d.label}</span>
            <span className="shrink-0 text-slate-500"><b className="text-slate-900">{angka(d.value)}</b> · {persen(d.value, total)}</span>
          </div>
          <div className="mt-1 h-2 rounded bg-slate-100">
            <div className="h-full rounded transition-all duration-500 group-hover:opacity-75" style={{ width: `${(d.value / maks) * 100}%`, background: PRIMARY }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PeminatProdiChart({ data, lulus }: { data: PeminatProdi[]; lulus: { nama_prodi?: string; total_lulus: number }[] }) {
  if (!data.length) return <Kosong />;

  const diterima = new Map(lulus.map((l) => [l.nama_prodi, Number(l.total_lulus)]));
  const maks = Math.max(1, ...data.map((d) => d.pilihan1 + d.pilihan2));

  return (
    <div className="space-y-3">
      <Legend items={[{ label: 'Pilihan 1', color: SERI_1 }, { label: 'Pilihan 2', color: SERI_2 }]} />
      <ul className="space-y-2">
        {data.map((d) => (
          <li key={d.nama_prodi} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[16rem_1fr_12rem] sm:gap-3">
            <span className="truncate text-xs text-slate-700" title={d.nama_prodi}>{d.nama_prodi}</span>
            <div className="flex h-4 gap-0.5">
              {d.pilihan1 > 0 && <div className="rounded-sm" title={`Pilihan 1: ${d.pilihan1}`} style={{ width: `${(d.pilihan1 / maks) * 100}%`, background: SERI_1 }} />}
              {d.pilihan2 > 0 && <div className="rounded-sm" title={`Pilihan 2: ${d.pilihan2}`} style={{ width: `${(d.pilihan2 / maks) * 100}%`, background: SERI_2 }} />}
            </div>
            <span className="text-xs text-slate-500">
              <b className="text-slate-900">{angka(d.pilihan1)}</b> + {angka(d.pilihan2)} · {angka(diterima.get(d.nama_prodi) ?? 0)} lulus
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const rupiah = (n: number) => `Rp${angka(n)}`;

export function KodeDiskonChart({ data, totalPendaftar }: { data: RekapKodeDiskon[]; totalPendaftar: number }) {
  if (!data.length) return <Kosong />;

  const dipakai = data.reduce((n, d) => n + d.dipakai, 0);
  const bayar = data.reduce((n, d) => n + d.sudah_bayar, 0);
  const potongan = data.reduce((n, d) => n + d.total_potongan, 0);
  const maks = Math.max(1, ...data.map((d) => d.dipakai));
  const ringkasan = [
    { label: 'Pendaftar memakai kode', nilai: angka(dipakai), catatan: `${persen(dipakai, totalPendaftar)} dari total pendaftar` },
    { label: 'Pengguna kode yang membayar', nilai: angka(bayar), catatan: `${persen(bayar, dipakai)} dari pengguna kode` },
    { label: 'Total potongan', nilai: rupiah(potongan), catatan: `${angka(data.length)} kode diskon` },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ringkasan.map((r) => (
          <div key={r.label} className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">{r.label}</p>
            <p className="text-lg font-bold text-slate-900">{r.nilai}</p>
            <p className="text-2xs text-slate-500">{r.catatan}</p>
          </div>
        ))}
      </div>
      <Legend items={[{ label: 'Sudah membayar', color: SERI_1 }, { label: 'Belum membayar', color: SERI_2 }]} />
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.kode} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[14rem_1fr_14rem] sm:gap-3">
            <span className="truncate text-xs text-slate-700" title={d.nama}>
              <b>{d.kode}</b> · {d.nama}{!d.aktif && ' (nonaktif)'}
            </span>
            <div className="flex h-4 gap-0.5 rounded-sm bg-slate-50">
              {d.sudah_bayar > 0 && <div className="rounded-sm" title={`Sudah membayar: ${d.sudah_bayar}`} style={{ width: `${(d.sudah_bayar / maks) * 100}%`, background: SERI_1 }} />}
              {d.dipakai > d.sudah_bayar && <div className="rounded-sm" title={`Belum membayar: ${d.dipakai - d.sudah_bayar}`} style={{ width: `${((d.dipakai - d.sudah_bayar) / maks) * 100}%`, background: SERI_2 }} />}
            </div>
            <span className="text-xs text-slate-500">
              <b className="text-slate-900">{angka(d.dipakai)}</b>
              {d.batas_penggunaan !== null && ` / ${angka(d.batas_penggunaan)} kuota`} dipakai · {rupiah(d.total_potongan)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function HeatmapWaktuChart({ data }: { data: WaktuDaftar[] }) {
  const [sorot, setSorot] = useState<string | null>(null);
  if (!data.length) return <Kosong />;

  const peta = new Map(data.map((d) => [`${d.hari}-${d.jam}`, d.total]));
  const maks = Math.max(...data.map((d) => d.total));
  const puncak = data.find((d) => d.total === maks)!;
  const jamTeks = (j: number) => `${String(j).padStart(2, '0')}.00`;

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-600" aria-live="polite">
        {sorot ?? `Paling ramai: ${HARI[puncak.hari - 1]} pukul ${jamTeks(puncak.jam)} (${angka(maks)} pendaftar)`}
      </p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[36rem] grid-cols-[2rem_repeat(24,minmax(0,1fr))] gap-0.5">
          {HARI.map((nama, h) => (
            <div key={nama} className="contents">
              <span className="text-2xs text-slate-500">{nama}</span>
              {Array.from({ length: 24 }, (_, jam) => {
                const total = peta.get(`${h + 1}-${jam}`) ?? 0;
                const teks = `${nama} ${jamTeks(jam)}: ${angka(total)} pendaftar`;
                return (
                  <div key={jam} className="relative h-5 overflow-hidden rounded-sm bg-slate-100 hover:ring-2 hover:ring-slate-400" title={teks} onPointerEnter={() => setSorot(teks)} onPointerLeave={() => setSorot(null)}>
                    {total > 0 && <div className="absolute inset-0" style={{ background: PRIMARY, opacity: 0.2 + 0.8 * (total / maks) }} />}
                  </div>
                );
              })}
            </div>
          ))}
          <span />
          {Array.from({ length: 24 }, (_, jam) => (
            <span key={jam} className="text-center text-2xs text-slate-400">{jam % 3 === 0 ? jam : ''}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
