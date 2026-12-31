'use client';
import React, { useEffect, useState } from 'react';

/** Artes das cartas, desfocadas, alternando no fundo. */
export function HeroBackdrop({ images }: { images: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 5000);
    return () => clearInterval(t);
  }, [images.length]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_at_center,#000_40%,transparent_75%)]">
      {images.map((src, n) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-md transition-opacity duration-[1500ms]" style={{ opacity: n === i ? 0.45 : 0 }} />
      ))}
    </div>
  );
}
