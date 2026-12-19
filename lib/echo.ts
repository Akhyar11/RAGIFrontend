import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import apiClient from '@/lib/axios';

let echo: Echo<'reverb'> | null = null;

/** wsHost harus berupa nama host saja; buang skema (https://), jalur, dan garis miring akhir bila ikut terisi di env. */
function normalizeHost(value: string | undefined): string {
  return (value ?? '').trim().replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '');
}

/** Koneksi WebSocket bersama; null bila server realtime belum dikonfigurasi. */
export function getEcho(): Echo<'reverb'> | null {
  const key = process.env.NEXT_PUBLIC_REVERB_APP_KEY;
  if (echo || !key || typeof window === 'undefined') return echo;

  const tls = process.env.NEXT_PUBLIC_REVERB_SCHEME === 'https';
  const port = Number(process.env.NEXT_PUBLIC_REVERB_PORT) || (tls ? 443 : 80);
  echo = new Echo({
    broadcaster: 'reverb',
    Pusher,
    key,
    wsHost: normalizeHost(process.env.NEXT_PUBLIC_REVERB_HOST) || window.location.hostname,
    wsPort: port,
    wssPort: port,
    forceTLS: tls,
    enabledTransports: ['ws', 'wss'],
    // Otorisasi lewat apiClient agar token dan header yang sama ikut terkirim.
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: (error: Error | null, data: { auth: string } | null) => void) => {
        apiClient
          .post('/v1/broadcasting/auth', { socket_id: socketId, channel_name: channel.name })
          .then((res) => callback(null, res.data))
          .catch((error: Error) => callback(error, null));
      },
    }),
  });

  return echo;
}
