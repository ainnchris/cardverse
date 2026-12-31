'use client';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/** Saldos sempre à vista. */
export function Wallet() {
  const path = usePathname();
  const [w, setW] = useState<{ level: number; xp: number; crystals: number; upgrade_points: number } | null>(null);
  useEffect(() => {
    const load = () => fetch('/api/wallet').then((r) => r.json()).then((d) => setW(d.wallet)).catch(() => {});
    void load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [path]);
  if (!w) return null;
  return (
    <div className="sticky top-2 z-40 flex justify-end gap-2 px-4 pt-3 text-xs font-black">
      {[['⭐ Nível', w.level, '#fbbf24'], ['✨ XP', w.xp, '#a78bfa'], ['💎 Cristais', w.crystals, '#22d3ee'], ['🔧 PM', w.upgrade_points, '#f472b6']].map(([label, v, c]) => (
        <span key={label as string} className="rounded-full border bg-[#0b1022]/95 px-3 py-1.5 text-white shadow-lg" style={{ borderColor: c as string }}>
          <span className="text-slate-400">{label}</span> {Number(v).toLocaleString('pt-BR')}
        </span>
      ))}
    </div>
  );
}
