'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, Loader2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageCropModalProps {
  file: File | null;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

const FRAME_W = 300;
const FRAME_H = 420; // exact 5:7 card aspect ratio

export function ImageCropModal({
  file,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const imageUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const [naturalSize, setNaturalSize] = useState({ w: 1, h: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [exporting, setExporting] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  useEffect(() => {
    if (!imageUrl) return;
    return () => URL.revokeObjectURL(imageUrl);
  }, [imageUrl]);

  if (!file || !imageUrl) return null;

  // Base scale that fits the image to cover the 5:7 frame at zoom = 1
  const coverScale = Math.max(
    FRAME_W / naturalSize.w,
    FRAME_H / naturalSize.h
  );
  const displayScale = coverScale * zoom;

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.dragging) return;
    setOffset({
      x: dragRef.current.baseX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.baseY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  const handleExportCropped = async () => {
    const img = imgRef.current;
    if (!img) return;
    setExporting(true);
    try {
      // Export at full native pixel resolution of the cropped area (no quality loss)
      const outW = Math.max(FRAME_W, Math.round(FRAME_W / displayScale));
      const outH = Math.round(outW * (FRAME_H / FRAME_W));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Map frame center + offset back to natural image coordinates
      const ratioToOut = outW / FRAME_W;
      const drawW = naturalSize.w * displayScale * ratioToOut;
      const drawH = naturalSize.h * displayScale * ratioToOut;
      const drawX = outW / 2 - drawW / 2 + offset.x * ratioToOut;
      const drawY = outH / 2 - drawH / 2 + offset.y * ratioToOut;

      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      // Keep lossless PNG or high-quality WebP/JPEG (quality 1.0)
      const targetMime =
        file.type === 'image/webp' || file.type === 'image/jpeg'
          ? file.type
          : 'image/png';
      const ext =
        targetMime === 'image/webp'
          ? 'webp'
          : targetMime === 'image/jpeg'
          ? 'jpg'
          : 'png';

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, targetMime, 1.0)
      );

      if (!blob) return;
      const croppedFile = new File([blob], `card-crop.${ext}`, {
        type: targetMime,
      });
      onConfirm(croppedFile);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={onCancel}
    >
      <div
        className="cv-panel w-full max-w-lg space-y-5 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crop className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-lg font-bold text-white">
              Ajustar &amp; Cortar Arte da Carta (5:7)
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive 5:7 Crop Frame */}
        <div className="flex justify-center">
          <div
            className="relative cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-cyan-400 bg-[#050507] shadow-xl active:cursor-grabbing"
            style={{ width: FRAME_W, height: FRAME_H }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) =>
                Math.max(0.5, Math.min(4, +(z - e.deltaY * 0.001).toFixed(2)))
              );
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Recorte da carta"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({
                  w: el.naturalWidth || 1,
                  h: el.naturalHeight || 1,
                });
              }}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
              style={{
                width: naturalSize.w,
                height: naturalSize.h,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${displayScale})`,
                transformOrigin: 'center center',
              }}
            />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <ZoomOut className="h-4 w-4 text-slate-400" />
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-cyan-400"
            />
            <ZoomIn className="h-4 w-4 text-slate-400" />
            <span className="w-12 text-right font-mono text-xs font-bold text-white">
              {zoom.toFixed(2)}x
            </span>
          </div>
          <p className="text-center text-[11px] font-semibold text-slate-400">
            Arraste a imagem para enquadrar • Use o controle ou scroll para dar zoom.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              className="cv-btn-dark px-3 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Centralizar
            </button>
            <button
              type="button"
              onClick={() => onConfirm(file)}
              className="cv-btn-dark px-3 py-2 text-xs"
            >
              Usar Original
            </button>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportCropped()}
            className="cv-btn-primary px-5 py-2.5 text-xs"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Cortar e Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
