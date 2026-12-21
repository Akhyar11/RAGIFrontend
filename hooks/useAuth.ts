'use client';

import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { AxiosError } from 'axios';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/auth.service';
import { ROUTES } from '@/lib/constants';
import { getSafeRedirectTarget } from '@/lib/redirect';
import { getDefaultLandingPath, getCookieDomain, getAuthTokenKey } from '@/lib/domain';
import type { LoginRequest, User, Permission } from '@/types/auth.types';

// Helper set cookie untuk middleware Next.js & sharing lintas subdomain (24 jam = 86400 detik)
function setAuthCookies(token: string, userRole: string) {
  const domainAttr = getCookieDomain();
  const tokenKey = getAuthTokenKey();
  const roleKey = tokenKey === 'demo_sso_access_token' ? 'demo_sso_user_role' : 'sso_user_role';
  document.cookie = `${tokenKey}=${token}; ${domainAttr}path=/; max-age=86400; SameSite=Lax`;
  document.cookie = `${roleKey}=${userRole}; ${domainAttr}path=/; max-age=86400; SameSite=Lax`;
}

function clearAuthCookies() {
  const domainAttr = getCookieDomain();
  const tokenKey = getAuthTokenKey();
  const roleKey = tokenKey === 'demo_sso_access_token' ? 'demo_sso_user_role' : 'sso_user_role';
  document.cookie = `${tokenKey}=; ${domainAttr}path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${roleKey}=; ${domainAttr}path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${tokenKey}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${roleKey}=; path=/; max-age=0; SameSite=Lax`;
}

interface RoleEntryLike {
  slug?: string;
  role?: {
    slug?: string;
  };
}

interface UserWithRolesLike {
  roles?: RoleEntryLike[] | null;
}

/**
 * Helper terpusat untuk mendeteksi akun terisolasi Reviewer Eksternal SIPPM (role tunggal).
 */
export function checkIsExternalSippmOnly(userObj: unknown): boolean {
  const candidate = userObj as UserWithRolesLike | null | undefined;
  const roles = Array.isArray(candidate?.roles) ? candidate.roles : [];
  if (roles.length !== 1) return false;
  const slug = String(roles[0]?.role?.slug || roles[0]?.slug || '').toLowerCase();
  return slug === 'reviewer_eksternal_sippm';
}

