'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const STEPS = [
  { title: 'Bem-vindo ao CardVerse!', text: 'Colecione cartas, abra pacotes e batalhe com a galera.', href: '/pacotes', button: 'Começar' },
  { title: '1. Abra seu pacote', text: 'Abra o Pacote Inicial e rasgue para ver sua carta.', href: '/colecao', button: 'Já abri' },
  { title: '2. Sua coleção', text: 'Sua carta está aqui. Toque nela para ver os detalhes.', href: '/batalhas', button: 'Vamos lutar' },
  { title: '3. Primeira batalha', text: 'Escolha sua carta, o Bot fácil e comece.', href: '/batalhas', button: 'Entendi!' },
];
const SHOP = [['/loja', 'Loja Diária'], ['/mercado', 'Mercado'], ['/trocas', 'Trocas']];

export function ShopTabs() {
  const path = usePathname();
  if (!SHOP.some(([h]) => h === path)) return null;
  return (
    <nav className="flex justify-center gap-2 px-4 pt-6">
      {SHOP.map(([h, l]) => (
        <Link key={h} href={h} className={`${h === path ? 'cv-btn-primary' : 'cv-btn-dark'} px-4 py-2 text-xs`}>{l}</Link>
      ))}
    </nav>
  );
}

export function FirstSteps() {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    let saved = 0;
    try { saved = Number(localStorage.getItem('cv-guia') ?? 0); } catch {}
    const t = setTimeout(() => setStep(saved), 400);
    return () => clearTimeout(t);
  }, []);
  const go = (n: number) => {
    setStep(n);
    try { localStorage.setItem('cv-guia', String(n)); } catch {}
  };
  const path = usePathname();
  if (step === null || step >= STEPS.length || path === '/login') return null;
  const s = STEPS[step];
  const welcome = step === 0;
  return (
    <div className={welcome ? 'fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4' : 'fixed bottom-4 right-4 z-[90] p-2'}>
      <div className="cv-panel w-80 max-w-full space-y-3 p-5 text-center">
        {welcome && <div className="text-5xl">⬡</div>}
        <h3 className="font-display text-xl font-bold text-cyan-200">{s.title}</h3>
        <p className="text-sm text-slate-300">{s.text}</p>
        <Link href={s.href} onClick={() => go(step + 1)} className="cv-btn-primary px-5 py-2.5 text-sm">{s.button}</Link>
        <button type="button" onClick={() => go(STEPS.length)} className="block w-full text-xs text-slate-500 underline">Pular guia</button>
      </div>
    </div>
  );
}
