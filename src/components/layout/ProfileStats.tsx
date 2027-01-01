'use client';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Hammer, TrendingUp } from 'lucide-react';
import { CrystalIcon } from '@/components/ui/CrystalIcon';
import { computeLevelProgress } from '@/lib/progression';

/** Saldos e progresso de nível dentro do card do jogador. */
export function ProfileStats() {
  const path = usePathname();
  const [w, setW] = useState<{ xp: number; crystals: number; upgrade_points: number } | null>(null);
  useEffect(() => {
    const load = () => fetch('/api/wallet').then((r) => r.json()).then((d) => setW(d.wallet)).catch(() => {});
    void load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [path]);
  if (!w) return null;
  const p = computeLevelProgress(Number(w.xp));
  return (
    <div className="mt-2 w-full space-y-2 border-t border-white/10 pt-2">
      <div className="flex justify-between text-[11px] text-white">
        <span className="flex items-center gap-1" title="XP"><TrendingUp className="h-3.5 w-3.5 text-violet-300" />{Number(w.xp).toLocaleString('pt-BR')}</span>
        <span className="flex items-center gap-1" title="Cristais"><CrystalIcon className="h-3.5 w-3.5" />{w.crystals}</span>
        <span className="flex items-center gap-1" title="Pontos de melhoria"><Hammer className="h-3.5 w-3.5 text-pink-300" />{w.upgrade_points}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500" style={{ width: `${p.progressPct}%` }} />
      </div>
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
        Faltam {Math.max(0, p.nextLevelXp - p.xp)} XP para o nível {p.level + 1}
      </p>
    </div>
  );
}
