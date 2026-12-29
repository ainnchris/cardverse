'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  Gamepad2,
  Hexagon,
  LogIn,
  Menu,
  PackageOpen,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PlayerProfile } from '@/lib/server/auth';

const BASE_NAV_ITEMS = [
  { href: '/', label: 'Início', icon: Gamepad2 },
  { href: '/colecao', label: 'Coleção', icon: BookOpen },
  { href: '/pacotes', label: 'Pacotes', icon: PackageOpen },
  { href: '/loja', label: 'Loja Diária', icon: ShoppingBag },
  { href: '/mercado', label: 'Mercado', icon: Store },
  { href: '/trocas', label: 'Trocas', icon: ArrowLeftRight },
  { href: '/batalhas', label: 'Batalhas', icon: Swords },
  { href: '/eventos', label: 'Eventos', icon: CalendarClock },
  { href: '/ranking', label: 'Ranking', icon: Trophy },
  { href: '/perfil', label: 'Perfil', icon: User },
  { href: '/admin', label: 'Painel Admin', icon: SlidersHorizontal },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authState, setAuthState] = useState<{
    mode: 'local' | 'supabase';
    profile: PlayerProfile | null;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setAuthState({
            mode: data.mode ?? 'local',
            profile: data.profile ?? null,
          });
        }
      } catch {
        // ignore
      }
    })();
  }, [pathname]);

  const navItems = BASE_NAV_ITEMS.filter((item) => {
    if (
      item.href === '/admin' &&
      authState?.mode === 'supabase' &&
      authState.profile?.role !== 'admin'
    ) {
      return false;
    }
    return true;
  });

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={onNavigate}
          className="group flex items-center gap-3 rounded-2xl border-2 border-white/10 bg-[#0d1226] p-3 transition hover:border-cyan-400/40"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-cyan-300/60 border-b-4 border-b-cyan-800 bg-gradient-to-b from-cyan-400 to-fuchsia-600 shadow-lg shadow-cyan-500/25">
            <Hexagon className="h-5 w-5 text-white drop-shadow" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-wide text-white">
              CARD<span className="text-cyan-300">VERSE</span>
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-fuchsia-300">
              TCG Arena
            </span>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`font-display flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-semibold transition-all ${
                  active
                    ? 'border-cyan-400/60 border-b-4 border-b-cyan-800 bg-gradient-to-r from-cyan-500/25 to-fuchsia-500/15 text-white shadow-lg shadow-cyan-500/10'
                    : 'border-transparent text-slate-300 hover:border-white/15 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-cyan-300' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Auth / Profile Card */}
      <div className="pt-4">
        {authState?.profile ? (
          <Link
            href="/perfil"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#121833] p-2.5 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:border-cyan-400/50"
          >
            {authState.profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={authState.profile.avatarUrl}
                alt={authState.profile.username}
                className="h-9 w-9 shrink-0 rounded-xl border border-white/20 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-950 text-cyan-300">
                <User className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-display truncate text-sm">
                {authState.profile.username}
              </div>
              <div className="mt-0.5 inline-block rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                NV.{authState.profile.level}
              </div>
            </div>
          </Link>
        ) : authState?.mode === 'supabase' ? (
          <Link
            href="/login"
            onClick={onNavigate}
            className="font-display flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-4 py-3 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <LogIn className="h-4 w-4" />
            Entrar com Discord
          </Link>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-cyan-400/35 bg-cyan-950/50 px-3 py-2.5 text-xs font-bold text-cyan-200">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-400" />
            Modo Local
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r-2 border-white/10 bg-[#080c1c]/95 backdrop-blur-xl lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Top Bar + Drawer */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b-2 border-white/10 bg-[#080c1c]/95 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-cyan-300/60 bg-gradient-to-b from-cyan-400 to-fuchsia-600">
            <Hexagon className="h-4 w-4 text-white" />
          </div>
          <span className="font-display text-base font-bold text-white">
            CARD<span className="text-cyan-300">VERSE</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-white/15 bg-[#141b38] text-slate-200"
          aria-label="Abrir menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 border-r-2 border-white/15 bg-[#080c1c]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}
    </>
  );
}
