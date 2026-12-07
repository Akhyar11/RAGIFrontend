'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { lmsService } from '@/services/lms.service';

export type LmsLang = 'id' | 'en';

interface LanguageContextValue {
  lang: LmsLang;
  setLang: (lang: LmsLang) => void;
  toggleLang: () => void;
  enabled: boolean;
  mode: 'formal' | 'standard';
  refreshConfig: () => Promise<void>;
}

const STORAGE_KEY = 'rag_lms_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'id',
  setLang: () => {},
  toggleLang: () => {},
  enabled: true,
  mode: 'formal',
  refreshConfig: async () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LmsLang>('id');
  const [enabled, setEnabled] = useState<boolean>(true);
  const [mode, setMode] = useState<'formal' | 'standard'>('formal');

  const refreshConfig = useCallback(async () => {
    try {
      const res = await lmsService.getTranslationConfig();
      const cfg = res.data;
      if (!cfg) return;

      setEnabled(Boolean(cfg.enabled));
      if (cfg.mode === 'formal' || cfg.mode === 'standard') {
        setMode(cfg.mode);
      }

      if (cfg.default_lang === 'id' || cfg.default_lang === 'en') {
        try {
          const saved = localStorage.getItem(STORAGE_KEY);
          if (!saved) {
            setLangState(cfg.default_lang);
          }
        } catch {
          setLangState(cfg.default_lang);
        }
      }
    } catch {
      // Abaikan bila belum dapat dimuat; UI tetap memakai nilai default.
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'id' || saved === 'en') {
        setLangState(saved);
      }
    } catch {
      // ignore storage failure
    }
    refreshConfig();
  }, [refreshConfig]);

  const setLang = useCallback((nextLang: LmsLang) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'id' ? 'en' : 'id');
  }, [lang, setLang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, enabled, mode, refreshConfig }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
