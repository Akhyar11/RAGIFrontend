'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '@/lib/axios';
import { clampSidebarWidth, sidebarWidthDefaultPx } from '@/lib/sidebar';
import { TOKEN_KEY } from '@/lib/constants';
import { getCookie, getAuthTokenKey } from '@/lib/domain';

const hasAuthToken = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const tokenKey = getAuthTokenKey();
    const cookieToken = getCookie(tokenKey);
    const localToken = localStorage.getItem(TOKEN_KEY);
    return Boolean(cookieToken || localToken);
  } catch {
    return false;
  }
};

// ============================================================
// UI STORE — Global UI state (sidebar, modal, theme, module colors)
// ============================================================

interface UiState {
  sidebar_open: boolean;
  /** Lebar sidebar hasil drag user, dalam pixel. Di-clamp oleh clampSidebarWidth(). */
  sidebar_width: number;
  active_modal: string | null;
  is_dark_mode: boolean;
  module_color: string | null;
  module_colors: Record<string, string>;
  /** Kode modul terakhir yang dibuka user (untuk konteks halaman profil). */
  last_active_module: string | null;
}

interface UiActions {
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (px: number) => void;
  resetSidebarWidth: () => void;
  openModal: (modalId: string) => void;
  closeModal: () => void;
  toggleDarkMode: () => void;
  setModuleColor: (color: string | null) => void;
  updateModuleColor: (code: string, color: string) => void;
  hydrateModuleColors: (colors: Record<string, string>) => void;
  fetchModuleColor: (currentModuleCode: string) => Promise<void>;
  fetchAllModuleColors: () => Promise<Record<string, string>>;
  setLastActiveModule: (code: string) => void;
}

type UiStore = UiState & UiActions;

export const useUiStore = create<UiStore>()(
  persist(
    (set, get) => ({
      sidebar_open: true,
      sidebar_width: sidebarWidthDefaultPx(),
      active_modal: null,
      is_dark_mode: false,
      module_color: null,
      module_colors: {},
      last_active_module: null,

      toggleSidebar: () => set((state) => ({ sidebar_open: !state.sidebar_open })),
      setSidebarOpen: (open) => set({ sidebar_open: open }),
      setSidebarWidth: (px) => set({ sidebar_width: clampSidebarWidth(px) }),
      resetSidebarWidth: () => set({ sidebar_width: sidebarWidthDefaultPx() }),
      openModal: (modalId) => set({ active_modal: modalId }),
      closeModal: () => set({ active_modal: null }),
      toggleDarkMode: () => set((state) => ({ is_dark_mode: !state.is_dark_mode })),
      
      setModuleColor: (color) => set({ module_color: color }),

      setLastActiveModule: (code) => set({ last_active_module: code.toLowerCase() }),

      updateModuleColor: (code, color) => {
        const lowerCode = code.toLowerCase();
        set((state) => ({
          module_colors: {
            ...state.module_colors,
            [lowerCode]: color,
          },
          module_color: color,
        }));
      },

      hydrateModuleColors: (colors) => {
        if (!colors || Object.keys(colors).length === 0) return;
        set((state) => ({
          module_colors: {
            ...state.module_colors,
            ...colors,
          },
        }));
      },

      fetchModuleColor: async (currentModuleCode: string) => {
        const lowerCode = currentModuleCode.toLowerCase();
        const existingColor = get().module_colors[lowerCode];
        if (existingColor) {
          set({ module_color: existingColor });
          return;
        }

        const mapping = await get().fetchAllModuleColors();
        const activeColor = mapping[lowerCode] || null;
        if (activeColor) {
          set({ module_color: activeColor });
        }
      },

      fetchAllModuleColors: async () => {
        try {
          let list: any[] = [];
          try {
            const res = await api.get('/modules/themes');
            list = res.data?.data || res.data || [];
          } catch {
            if (hasAuthToken()) {
              const res = await api.get('/admin/modules');
              list = res.data?.data || res.data || [];
            }
          }

          const mapping: Record<string, string> = { ...get().module_colors };

          if (Array.isArray(list)) {
            list.forEach((m: any) => {
              if (m.code && m.primary_color) {
                mapping[m.code.toLowerCase()] = m.primary_color;
              }
            });
          }

          set({ module_colors: mapping });
          return mapping;
        } catch (error: any) {
          if (error?.response?.status !== 401) {
            console.error('Failed to fetch all module colors:', error);
          }
          return get().module_colors;
        }
      },
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => localStorage),
      // Status sidebar di mobile (drawer) tidak disimpan, supaya tidak menimpa preferensi sidebar desktop.
      partialize: (state) => ({
        ...state,
        sidebar_open: typeof window !== 'undefined' && window.innerWidth <= 1024 ? true : state.sidebar_open,
      }),
    }
  )
);
