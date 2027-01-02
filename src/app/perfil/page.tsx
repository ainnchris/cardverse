'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import type { PlayerProfile } from '@/lib/server/auth';
import type { CardDefinition } from '@/types/card';

interface AchievementItem {
  key: string;
  category: string;
  title: string;
  description: string;
  xpReward: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'local' | 'supabase'>('local');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [ownedCards, setOwnedCards] = useState<CardDefinition[]>([]);
  const [showcaseIds, setShowcaseIds] = useState<string[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [activeTitle, setActiveTitle] = useState('Novato do Cardverse');
  const [titles, setTitles] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      requirementLabel: string;
      unlocked: boolean;
    }>
  >([]);
  const [titleFilter, setTitleFilter] = useState('all');
  const [savingTitle, setSavingTitle] = useState(false);
  const [savingShowcase, setSavingShowcase] = useState(false);
  const [page, setPage] = useState(0);
  const [collectionStats, setCollectionStats] = useState({
    uniqueOwned: 0,
    totalCards: 0,
    totalCopies: 0,
  });

  useEffect(() => {
    void (async () => {
      try {
        const [meRes, cardsRes, invRes, achRes, titleRes] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/cards', { cache: 'no-store' }),
          fetch('/api/inventory', { cache: 'no-store' }),
          fetch('/api/achievements', { cache: 'no-store' }),
          fetch('/api/profile/title', { cache: 'no-store' }),
        ]);

        const meData = await meRes.json();
        const cardsData = await cardsRes.json();
        const invData = await invRes.json();

        setMode(meData.mode ?? 'local');
        setProfile(meData.profile ?? null);

        const cards: CardDefinition[] = cardsData.cards ?? [];
        const instances: Array<{ cardId: string }> = invData.instances ?? [];
        const uniqueIds = new Set(instances.map((i) => i.cardId));

        setOwnedCards(cards.filter((c) => uniqueIds.has(c.id)));
        setCollectionStats({
          uniqueOwned: uniqueIds.size,
          totalCards: cards.length,
          totalCopies: instances.length,
        });

        if (achRes.ok) {
          const achData = await achRes.json();
          setAchievements(achData.achievements ?? []);
        }
        if (titleRes.ok) {
          const tData = await titleRes.json();
          setActiveTitle(tData.activeTitle ?? 'Novato do Cardverse');
          setTitles(tData.titles ?? []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleToggleShowcase = async (cardId: string) => {
    const next = showcaseIds.includes(cardId)
      ? showcaseIds.filter((id) => id !== cardId)
      : [...showcaseIds, cardId].slice(0, 4);

    setShowcaseIds(next);
    setSavingShowcase(true);
    try {
      await fetch('/api/profile/showcase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardIds: next }),
      });
    } finally {
      setSavingShowcase(false);
    }
  };

  const handleEquipTitle = async (titleName: string) => {
    setSavingTitle(true);
    try {
      const res = await fetch('/api/profile/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: titleName }),
      });
      if (res.ok) {
        setActiveTitle(titleName);
      }
    } finally {
      setSavingTitle(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando perfil...
      </div>
    );
  }

  const pct =
    collectionStats.totalCards > 0
      ? Math.round(
          (collectionStats.uniqueOwned / collectionStats.totalCards) * 100
        )
      : 0;

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {mode === 'supabase' && !profile ? (
        <div className="cv-panel p-8 text-center">
          <User className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="font-display mt-3 text-xl font-bold text-white">
            Você ainda não está conectado
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Faça login com Discord ou Google para acessar seu perfil, vitrine e conquistas.
          </p>
          <Link
            href="/login"
            className="font-display mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-indigo-300/60 border-b-4 border-b-indigo-900 bg-[#5865F2] px-5 py-3 text-sm font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            Entrar
          </Link>
        </div>
      ) : (
        <>
          <div className="cv-panel p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {profile?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={profile.username}
                    className="h-16 w-16 rounded-2xl border-2 border-cyan-400/50 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-cyan-400/35 bg-cyan-950/40 text-cyan-300">
                    <User className="h-7 w-7" />
                  </div>
                )}

                <div>
                  <span className="font-display mb-1 inline-block rounded-lg border border-fuchsia-400/40 bg-fuchsia-950/50 px-2.5 py-0.5 text-xs font-bold text-fuchsia-200">
                    {activeTitle}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-bold text-white">
                      {profile ? profile.username : 'Jogador Local'}
                    </h1>
                    {profile?.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-fuchsia-950/50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-fuchsia-200">
                        <ShieldCheck className="h-3 w-3" />
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {profile ? `ID: ${profile.id}` : 'Modo Local'}
                  </p>
                </div>
              </div>

              {profile && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="cv-btn-dark px-4 py-2 text-xs"
                >
                  <LogOut className="h-4 w-4" />
                  Sair
                </button>
              )}
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border-2 border-white/10 bg-black/45 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Award className="h-4 w-4 text-amber-400" />
                  Nível &amp; XP
                </div>
                <div className="font-display mt-1.5 text-2xl font-bold text-white">
                  Nível {profile?.level ?? 1}
                </div>
                <div className="text-xs text-slate-400">
                  {profile?.xp ?? 0} XP acumulados
                </div>
              </div>

              <div className="rounded-2xl border-2 border-white/10 bg-black/45 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <BookOpen className="h-4 w-4 text-cyan-400" />
                  Coleção
                </div>
                <div className="font-display mt-1.5 text-2xl font-bold text-cyan-300">
                  {pct}%
                </div>
                <div className="text-xs text-slate-400">
                  {collectionStats.uniqueOwned} / {collectionStats.totalCards} únicas
                </div>
              </div>

              <div className="rounded-2xl border-2 border-white/10 bg-black/45 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Copy className="h-4 w-4 text-fuchsia-400" />
                  Inventário
                </div>
                <div className="font-display mt-1.5 text-2xl font-bold text-fuchsia-300">
                  {collectionStats.totalCopies}
                </div>
                <div className="text-xs text-slate-400">cópias registradas</div>
              </div>

              <div className="rounded-2xl border-2 border-white/10 bg-black/45 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Trophy className="h-4 w-4 text-emerald-400" />
                  Conquistas
                </div>
                <div className="font-display mt-1.5 text-2xl font-bold text-emerald-300">
                  {unlockedCount} / {achievements.length}
                </div>
                <div className="text-xs text-slate-400">desbloqueadas</div>
              </div>
            </div>
          </div>

          {/* Showcase Section */}
          <section className="cv-panel space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
                  <Sparkles className="h-5 w-5 text-amber-400" />
                  Vitrine do Perfil (até 4 cartas)
                </h2>
                <p className="text-xs font-semibold text-slate-400">
                  Clique nas cartas abaixo para destacar suas favoritas no perfil.
                </p>
              </div>
              {savingShowcase && (
                <span className="text-xs font-bold text-cyan-300">Salvando...</span>
              )}
            </div>

            {ownedCards.length === 0 ? (
              <p className="text-xs font-semibold text-slate-400">
                Obtenha cartas em pacotes ou trocas para montar sua vitrine!
              </p>
            ) : (
              <>
              <div className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-4">
                {ownedCards.slice(page * 8, page * 8 + 8).map((card) => {
                  const active = showcaseIds.includes(card.id);
                  return (
                    <div key={card.id} className="relative flex flex-col items-center">
                      <HoloCard
                        card={card}
                        owned
                        size="sm"
                        onClick={() => void handleToggleShowcase(card.id)}
                      />
                      <span
                        className={`mt-2 rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          active
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {active ? 'Na Vitrine' : 'Destacar'}
                      </span>
                    </div>
                  );
                })}
              </div>
            {ownedCards.length > 8 && (
              <div className="flex items-center justify-center gap-3 pt-3">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="cv-btn-dark px-4 py-2 text-xs disabled:opacity-40">Anterior</button>
                <span className="text-xs font-bold text-slate-300">Página {page + 1} de {Math.ceil(ownedCards.length / 8)}</span>
                <button type="button" disabled={(page + 1) * 8 >= ownedCards.length} onClick={() => setPage(page + 1)} className="cv-btn-dark px-4 py-2 text-xs disabled:opacity-40">Próxima</button>
              </div>
            )}
              </>
            )}
          </section>

          {/* Achievements */}
          <section className="cv-panel space-y-4 p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
              <Trophy className="h-5 w-5 text-amber-400" />
              Conquistas ({unlockedCount}/{achievements.length})
            </h2>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {achievements.map((ach) => (
                <div
                  key={ach.key}
                  className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${
                    ach.unlocked
                      ? 'border-emerald-400/40 bg-emerald-950/25'
                      : 'border-white/10 bg-black/35 opacity-70'
                  }`}
                >
                  {ach.unlocked ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  ) : (
                    <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                  )}
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {ach.category}
                      {ach.xpReward > 0 ? ` • +${ach.xpReward} XP` : ''}
                    </div>
                    <div className="font-display text-sm font-bold text-white">
                      {ach.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-300">
                      {ach.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 200 Titles Selector */}
          <section className="cv-panel space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
                  <Award className="h-5 w-5 text-fuchsia-400" />
                  Títulos do Perfil ({titles.filter((t) => t.unlocked).length}/
                  {titles.length})
                </h2>
                <p className="text-xs font-semibold text-slate-400">
                  Desbloqueie até 200 títulos e equipe o seu favorito para exibir no ranking e no perfil público.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {savingTitle && (
                  <span className="text-xs font-bold text-cyan-300">
                    Equipando...
                  </span>
                )}
                <select
                  value={titleFilter}
                  onChange={(e) => setTitleFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#090d18] px-3 py-2 text-xs font-bold text-white"
                >
                  <option value="all">Todas as Categorias</option>
                  <option value="unlocked">Apenas Desbloqueados</option>
                  <option value="Nível">Nível</option>
                  <option value="Coleção">Coleção</option>
                  <option value="Cópias">Cópias</option>
                  <option value="Batalha">Batalha</option>
                  <option value="Trocas">Trocas</option>
                  <option value="Raridade">Raridade</option>
                </select>
              </div>
            </div>

            <div className="grid max-h-80 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {titles
                .filter((t) => {
                  if (titleFilter === 'all') return true;
                  if (titleFilter === 'unlocked') return t.unlocked;
                  return t.category === titleFilter;
                })
                .map((t) => {
                  const isEquipped = activeTitle === t.name;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!t.unlocked || savingTitle}
                      onClick={() => void handleEquipTitle(t.name)}
                      className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-xs transition ${
                        isEquipped
                          ? 'border-fuchsia-400 bg-fuchsia-950/50 text-white'
                          : t.unlocked
                          ? 'border-white/15 bg-black/40 text-slate-200 hover:border-cyan-400/50'
                          : 'cursor-not-allowed border-white/5 bg-black/25 text-slate-500 opacity-60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-display truncate text-sm font-bold">
                          {t.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {t.category} • {t.requirementLabel}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          isEquipped
                            ? 'bg-fuchsia-400 text-slate-950'
                            : t.unlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/5 text-slate-500'
                        }`}
                      >
                        {isEquipped ? 'Ativo' : t.unlocked ? 'Equipar' : 'Bloq.'}
                      </span>
                    </button>
                  );
                })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
