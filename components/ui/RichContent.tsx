'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { isRichHtml, sanitizeRichHtml } from '@/lib/rich-text';

interface RichContentProps {
  /** Isi dari RichTextarea (HTML) atau teks biasa data lama. */
  value: string | null | undefined;
  className?: string;
}

const RICH_CLASSES =
  '[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_pre]:whitespace-pre-wrap [&_sub]:text-[0.75em] [&_sup]:text-[0.75em]';

/** Tampilkan konten WYSIWYG persis seperti di editor; teks biasa (data lama) mempertahankan baris baru. */
export function RichContent({ value, className }: RichContentProps) {
  const text = value ?? '';
  const rich = isRichHtml(text);
  const html = useMemo(() => (rich ? sanitizeRichHtml(text) : ''), [rich, text]);

  if (!rich) {
    return <div className={cn('whitespace-pre-wrap', className)}>{text}</div>;
  }
  return <div className={cn(RICH_CLASSES, className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
