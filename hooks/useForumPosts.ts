'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { lmsService } from '@/services/lms.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { LmsForumPost } from '@/types/lms.types';

function mergeDeltaPosts(prev: LmsForumPost[], delta: LmsForumPost[]): LmsForumPost[] {
  if (delta.length === 0) return prev;
  const map = new Map<number, LmsForumPost>();
  prev.forEach((p) => map.set(p.id, p));
  delta.forEach((p) => map.set(p.id, p));
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function prependOlderPosts(prev: LmsForumPost[], older: LmsForumPost[]): LmsForumPost[] {
  if (older.length === 0) return prev;
  const existing = new Set(prev.map((p) => p.id));
  const uniqueOlder = older.filter((p) => !existing.has(p.id));
  if (uniqueOlder.length === 0) return prev;
  return [...uniqueOlder, ...prev].sort((a, b) => a.id - b.id);
}

function maxPostId(list: LmsForumPost[]): number {
  let maxId = 0;
  for (const p of list) {
    if (p.id > maxId) maxId = p.id;
  }
  return maxId;
}

interface SyncCursor {
  serverTime?: string;
  lastId: number;
  total: number;
}

/**
 * Shared hook untuk memuat dan menyinkronkan pesan forum secara efisien:
 * - Muat awal hanya N thread terbaru (`latest: true`, default 30)
 * - Auto-sync delta (`since` & `after_id`) tanpa memicu skeleton/loading flicker
 * - Cursor pagination mundur (`before_id`) untuk tombol "Muat pesan sebelumnya"
 */
export function useForumPosts(
  topikId: number | null,
  options?: { perPage?: number; onTopikChanged?: () => void }
) {
  const perPage = options?.perPage ?? 30;
  const [posts, setPosts] = useState<LmsForumPost[]>([]);
  const [loadingPost, setLoadingPost] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [sending, setSending] = useState(false);

  const cursorRef = useRef<SyncCursor>({ lastId: 0, total: 0 });
  const postsRef = useRef<LmsForumPost[]>([]);
  postsRef.current = posts;
  const syncingRef = useRef(false);

  const loadInitial = useCallback(
    async (tid: number, silent = false) => {
      if (!silent) setLoadingPost(true);
      try {
        const res = await lmsService.listForumPost(tid, { latest: true, per_page: perPage });
        if (res.status === 'success') {
          const items = res.data || [];
          const meta: any = res.meta || {};
          setPosts(items);
          setHasMoreOlder(Boolean(meta.has_more_older));
          cursorRef.current = {
            serverTime: meta.server_time || cursorRef.current.serverTime,
            lastId: maxPostId(items),
            total: typeof meta.total === 'number' ? meta.total : items.length,
          };
        }
      } catch (err: any) {
        if (!silent) toast.error(err?.message || 'Gagal memuat pesan');
      } finally {
        if (!silent) setLoadingPost(false);
      }
    },
    [perPage]
  );

  useEffect(() => {
    cursorRef.current = { lastId: 0, total: 0 };
    if (topikId) {
      loadInitial(topikId);
    } else {
      setPosts([]);
      setHasMoreOlder(false);
    }
  }, [topikId, loadInitial]);

  const syncDelta = useCallback(async (): Promise<boolean> => {
    if (!topikId || syncingRef.current) return false;
    const cursor = cursorRef.current;
    if (!cursor.serverTime && cursor.lastId === 0) {
      await loadInitial(topikId, true);
      return true;
    }

    syncingRef.current = true;
    try {
      const res = await lmsService.listForumPost(topikId, {
        since: cursor.serverTime,
        after_id: cursor.lastId,
        per_page: perPage,
      });
      if (res.status !== 'success') return false;

      const meta: any = res.meta || {};
      const delta = res.data || [];
      const serverTotal = typeof meta.total === 'number' ? meta.total : cursor.total;

      // Jika ada thread induk yang dihapus oleh peserta lain, muat ulang jendela terbaru secara senyap.
      if (serverTotal < cursor.total) {
        await loadInitial(topikId, true);
        return true;
      }

      if (meta.server_time) {
        cursorRef.current.serverTime = meta.server_time;
      }
      cursorRef.current.total = serverTotal;

      if (delta.length > 0) {
        const merged = mergeDeltaPosts(postsRef.current, delta);
        cursorRef.current.lastId = Math.max(cursor.lastId, maxPostId(merged));
        setPosts(merged);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      syncingRef.current = false;
    }
  }, [topikId, perPage, loadInitial]);

  const loadOlder = useCallback(async () => {
    if (!topikId || loadingOlder || postsRef.current.length === 0) return;
    const oldestId = postsRef.current[0].id;
    setLoadingOlder(true);
    try {
      const res = await lmsService.listForumPost(topikId, { before_id: oldestId, per_page: perPage });
      if (res.status === 'success') {
        const older = res.data || [];
        const meta: any = res.meta || {};
        setPosts((prev) => prependOlderPosts(prev, older));
        setHasMoreOlder(Boolean(meta.has_more_older));
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat pesan sebelumnya');
    } finally {
      setLoadingOlder(false);
    }
  }, [topikId, loadingOlder, perPage]);

  const handleSend = useCallback(
    async (isi: string, parentId: number | null) => {
      if (!topikId || !isi.trim()) return;
      setSending(true);
      try {
        await lmsService.createForumPost(topikId, { isi: isi.trim(), parent_id: parentId });
        await syncDelta();
        options?.onTopikChanged?.();
      } catch (err: any) {
        toast.error(err?.response?.data?.errors?.parent_id?.[0] || err?.message || 'Gagal mengirim pesan');
      } finally {
        setSending(false);
      }
    },
    [topikId, syncDelta, options]
  );

  const handleDeletePost = useCallback(
    async (postId: number) => {
      try {
        await lmsService.deleteForumPost(postId);
        toast.success('Pesan dihapus');
        if (topikId) await loadInitial(topikId, true);
      } catch (err: any) {
        toast.error(err?.message || 'Gagal menghapus');
      }
    },
    [topikId, loadInitial]
  );

  const handleEditPost = useCallback(
    async (postId: number, isi: string) => {
      try {
        await lmsService.updateForumPost(postId, { isi });
        toast.success('Pesan diperbarui');
        await syncDelta();
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Gagal mengubah pesan'));
      }
    },
    [syncDelta]
  );

  return {
    posts,
    loadingPost,
    loadingOlder,
    hasMoreOlder,
    sending,
    syncDelta,
    loadOlder,
    reloadLatest: () => (topikId ? loadInitial(topikId, true) : Promise.resolve()),
    handleSend,
    handleDeletePost,
    handleEditPost,
  };
}
