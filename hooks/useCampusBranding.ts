'use client';

import { useEffect, useState } from 'react';
import { brandingService } from '@/services/branding.service';
import { DEFAULT_SYSTEM_TITLE } from '@/components/layout/SystemBranding';

export interface CampusBranding {
  namaKampus: string;
  logoUrl: string;
}

export function useCampusBranding(): CampusBranding {
  const [branding, setBranding] = useState<CampusBranding>({
    namaKampus: DEFAULT_SYSTEM_TITLE,
    logoUrl: '',
  });

  useEffect(() => {
    let active = true;
    brandingService
      .getPublicBranding()
      .then((res) => {
        if (!active) return;
        setBranding({
          namaKampus: res.system_title?.trim() || DEFAULT_SYSTEM_TITLE,
          logoUrl: res.system_logo_url || '',
        });
      })
      .catch(() => {
        // Fallback ke default jika gagal memuat branding
      });

    return () => {
      active = false;
    };
  }, []);

  return branding;
}
