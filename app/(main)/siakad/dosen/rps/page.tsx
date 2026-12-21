'use client';

import { RpsDosenList } from '../../rps/_components/RpsDosenList';

// Portal RPS dosen/pengelola. Terpisah dari /siakad/rps (milik mahasiswa) agar menu sidebar aktif dengan benar.
export default function SiakadDosenRpsPage() {
  return <RpsDosenList />;
}
