'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTranslate, type TranslateContextType } from '@/hooks/useTranslate';
import { Languages } from 'lucide-react';

interface TranslatableTextProps {
  text: string;
  context?: TranslateContextType;
  className?: string;
  allowManualToggle?: boolean;
  darkSurface?: boolean;
}

/**
 * Menampilkan teks dinamis (materi, deskripsi tugas, diskusi forum) yang
 * diterjemahkan ke bahasa pilihan pengguna melalui backend cache `lms_translations`.
 */
export default function TranslatableText({
  text,
  context = 'content',
  className = '',
  allowManualToggle = true,
  darkSurface = false,
}: TranslatableTextProps) {
  const { lang, enabled } = useLanguage();
  const { translate } = useTranslate();
  const [displayed, setDisplayed] = useState(text);
  const [manualTarget, setManualTarget] = useState<'id' | 'en' | null>(null);
  const [translating, setTranslating] = useState(false);

  const effectiveTarget = manualTarget ?? (lang === 'en' ? 'en' : null);

  useEffect(() => {
    let active = true;

    if (!enabled || !effectiveTarget || !text?.trim()) {
      setDisplayed(text);
      return;
    }

    setTranslating(true);
    translate(text, { targetLang: effectiveTarget, sourceLang: 'auto', context })
      .then((res) => {
        if (active) setDisplayed(res);
      })
      .finally(() => {
        if (active) setTranslating(false);
      });

    return () => {
      active = false;
    };
  }, [text, effectiveTarget, enabled, context, translate]);

  const handleToggleManual = () => {
    if (manualTarget) {
      setManualTarget(null);
      return;
    }
    setManualTarget(lang === 'en' ? 'id' : 'en');
  };

  return (
    <div className="space-y-1">
      <p className={className}>
        {displayed}
        {translating && (
          <span className={`ml-1.5 text-2xs opacity-60 italic`}>
            (translating...)
          </span>
        )}
      </p>
      {enabled && allowManualToggle && text?.trim() ? (
        <button
          type="button"
          onClick={handleToggleManual}
          className={`inline-flex items-center gap-1 text-2xs font-medium transition-opacity hover:opacity-100 ${
            darkSurface ? 'text-white/75 hover:text-white' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Languages size={11} />
          <span>
            {manualTarget
              ? 'Lihat Asli'
              : lang === 'en'
              ? 'View Indonesian / Toggle'
              : 'Terjemahkan (EN)'}
          </span>
        </button>
      ) : null}
    </div>
  );
}
