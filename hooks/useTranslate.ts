'use client';

import { useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { lmsService } from '@/services/lms.service';

const memoryCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string>>();

export type TranslateContextType = 'ui' | 'content' | 'material' | 'forum' | 'general';

function makeCacheKey(
  text: string,
  targetLang: string,
  sourceLang: string,
  mode: string,
  context: string
) {
  return `${targetLang}|${sourceLang}|${mode}|${context}|${text}`;
}

export function useTranslate() {
  const { lang, enabled, mode } = useLanguage();

  const translate = useCallback(
    async (
      text: string,
      options?: {
        targetLang?: 'id' | 'en';
        sourceLang?: 'id' | 'en' | 'auto';
        context?: TranslateContextType;
      }
    ): Promise<string> => {
      const clean = (text || '').trim();
      if (!enabled || !clean) return text;

      const targetLang = options?.targetLang || lang;
      const sourceLang = options?.sourceLang || 'auto';
      const context = options?.context || 'content';
      const key = makeCacheKey(clean, targetLang, sourceLang, mode, context);

      if (memoryCache.has(key)) {
        return memoryCache.get(key)!;
      }

      if (inFlight.has(key)) {
        return inFlight.get(key)!;
      }

      const promise = lmsService
        .translateText({
          text: clean,
          target_lang: targetLang,
          source_lang: sourceLang,
          mode,
          context,
        })
        .then((res) => {
          const out = res?.data?.translated_text;
          if (res?.status === 'success' && out && !res.data?.fallback) {
            memoryCache.set(key, out);
            return out;
          }
          return out || text;
        })
        .catch(() => text)
        .finally(() => {
          inFlight.delete(key);
        });

      inFlight.set(key, promise);
      return promise;
    },
    [lang, enabled, mode]
  );

  return { translate, lang, enabled, mode };
}
