'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { brandingService } from '@/services/branding.service';
import { SYSTEM_LOGO_UPDATED_EVENT } from '@/components/layout/SystemLogo';

export const DEFAULT_SYSTEM_TITLE = 'SSO Campus';
export const SYSTEM_TITLE_UPDATED_EVENT = 'ragi:system-title-updated';

const SystemTitleContext = createContext(DEFAULT_SYSTEM_TITLE);

export function notifySystemTitleUpdated(title: string) {
  window.dispatchEvent(new CustomEvent(SYSTEM_TITLE_UPDATED_EVENT, { detail: title }));
}

function applySystemTitle(pageTitle: string, systemTitle: string, previousTitle: string): string {
  if (pageTitle === DEFAULT_SYSTEM_TITLE) return systemTitle;

  if (pageTitle.startsWith(`${DEFAULT_SYSTEM_TITLE} —`)) {
    return `${systemTitle}${pageTitle.slice(DEFAULT_SYSTEM_TITLE.length)}`;
  }

  for (const previousTitleSuffix of [` | ${previousTitle}`, ` - ${previousTitle}`]) {
    if (pageTitle.endsWith(previousTitleSuffix)) {
      return `${pageTitle.slice(0, -previousTitle.length)}${systemTitle}`;
    }
  }

  for (const separator of [' | ', ' - ']) {
    const defaultSuffix = `${separator}${DEFAULT_SYSTEM_TITLE}`;
    if (pageTitle.endsWith(defaultSuffix)) {
      return `${pageTitle.slice(0, -DEFAULT_SYSTEM_TITLE.length)}${systemTitle}`;
    }

    const legacySuffix = `${separator}Integrasi Sistem Kampus`;
    if (pageTitle.endsWith(legacySuffix)) {
      return `${pageTitle.slice(0, -'Integrasi Sistem Kampus'.length)}${systemTitle}`;
    }
  }

  return pageTitle;
}

export function SystemBrandingProvider({ children }: { children: ReactNode }) {
  const [systemTitle, setSystemTitle] = useState(DEFAULT_SYSTEM_TITLE);
  const [systemLogoUrl, setSystemLogoUrl] = useState('');
  const previousTitle = useRef(DEFAULT_SYSTEM_TITLE);
  const defaultFavicons = useRef<
    Array<{ element: HTMLLinkElement; href: string | null; type: string | null }> | null
  >(null);
  const generatedFavicon = useRef<HTMLLinkElement | null>(null);

  useEffect(() => {
    let active = true;
    let hasLocalTitleUpdate = false;
    const handleTitleUpdated = (event: Event) => {
      const title = (event as CustomEvent<string>).detail;
      if (typeof title === 'string' && title.trim()) {
        hasLocalTitleUpdate = true;
        setSystemTitle(title.trim());
      }
    };
    const handleLogoUpdated = (event: Event) => {
      const url = (event as CustomEvent<string>).detail;
      if (typeof url === 'string') setSystemLogoUrl(url);
    };

    brandingService
      .getPublicBranding()
      .then((branding) => {
        if (active) {
          if (!hasLocalTitleUpdate && branding.system_title.trim()) {
            setSystemTitle(branding.system_title.trim());
          }
          setSystemLogoUrl(branding.system_logo_url || '');
        }
      })
      .catch((error: unknown) => {
        console.error('Gagal memuat branding website.', error);
      });

    window.addEventListener(SYSTEM_TITLE_UPDATED_EVENT, handleTitleUpdated);
    window.addEventListener(SYSTEM_LOGO_UPDATED_EVENT, handleLogoUpdated);
    return () => {
      active = false;
      window.removeEventListener(SYSTEM_TITLE_UPDATED_EVENT, handleTitleUpdated);
      window.removeEventListener(SYSTEM_LOGO_UPDATED_EVENT, handleLogoUpdated);
    };
  }, []);

  useEffect(() => {
    if (defaultFavicons.current === null) {
      defaultFavicons.current = Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'),
      ).map((element) => ({
        element,
        href: element.getAttribute('href'),
        type: element.getAttribute('type'),
      }));
    }

    const fallbackLinks = defaultFavicons.current;
    if (systemLogoUrl) {
      if (fallbackLinks.length > 0) {
        fallbackLinks.forEach(({ element }) => {
          element.href = systemLogoUrl;
          element.removeAttribute('type');
        });
      } else {
        const element = generatedFavicon.current ?? document.createElement('link');
        element.rel = 'icon';
        element.href = systemLogoUrl;
        if (!element.isConnected) document.head.appendChild(element);
        generatedFavicon.current = element;
      }
      return;
    }

    fallbackLinks.forEach(({ element, href, type }) => {
      if (href === null) element.removeAttribute('href');
      else element.setAttribute('href', href);
      if (type === null) element.removeAttribute('type');
      else element.setAttribute('type', type);
    });
    generatedFavicon.current?.remove();
    generatedFavicon.current = null;
  }, [systemLogoUrl]);

  useEffect(() => {
    const updateDocumentTitle = () => {
      const titleElement = document.querySelector('title');
      if (!titleElement) return;

      const nextTitle = applySystemTitle(titleElement.textContent || '', systemTitle, previousTitle.current);
      if (nextTitle !== titleElement.textContent) document.title = nextTitle;
    };

    updateDocumentTitle();
    const observer = new MutationObserver(updateDocumentTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    previousTitle.current = systemTitle;

    return () => observer.disconnect();
  }, [systemTitle]);

  return <SystemTitleContext.Provider value={systemTitle}>{children}</SystemTitleContext.Provider>;
}

export function SystemBrandName({ className }: { className?: string }) {
  const systemTitle = useSystemTitle();
  return <span className={className}>{systemTitle}</span>;
}

export function useSystemTitle(): string {
  return useContext(SystemTitleContext);
}
