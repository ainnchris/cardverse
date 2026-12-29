'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, KeyRound, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      setConfigured(Boolean(data.configured));
    })();
  }, []);

  const handleDiscordLogin = async () => {
    setErrorText(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorText(
        'Supabase ainda não configurado. Preencha o arquivo .env.local primeiro.'
      );
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setErrorText(error.message);
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-lg items-center justify-center px-4 py-12">
      <div className="cv-panel w-full space-y-6 p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-indigo-400/50 border-b-4 border-b-indigo-900 bg-indigo-950/70 text-indigo-300">
            <KeyRound className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Entrar no Cardverse
            </h1>
            <p className="text-xs font-semibold text-slate-400">
              Autenticação segura via Discord OAuth + Supabase
            </p>
          </div>
        </div>

        {configured === false && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-200">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Configuração Externa Pendente (.env.local)
            </div>
            <p className="mt-1.5">
              O sistema está rodando em <strong>Modo Local</strong> porque as variáveis{' '}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> e{' '}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ainda não foram configuradas.
            </p>
          </div>
        )}

        {errorText && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {errorText}
          </div>
        )}

        <button
          type="button"
          onClick={handleDiscordLogin}
          disabled={loading || configured === false}
          className="font-display flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogIn className="h-4 w-4" />
          )}
          Entrar com Discord
        </button>

        <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Inventário salvo na nuvem
          </span>
          <Link href="/colecao" className="text-cyan-300 hover:underline">
            Voltar à coleção
          </Link>
        </div>
      </div>
    </div>
  );
}