export function useAuth() {
  const router = useRouter();
  const {
    user,
    access_token,
    is_authenticated,
    is_loading,
    requires_mfa,
    mfa_user_id,
    setAuth,
    setLoading,
    logout: clearAuth,
  } = useAuthStore();

  // Landing default mengikuti subdomain (multi-tenant):
  // subdomain modul -> /<module>, portal SSO -> /dashboard
  const defaultLanding = () => {
    if (typeof window === 'undefined') return ROUTES.DASHBOARD;
    return getDefaultLandingPath(window.location.hostname);
  };

  // Login dengan Backend API Laravel Sanctum
  const login = useCallback(
    async (payload: LoginRequest, redirectPath?: string | null) => {
      setLoading(true);
      try {
        const res = await authService.login(payload);
        
        // Parsing response Laravel Sanctum
        const tokenStr = res?.access_token || res?.data?.access_token || res?.token;
        const userObj: User = res?.data?.id ? res.data : res?.data?.user || res?.user;

        if (tokenStr && userObj) {
          const refreshToken = res?.refresh_token || res?.data?.refresh_token;
          if (!refreshToken) {
            // Tanpa refresh token yang valid, sesi tidak bisa diperpanjang
            // secara aman — jangan login setengah jalan.
            clearAuthCookies();
            clearAuth();
            toast.error('Sesi tidak lengkap dari server. Silakan login ulang.');
            return;
          }
          setAuthCookies(tokenStr, userObj.roles?.[0]?.role?.slug || userObj.roles?.[0]?.slug || 'user');
          setAuth(userObj, tokenStr, refreshToken);
          toast.success(res?.message || `Selamat datang, ${userObj.username || 'Pengguna'}!`);

          const userRoleSlugs = (userObj.roles || []).map((r: { role?: { slug?: string }; slug?: string }) =>
            String(r?.role?.slug || r?.slug || '').toLowerCase()
          ).filter(Boolean);
          const isExternalOnly =
            userRoleSlugs.includes('reviewer_eksternal_sippm') &&
            userRoleSlugs.every((slug: string) => slug === 'reviewer_eksternal_sippm');
          if (isExternalOnly) {
            router.push('/sippm/reviewer');
            return;
          }

          // F-001: hanya navigasi ke target allowlist; input mentah tidak
          // pernah dipakai langsung (cegah open redirect pasca-login).
          const safeRedirect = getSafeRedirectTarget(redirectPath);
          if (safeRedirect) {
            if (/^https?:\/\//i.test(safeRedirect)) {
              window.location.href = safeRedirect;
              return;
            }
            router.push(safeRedirect);
            return;
          }
          router.push(defaultLanding());
        } else {
          toast.error(res?.message || 'Gagal autentikasi dari server.');
        }
      } catch (err: unknown) {
        const error = err as AxiosError<{ message?: string; errors?: Record<string, string[]> }>;
        
        // Tangkap pesan error dari validasi Laravel Sanctum
        const validationErr = error.response?.data?.errors;
        let apiMessage = error.response?.data?.message;

        if (validationErr) {
          const firstKey = Object.keys(validationErr)[0];
          if (firstKey && validationErr[firstKey]?.[0]) {
            apiMessage = validationErr[firstKey][0];
          }
        }

        toast.error(apiMessage || 'Email, username, atau password salah.');
      } finally {
        setLoading(false);
      }
    },
    [setAuth, setLoading, router, clearAuth]
  );

  const registerAndLogin = useCallback(
    async (payload: any, redirectPath?: string | null) => {
      setLoading(true);
      try {
        const res = await authService.register(payload);
        
        // Parsing response Laravel Sanctum
        const tokenStr = res?.access_token || res?.data?.access_token || res?.token;
        const userObj: User = res?.data?.id ? res.data : res?.data?.user || res?.user;

        if (tokenStr && userObj) {
          const refreshToken = res?.refresh_token || res?.data?.refresh_token;
          if (!refreshToken) {
            clearAuthCookies();
            clearAuth();
            toast.error('Sesi tidak lengkap dari server. Silakan login ulang.');
            return;
          }
          setAuthCookies(tokenStr, userObj.roles?.[0]?.role?.slug || userObj.roles?.[0]?.slug || 'user');
          setAuth(userObj, tokenStr, refreshToken);
          // F-001: hanya navigasi ke target allowlist.
          const safeRedirect = getSafeRedirectTarget(redirectPath);
          if (safeRedirect) {
            if (/^https?:\/\//i.test(safeRedirect)) {
              window.location.href = safeRedirect;
              return;
            }
            router.push(safeRedirect);
            return;
          }
          router.push(defaultLanding());
        } else {
          // Fallback if backend doesn't return token
          toast.success('Pendaftaran berhasil! Silakan login.');
          router.push(ROUTES.LOGIN);
        }
      } catch (err: unknown) {
        const error = err as AxiosError<{ message?: string; errors?: Record<string, string[]> }>;
        
        const validationErr = error.response?.data?.errors;
        let apiMessage = error.response?.data?.message;

        if (validationErr) {
          const firstKey = Object.keys(validationErr)[0];
          if (firstKey && validationErr[firstKey]?.[0]) {
            apiMessage = validationErr[firstKey][0];
          }
        }

        toast.error(apiMessage || 'Gagal mendaftar. Silakan coba lagi.');
      } finally {
        setLoading(false);
      }
    },
    [setAuth, setLoading, router, clearAuth]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore
    } finally {
      clearAuthCookies();
      clearAuth();
      toast.success('Anda telah keluar.');
      router.push(ROUTES.LOGIN);
    }
  }, [clearAuth, router]);

  // Cek apakah user memiliki role tertentu
  const hasRole = useCallback(
    (roleSlug: string | string[]) => {
      if (!user) return false;
      const slugs = Array.isArray(roleSlug) ? roleSlug : [roleSlug];
      return (
        user.roles?.some((r: any) => {
          const s = (r.slug || r.role?.slug || (typeof r === 'string' ? r : r.name || '')).toLowerCase();
          return slugs.some((target) => s === target.toLowerCase());
        }) ?? false
      );
    },
    [user]
  );

  // Cek apakah user memiliki permission tertentu (Granular RBAC)
  const hasPermission = useCallback(
    (permSlug: string) => {
      if (!user) return false;

      // Super admin & Admin SIMPEG memiliki semua permission
      if (hasRole('admin') || hasRole('superadmin')) return true;
      if (hasRole('admin_simpeg')) return true;

      // Periksa daftar permission yang terikat pada role-role user
      const shortSlug = permSlug.replace(/^simpeg\.|^iam\./, '');
      return (
        user.roles?.some((r: any) => {
          const perms: Permission[] = r.permissions || r.role?.permissions || [];
          return perms.some(
            (p) =>
              p.slug === permSlug ||
              p.slug === `simpeg.${shortSlug}` ||
              p.slug === `iam.${shortSlug}` ||
              p.slug === shortSlug
          );
        }) ?? false
      );
    },
    [user]
  );

  const isSuperAdmin = useMemo(() => {
    if (!user) return false;
    if ((user as any).is_superadmin !== undefined) {
      return Boolean((user as any).is_superadmin);
    }
    return hasRole('superadmin') || hasRole('admin');
  }, [user, hasRole]);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    if ((user as any).is_admin !== undefined) {
      return Boolean((user as any).is_admin);
    }
    return isSuperAdmin || hasRole('admin');
  }, [user, isSuperAdmin, hasRole]);

  const isDosen = useMemo(() => hasRole('dosen'), [hasRole]);
  const isTendik = useMemo(() => hasRole('tendik'), [hasRole]);
  const isMahasiswa = useMemo(() => hasRole('mahasiswa'), [hasRole]);

  const isAdminSimpeg = useMemo(() => {
    if (!user) return false;
    if (isAdmin || isSuperAdmin) return true;
    return hasRole('admin_simpeg');
  }, [user, isAdmin, isSuperAdmin, hasRole]);

  const isExternalSippmOnly = useMemo(() => {
    if (!user) return false;
    return (
      checkIsExternalSippmOnly(user) &&
      !hasPermission('sippm.dashboard.read') &&
      !hasPermission('sippm.proposal.read') &&
      !hasPermission('sippm.proposal.finalize')
    );
  }, [user, hasPermission]);

  return {
    user,
    access_token,
    is_authenticated,
    is_loading,
    requires_mfa,
    mfa_user_id,
    isAdmin,
    isSuperAdmin,
    isDosen,
    isTendik,
    isMahasiswa,
    isAdminSimpeg,
    isExternalSippmOnly,
    login,
    registerAndLogin,
    logout,
    hasRole,
    hasPermission,
  };
}
