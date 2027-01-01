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

  const handleLogin = async (provider: 'discord' | 'google') => {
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
      provider,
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
              Autenticação segura com Discord ou Google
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
          onClick={() => void handleLogin('discord')}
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

        <button
          type="button"
          onClick={() => void handleLogin('google')}
          disabled={loading || configured === false}
          className="font-display flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-400 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 shadow-lg transition hover:-translate-y-0.5 hover:brightness-95 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.2-4.8 3.2-8.1z" />
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.3 1.1-3.7 1.1-2.9 0-5.300-1.900-6.200-4.500H2.100v2.800A11 11 0 0 0 12 23z" />
            <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.4V7H2.100a11 11 0 0 0 0 10z" />
            <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.100 7l3.700 2.800C6.700 7.200 9.100 5.400 12 5.400z" />
          </svg>
          Entrar com Google
        </button>

        <p className="rounded-xl border border-amber-400/30 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-200">
          <strong>Já joga pelo Discord?</strong> Continue entrando por ele. Se o e-mail do Google for o mesmo do Discord, normalmente é a mesma conta.
          Se for outro e-mail, será criada uma conta nova, sem as suas cartas.
        </p>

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
