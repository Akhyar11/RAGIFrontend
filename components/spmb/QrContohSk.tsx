'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR contoh pada pratinjau templat; QR asli dibuat server per surat saat PDF dicetak. */
export function QrContohSk({ size = 90 }: { size?: number }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/validasi-sk/PRATINJAU`, { margin: 1, width: size * 2 }).then(setSrc);
  }, [size]);

  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="Contoh QR keaslian surat" width={size} height={size} /> : null;
}
