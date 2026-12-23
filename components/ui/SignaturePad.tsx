'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface StrokePoint {
  x: number;
  y: number;
  width: number;
}

interface SignaturePadProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  value?: string | null;
  existingImageUrl?: string | null;
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
}

/**
 * Kanvas tanda tangan digital (pen / sentuh layar / mouse) dengan smoothing & dukungan nilai tersimpan.
 */
export function SignaturePad({
  label = 'Tanda Tangan Pimpinan',
  hint = 'Gunakan stylus pen, jari di layar HP, atau mouse untuk membubuhkan tanda tangan secara langsung.',
  error,
  required = false,
  value,
  existingImageUrl,
  onChange,
  disabled = false,
}: SignaturePadProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<StrokePoint[][]>([]);
  const currentStrokeRef = useRef<StrokePoint[] | null>(null);
  const isDrawingRef = useRef(false);
  const lastEmittedRef = useRef<string | null>(null);
  const [hasStrokes, setHasStrokes] = useState(false);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';

    const drawStroke = (points: StrokePoint[]) => {
      if (points.length === 0) return;
      if (points.length === 1) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, points[0].width / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        const midX = (p0.x + p1.x) / 2;
        const midY = (p0.y + p1.y) / 2;
        ctx.lineWidth = p1.width;
        ctx.beginPath();
        if (i === 1) {
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(midX, midY);
        } else {
          const prevMidX = (points[i - 2].x + p0.x) / 2;
          const prevMidY = (points[i - 2].y + p0.y) / 2;
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
        }
        ctx.stroke();
      }

      const last = points[points.length - 1];
      const prev = points[points.length - 2];
      ctx.lineWidth = last.width;
      ctx.beginPath();
      ctx.moveTo((prev.x + last.x) / 2, (prev.y + last.y) / 2);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    for (const stroke of strokesRef.current) {
      drawStroke(stroke);
    }
    if (currentStrokeRef.current) {
      drawStroke(currentStrokeRef.current);
    }
  }, []);

  useEffect(() => {
    redrawCanvas();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      redrawCanvas();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [redrawCanvas]);

  useEffect(() => {
    if ((value === null || value === '') && strokesRef.current.length > 0) {
      strokesRef.current = [];
      currentStrokeRef.current = null;
      lastEmittedRef.current = null;
      queueMicrotask(() => setHasStrokes(false));
      redrawCanvas();
    }
  }, [value, redrawCanvas]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isPen = e.pointerType === 'pen';
    const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.5;
    const width = isPen ? Math.max(1.4, Math.min(4.2, 1.4 + pressure * 2.6)) : 2.4;
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      width,
    };
  };

  const emitDataUrl = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      lastEmittedRef.current = null;
      onChange(null);
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    lastEmittedRef.current = dataUrl;
    onChange(dataUrl);
  }, [onChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getPoint(e);
    currentStrokeRef.current = [pt];
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current || disabled) return;
    e.preventDefault();
    const pt = getPoint(e);
    const last = currentStrokeRef.current[currentStrokeRef.current.length - 1];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy < 1.5) return;
    currentStrokeRef.current.push(pt);
    redrawCanvas();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (currentStrokeRef.current && currentStrokeRef.current.length > 0) {
      strokesRef.current.push(currentStrokeRef.current);
      currentStrokeRef.current = null;
      setHasStrokes(true);
      redrawCanvas();
      emitDataUrl();
    }
  };

  const handleUndo = () => {
    if (disabled || strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setHasStrokes(strokesRef.current.length > 0);
    redrawCanvas();
    emitDataUrl();
  };

  const handleClear = () => {
    if (disabled) return;
    strokesRef.current = [];
    currentStrokeRef.current = null;
    lastEmittedRef.current = null;
    setHasStrokes(false);
    redrawCanvas();
    onChange(null);
  };

  const savedPreviewUrl = !hasStrokes ? existingImageUrl || (value ? value : null) : null;
  const canClear = hasStrokes || Boolean(value);

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
          <PenTool size={14} className="text-[var(--module-primary)]" />
          <span>
            {label}
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </span>
        </label>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<RotateCcw size={13} />}
            onClick={handleUndo}
            disabled={disabled || !hasStrokes}
          >
            Urungkan
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eraser size={13} />}
            onClick={handleClear}
            disabled={disabled || !canClear}
          >
            Bersihkan
          </Button>
        </div>
      </div>

      {savedPreviewUrl && (
        <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-2xs font-bold uppercase text-emerald-700 block">
              Tanda Tangan Sebelumnya Tersimpan
            </span>
            <p className="text-2xs text-slate-600">
              Jika tidak menggambar ulang di kanvas bawah, tanda tangan ini tetap digunakan.
            </p>
          </div>
          <div className="bg-white border border-emerald-200 rounded-md p-2 self-start sm:self-center">
            <img
              src={savedPreviewUrl}
              alt="Tanda tangan tersimpan"
              className="h-12 w-auto object-contain"
            />
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className={`relative w-full h-52 sm:h-60 rounded-xl border-2 border-dashed transition-colors bg-white overflow-hidden ${
          error
            ? 'border-rose-400 bg-rose-50/20'
            : hasStrokes
            ? 'border-[var(--module-primary)]'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
            <PenTool size={22} className="text-slate-300 mb-2" />
            <p className="text-xs font-medium text-slate-400">
              Area Tanda Tangan Langsung (Pen / Sentuh Layar / Mouse)
            </p>
            <p className="text-2xs text-slate-400 mt-1">
              Silakan goreskan tanda tangan di dalam kotak ini
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-6 bottom-8 border-b border-slate-200" />

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{ touchAction: 'none' }}
          className="w-full h-full block cursor-crosshair touch-none select-none"
        />
      </div>

      {hint && !error && <p className="text-2xs text-slate-500">{hint}</p>}
      {error && <p className="text-2xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
