'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface SignaturePadProps {
  /** Data-URI PNG tanda tangan saat ini, atau null bila kosong. */
  value?: string | null;
  onChange: (value: string | null) => void;
  label?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
}

// Resolusi kanvas tetap (rasio 3:1) agar ukuran PNG kecil dan konsisten di semua layar.
const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 300;
const INK_COLOR = '#0f172a';
const INK_WIDTH = 5;

/**
 * Kanvas tanda tangan coret (mouse, stylus, atau jari). Hasilnya PNG transparan.
 */
export function SignaturePad({ value, onChange, label, hint, error, disabled = false }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const [drawn, setDrawn] = useState(false);
  const isEmpty = !value && !drawn;

  const getContext = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d') ?? null;
    if (ctx) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK_COLOR;
      ctx.lineWidth = INK_WIDTH;
    }
    return ctx;
  }, []);

  // Muat gambar dari luar (mis. data dari server); abaikan nilai yang berasal dari coretan sendiri.
  useEffect(() => {
    const next = value ?? null;
    if (next === lastEmittedRef.current) return;
    lastEmittedRef.current = next;
    const canvas = canvasRef.current;
    const ctx = getContext();
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (!next) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    };
    img.src = next;
  }, [value, getContext]);

  const pointFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = pointFromEvent(e);
    lastPointRef.current = p;
    const ctx = getContext();
    if (!ctx) return;
    // Titik tunggal tetap terlihat.
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.stroke();
    setDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    const ctx = getContext();
    if (!ctx) return;
    const p = pointFromEvent(e);
    const last = lastPointRef.current;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastPointRef.current = p;
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    lastEmittedRef.current = dataUrl;
    onChange(dataUrl);
  };

  const handleClear = () => {
    getContext()?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    lastEmittedRef.current = null;
    setDrawn(false);
    onChange(null);
  };

  return (
    <div className="flex flex-col gap-2">
      {label && <span className="text-xs font-semibold text-slate-700">{label}</span>}

      <div
        className="relative rounded-lg bg-white overflow-hidden"
        style={{
          border: `1.5px dashed ${error ? 'var(--danger)' : 'var(--border-default, #cbd5e1)'}`,
          aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}`,
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          aria-label="Area coret tanda tangan"
          className="absolute inset-0 w-full h-full cursor-crosshair"
          style={{ touchAction: 'none' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
        />
        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
            <PenLine size={24} />
            <span className="text-xs font-medium">Coret tanda tangan di sini</span>
          </div>
        )}
        {/* Garis dasar tanda tangan */}
        <div className="pointer-events-none absolute left-4 right-4 bottom-4 border-b border-slate-200" />
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-2xs text-slate-500">{hint || 'Gunakan mouse, stylus, atau jari.'}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<Eraser size={14} />}
          onClick={handleClear}
          disabled={disabled || isEmpty}
        >
          Hapus
        </Button>
      </div>

      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}
