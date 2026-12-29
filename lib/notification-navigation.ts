import { getCurrentDomainContext, getModuleUrl, MODULE_LABELS } from '@/lib/domain';
import { getStaticTenantConfig, type TenantConfig } from '@/lib/tenant-config';

/**
 * Normalisasi path relatif notifikasi backend yang tidak punya route langsung
 * di frontend standalone LMS (mis. `/lms/kelas/16` -> `/lms/16`).
 */
function normalizeLegacyModulePath(rawPath: string): string {
  const lmsKelasMatch = rawPath.match(/^\/lms\/kelas\/(\d+)(\/.*|\?.*|#.*)?$/i);
  if (lmsKelasMatch) {
    return `/lms/${lmsKelasMatch[1]}${lmsKelasMatch[2] ?? ''}`;
  }

  // Legacy path `/siakad/lms/...` selalu dialihkan ke modul standalone `/lms/...`.
  if (rawPath === '/siakad/lms' || rawPath.startsWith('/siakad/lms/')) {
    return `/lms${rawPath.slice('/siakad/lms'.length)}`;
  }

  return rawPath;
}

/** Resolve module links through the tenant router and allow only internal destinations. */
export function getNotificationTarget(
  url: string | null,
  tenantConfig: TenantConfig = getStaticTenantConfig(),
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.includes('\\')) return null;

  // Tolak URL absolut eksternal (cegah open redirect).
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;

  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const normalized = normalizeLegacyModulePath(withSlash);
  const code = normalized.split('/')[1]?.split(/[?#]/)[0]?.toLowerCase();

  return code && Object.hasOwn(MODULE_LABELS, code)
    ? getModuleUrl(code, normalized.slice(code.length + 1), undefined, tenantConfig)
    : normalized;
}

/**
 * Navigasi aman lintas-modul: gunakan full navigation (`window.location.href`)
 * bila target berbeda origin atau berbeda modul dari host saat ini agar
 * Next.js RSC `fetch` tidak terblokir CORS saat `proxy.ts` melakukan 307 redirect.
 */
export function navigateToTarget(
  target: string,
  router?: { push: (url: string) => void },
): void {
  if (typeof window === 'undefined' || !target) return;

  if (/^https?:\/\//i.test(target)) {
    try {
      const resolved = new URL(target);
      if (resolved.origin !== window.location.origin) {
        window.location.href = resolved.toString();
        return;
      }
      const relative = `${resolved.pathname}${resolved.search}${resolved.hash}`;
      if (router) {
        router.push(relative);
      } else {
        window.location.href = relative;
      }
      return;
    } catch {
      window.location.href = target;
      return;
    }
  }

  const normalized = normalizeLegacyModulePath(target.startsWith('/') ? target : `/${target}`);
  const targetModule = normalized.split('/')[1]?.split(/[?#]/)[0]?.toLowerCase();
  const currentCtx = getCurrentDomainContext();

  if (
    targetModule &&
    Object.hasOwn(MODULE_LABELS, targetModule) &&
    currentCtx.moduleSlug &&
    targetModule !== currentCtx.moduleSlug
  ) {
    window.location.href = normalized;
    return;
  }

  if (router) {
    router.push(normalized);
    return;
  }

  window.location.href = normalized;
}
