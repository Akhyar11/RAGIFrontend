'use client';

import { Languages } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePathname } from 'next/navigation';

/**
 * Pengalih bahasa ID/EN pada header modul LMS & Presensi.
 */
export function LanguageSwitcher() {
  const pathname = usePathname();
  const { lang, toggleLang, enabled } = useLanguage();

  const isLmsOrPresensi = pathname?.startsWith('/lms') || pathname?.startsWith('/presensi');
  if (!enabled || !isLmsOrPresensi) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={toggleLang}
      title={lang === 'id' ? 'Switch LMS & Presensi to English' : 'Ganti ke Bahasa Indonesia'}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
    >
      <Languages size={15} className="text-slate-500" />
      <span>{lang === 'id' ? 'ID' : 'EN'}</span>
    </button>
  );
}
