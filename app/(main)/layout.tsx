import { headers } from 'next/headers';
import { MainLayoutClient } from './MainLayoutClient';
import { TenantConfigProvider } from '@/components/tenant-config-provider';
import { getTenantConfig } from '@/lib/tenant-config.server';
import { API_BASE_URL } from '@/lib/constants';

async function fetchInitialModuleColors(): Promise<Record<string, string>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch(`${API_BASE_URL}/modules/themes`, {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return {};
    const json = await res.json();
    const list = json?.data || [];
    if (!Array.isArray(list)) return {};
    const map: Record<string, string> = {};
    for (const m of list) {
      if (m?.code && m?.primary_color) {
        map[String(m.code).toLowerCase()] = String(m.primary_color);
      }
    }
    return map;
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const [requestHeaders, tenantConfig, initialModuleColors] = await Promise.all([
    headers(),
    getTenantConfig(),
    fetchInitialModuleColors(),
  ]);
  const tenantModule = requestHeaders.get('x-tenant-module') ?? 'default';

  return (
    <TenantConfigProvider config={tenantConfig}>
      <MainLayoutClient tenantModule={tenantModule} initialModuleColors={initialModuleColors}>
        {children}
      </MainLayoutClient>
    </TenantConfigProvider>
  );
}
