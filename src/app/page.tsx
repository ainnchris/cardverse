import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Copy,
  Database,
  Gamepad2,
  PackageOpen,
  SlidersHorizontal,
  Swords,
  Trophy,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { getCurrentAuthContext } from '@/lib/server/auth';
import { LOCAL_DEV_PLAYER_ID } from '@/lib/server/db';
import { repoGetInventory, repoListCards } from '@/lib/server/repository';

export const instant = false;

export default async function HomePage() {
  const [auth, catalog] = await Promise.all([
    getCurrentAuthContext(),
    repoListCards(false),
  ]);

  const ownerId =
    auth.mode === 'supabase' ? auth.profile?.id ?? null : LOCAL_DEV_PLAYER_ID;
  const inventory = await repoGetInventory(ownerId);

  const activeCards = catalog.cards;
  const uniqueOwnedCount = new Set(inventory.instances.map((i) => i.cardId)).size;
  const completionPct =
    activeCards.length > 0
      ? Math.round((uniqueOwnedCount / activeCards.length) * 100)
      : 0;

  const showcaseCards = [...activeCards]
    .sort((a, b) => {
      const rank = { mythic: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
      return rank[b.rarity] - rank[a.rarity];
    })
    .slice(0, 3);

  const gameModes = [
    {
      title: 'Álbum de Coleção',
      description:
        'Veja todas as cartas, descubra raridades faltantes e inspecione suas cópias.',
      href: '/colecao',
      icon: BookOpen,
      status: 'ATIVO',
      active: true,
      accent: 'border-cyan-400/45 border-b-cyan-800 from-[#11243d] to-[#0a1324] text-cyan-300',
    },
    {
      title: 'Abrir Pacotes',
      description:
        'Resgate seu Pacote Inicial, ganhe pacotes a cada 3 níveis e revele cartas raras!',
      href: '/pacotes',
      icon: PackageOpen,
      status: 'NOVO',
      active: true,
      accent: 'border-amber-400/45 border-b-amber-800 from-[#2a1d0d] to-[#140e08] text-amber-300',
    },
    {
      title: 'Painel do Criador',
      description:
        'Crie novas cartas, envie artes e visualize o acabamento holográfico ao vivo.',
      href: '/admin',
      icon: SlidersHorizontal,
      status: 'ADMIN',
      active: true,
      accent: 'border-fuchsia-400/45 border-b-fuchsia-800 from-[#26123b] to-[#12091f] text-fuchsia-300',
    },
    {
      title: 'Central de Trocas',
      description:
        'Troque cartas duplicadas de forma atômica e segura com seus amigos.',
      href: '/trocas',
      icon: ArrowLeftRight,
      status: 'ATIVO',
      active: true,
      accent: 'border-emerald-400/45 border-b-emerald-800 from-[#0d2621] to-[#081512] text-emerald-300',
    },
    {
      title: 'Arena de Batalha',
      description:
        'Duele por turnos contra bots ou jogadores usando Força, Velocidade e Defesa.',
      href: '/batalhas',
      icon: Swords,
      status: 'ATIVO',
      active: true,
      accent: 'border-rose-400/45 border-b-rose-800 from-[#2a1019] to-[#14080c] text-rose-300',
    },
    {
      title: 'Eventos & Limitadas',
      description:
        'Resgate cartas exclusivas de temporadas, eventos e edições limitadas.',
      href: '/eventos',
      icon: CalendarClock,
      status: 'ATIVO',
      active: true,
      accent: 'border-indigo-400/45 border-b-indigo-800 from-[#161838] to-[#0b0c1c] text-indigo-300',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Chunky Gamer Arena Hero */}
      <section className="cv-panel relative overflow-hidden p-6 sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(217,70,239,0.14) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-6">
            <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-cyan-400/45 border-b-4 border-b-cyan-800 bg-cyan-950/60 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-200">
              <Gamepad2 className="h-4 w-4 text-cyan-300" />
              Season 01 • Arena Digital TCG
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white drop-shadow sm:text-5xl lg:text-6xl">
              Colecione, Evolua &amp;{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-fuchsia-400 to-amber-300 bg-clip-text text-transparent">
                Domine o Jogo!
              </span>
            </h1>

            <p className="max-w-xl text-base font-semibold leading-relaxed text-slate-300">
              Monte seu álbum com até 300 cartas holográficas, abra pacotes com chances de{' '}
              <span className="font-extrabold text-amber-300">Lendárias</span> e{' '}
              <span className="font-extrabold text-cyan-300">Míticas</span>,
              evolua até o nível 1500 e batalhe com seus amigos!
            </p>

            <div className="flex flex-wrap gap-3.5">
              <Link href="/pacotes" className="cv-btn-primary px-6 py-3.5 text-sm">
                <PackageOpen className="h-4 w-4" />
                Abrir Pacotes
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/colecao" className="cv-btn-magenta px-6 py-3.5 text-sm">
                <BookOpen className="h-4 w-4" />
                Meu Álbum
              </Link>
              <Link href="/admin" className="cv-btn-dark px-5 py-3.5 text-sm">
                <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
                Criar Cartas
              </Link>
            </div>

            {/* Chunky HUD Counters */}
            <div className="grid grid-cols-3 gap-3 pt-2 sm:max-w-lg">
              <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Database className="h-3.5 w-3.5 text-cyan-400" />
                  Catálogo
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-white">
                  {activeCards.length}
                  <span className="text-xs font-semibold text-slate-500">
                    /{catalog.maxCards}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Álbum
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-amber-300">
                  {completionPct}%
                </div>
              </div>

              <div className="rounded-2xl border-2 border-white/15 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Copy className="h-3.5 w-3.5 text-fuchsia-400" />
                  Cópias
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-fuchsia-300">
                  {inventory.instances.length}
                </div>
              </div>
            </div>
          </div>

          {/* Floating Fanned TCG Deck Showcase */}
          <div className="relative flex min-h-[300px] items-center justify-center py-4">
            <div className="pointer-events-none absolute h-60 w-60 rounded-full bg-gradient-to-tr from-cyan-500/30 via-fuchsia-500/25 to-amber-400/25 blur-3xl" />
            <div className="cv-float relative flex items-center justify-center">
              {showcaseCards.map((card, index) => {
                const fanTransforms = [
                  '-rotate-6 -translate-x-4 translate-y-2 z-10 hover:z-30 hover:rotate-0 hover:-translate-y-2',
                  'z-20 -translate-y-2 hover:z-30 hover:-translate-y-4',
                  'rotate-6 translate-x-4 translate-y-2 z-10 hover:z-30 hover:rotate-0 hover:-translate-y-2',
                ];
                return (
                  <div
                    key={card.id}
                    className={`transition-all duration-300 ${
                      fanTransforms[index] ?? ''
                    } ${index !== 1 ? 'hidden sm:block' : ''}`}
                  >
                    <HoloCard card={card} owned size="sm" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Arcade Game Modes Grid */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">
            Modos &amp; Sistemas do Jogo
          </h2>
          <p className="text-sm font-semibold text-slate-400">
            Escolha sua próxima missão no Cardverse.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gameModes.map((mode) => {
            const Icon = mode.icon;
            const content = (
              <div
                className={`group relative flex h-full flex-col justify-between rounded-2xl border-2 border-b-[6px] bg-gradient-to-b p-5 transition ${
                  mode.accent
                } ${
                  mode.active
                    ? 'hover:-translate-y-1 hover:brightness-110'
                    : 'opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-white/15 bg-black/45 shadow-inner">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`font-display rounded-xl px-3 py-1 text-xs font-bold tracking-wide ${
                        mode.active
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {mode.status}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-lg font-bold text-white">
                    {mode.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-300">
                    {mode.description}
                  </p>
                </div>

                {mode.active && (
                  <div className="font-display mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-white">
                    Jogar / Acessar
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                )}
              </div>
            );

            return mode.href ? (
              <Link key={mode.title} href={mode.href}>
                {content}
              </Link>
            ) : (
              <div key={mode.title}>{content}</div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
