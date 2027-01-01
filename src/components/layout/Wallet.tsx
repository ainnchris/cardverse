'use client';
import React, { useEffect, useState } from 'react';
import { Hammer, Star, TrendingUp } from 'lucide-react';
import { CrystalIcon } from '@/components/ui/CrystalIcon';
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
    <div className="flex justify-end px-4 pt-4">
      <div className="cv-panel flex divide-x divide-white/10 px-1 py-2">
        {([['Nível', w.level, Star, 'text-amber-300'], ['XP', w.xp, TrendingUp, 'text-violet-300'], ['Cristais', w.crystals, CrystalIcon, ''], ['Melhoria', w.upgrade_points, Hammer, 'text-pink-300']] as const).map(([label, v, Icon, c]) => (
          <div key={label} className="flex items-center gap-2 px-3">
            <Icon className={`h-5 w-5 ${c}`} />
            <div className="leading-none">
              <b className="font-display block text-sm text-white">{Number(v).toLocaleString('pt-BR')}</b>
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
