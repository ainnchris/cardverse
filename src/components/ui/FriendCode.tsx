'use client';
import React, { useEffect, useState } from 'react';
import { Copy, Search } from 'lucide-react';

type Friend = { id: string; username: string; avatar_url: string | null; level: number };

export function FriendCode({ onFound }: { onFound: (p: Friend) => void }) {
  const [mine, setMine] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    fetch('/api/friend-code').then((r) => r.json()).then((d) => setMine(d.mine ?? '')).catch(() => {});
  }, []);
  const search = async () => {
    const d = await (await fetch(`/api/friend-code?code=${encodeURIComponent(code)}`)).json();
    if (d.player) onFound(d.player);
    setMsg(d.player ? `Jogador encontrado: ${d.player.username} (nível ${d.player.level})` : 'Nenhum jogador com esse código.');
  };
  return (
    <div className="max-w-md space-y-2 rounded-2xl border-2 border-cyan-400/30 bg-black/40 p-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        Seu código
        <button type="button" onClick={() => void navigator.clipboard.writeText(mine)} className="flex items-center gap-1.5 font-mono text-sm font-bold text-cyan-200">
          {mine || '...'} <Copy className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código do amigo (CV-...)" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#090d18] px-3 py-2 font-mono text-sm uppercase text-white" />
        <button type="button" onClick={() => void search()} className="cv-btn-primary px-4 py-2 text-xs"><Search className="h-4 w-4" /> Buscar</button>
      </div>
      {msg && <p className="text-xs font-bold text-slate-200">{msg}</p>}
    </div>
  );
}
