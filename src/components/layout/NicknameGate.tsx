'use client';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { UserPen } from 'lucide-react';

export function NicknameGate() {
  const path = usePathname();
  const [needed, setNeeded] = useState(false);
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/nickname').then((r) => r.json()).then((d) => setNeeded(Boolean(d.needed))).catch(() => {});
  }, [path]);
  if (!needed || path === '/privacidade' || path === '/termos') return null;
  const save = async () => {
    const res = await fetch('/api/nickname', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname }) });
    if (res.ok) window.location.reload();
    else setError((await res.json()).error);
  };
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4">
      <div className="cv-panel w-full max-w-sm space-y-4 p-6 text-center">
        <UserPen className="mx-auto h-10 w-10 text-cyan-300" />
        <h2 className="font-display text-xl font-black text-white">Escolha seu apelido</h2>
        <p className="text-sm text-slate-300">É o nome que os outros jogadores vão ver, no lugar do seu nome do Google.</p>
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} placeholder="Seu apelido" className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3 py-3 text-center text-white" />
        {error && <p className="text-xs font-bold text-rose-300">{error}</p>}
        <button type="button" onClick={() => void save()} className="cv-btn-primary w-full py-3 text-sm">Salvar apelido</button>
      </div>
    </div>
  );
}
