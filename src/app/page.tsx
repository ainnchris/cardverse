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
  ShoppingBag,
  SlidersHorizontal,
  Store,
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
        'Explore todas as cartas, faça fusão Prestige (3x) e recicle duplicatas.',
      href: '/colecao',
      icon: BookOpen,
      status: 'ATIVO',
      accent: 'border-cyan-400/40 border-b-cyan-900 from-[#0e1e33] to-[#08101e] text-cyan-300',
    },
    {
      title: 'Abrir Pacotes & Daily',
      description:
        'Resgate giros diários e abra pacotes de Explorador, Veterano e Supremo.',
      href: '/pacotes',
      icon: PackageOpen,
      status: 'ATIVO',
      accent: 'border-amber-400/40 border-b-amber-900 from-[#231a0c] to-[#110d07] text-amber-300',
    },
    {
      title: 'Loja Diária',
      description:
        'Ofertas rotativas a cada 12h com pacotes surpresa e cartas em destaque.',
      href: '/loja',
      icon: ShoppingBag,
      status: 'ATIVO',
      accent: 'border-sky-400/40 border-b-sky-900 from-[#0d1c33] to-[#08101c] text-sky-300',
    },
    {
      title: 'Mercado Global & Forja',
      description:
        'Venda cartas por Pontos de Melhoria ou XP e evolua atributos no laboratório.',
      href: '/mercado',
      icon: Store,
      status: 'ATIVO',
      accent: 'border-emerald-400/40 border-b-emerald-900 from-[#0b231d] to-[#071310] text-emerald-300',
    },
    {
      title: 'Central de Trocas',
      description:
        'Negocie cartas com segurança atômica diretamente com outros jogadores.',
      href: '/trocas',
      icon: ArrowLeftRight,
      status: 'ATIVO',
      accent: 'border-teal-400/40 border-b-teal-900 from-[#0b2124] to-[#071214] text-teal-300',
    },
    {
      title: 'Arena de Batalha',
      description:
        'Duele por turnos contra bots ou amigos usando Força, Velocidade e Defesa.',
      href: '/batalhas',
      icon: Swords,
      status: 'ATIVO',
      accent: 'border-rose-400/40 border-b-rose-900 from-[#260f17] to-[#12080c] text-rose-300',
    },
    {
      title: 'Top Global',
      description:
        'Veja os líderes em nível e coleção, visite perfis e desafie ou troque.',
      href: '/ranking',
      icon: Trophy,
      status: 'ATIVO',
      accent: 'border-amber-400/40 border-b-amber-900 from-[#1f190c] to-[#100d07] text-amber-300',
    },
    {
      title: 'Eventos & Limitadas',
      description:
        'Resgate cartas exclusivas de temporadas e edições limitadas.',
      href: '/eventos',
      icon: CalendarClock,
      status: 'ATIVO',
      accent: 'border-sky-400/40 border-b-sky-900 from-[#0e1a2e] to-[#080f1c] text-sky-300',
    },
    {
      title: 'Painel do Criador',
      description:
        'Gerencie cartas, jogadores, inventários, economia e probabilidades.',
      href: '/admin',
      icon: SlidersHorizontal,
      status: 'ADMIN',
      accent: 'border-slate-400/35 border-b-slate-900 from-[#161c2c] to-[#0b0e18] text-slate-200',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Clean Tactical Gamer Hero */}
      <section className="cv-panel relative overflow-hidden p-6 sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(34,211,238,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.12) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-6">
            <div className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-cyan-400/40 border-b-4 border-b-cyan-900 bg-cyan-950/60 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-200">
              <Gamepad2 className="h-4 w-4 text-cyan-300" />
              Season 01 • Arena Digital TCG
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white drop-shadow sm:text-5xl lg:text-6xl">
              Colecione, Evolua &amp;{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-amber-300 bg-clip-text text-transparent">
                Domine o Jogo!
              </span>
            </h1>

            <p className="max-w-xl text-base font-semibold leading-relaxed text-slate-300">
              Monte seu álbum com até 300 cartas holográficas, abra pacotes diários em busca de{' '}
              <span className="font-extrabold text-amber-300">Lendárias</span> e{' '}
              <span className="font-extrabold text-cyan-300">Míticas</span>,
              faça fusões Prestige e batalhe com seus amigos!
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
              <Link href="/loja" className="cv-btn-dark px-5 py-3.5 text-sm">
                <ShoppingBag className="h-4 w-4 text-cyan-300" />
                Loja Diária
              </Link>
            </div>

            {/* HUD Counters */}
            <div className="grid grid-cols-3 gap-3 pt-2 sm:max-w-lg">
              <div className="rounded-2xl border-2 border-white/10 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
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

              <div className="rounded-2xl border-2 border-white/10 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  Álbum
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-amber-300">
                  {completionPct}%
                </div>
              </div>

              <div className="rounded-2xl border-2 border-white/10 border-b-4 border-b-slate-950 bg-[#0b1022] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <Copy className="h-3.5 w-3.5 text-sky-400" />
                  Cópias
                </div>
                <div className="font-display mt-1 text-2xl font-bold text-sky-300">
                  {inventory.instances.length}
                </div>
              </div>
            </div>
          </div>

          {/* Floating Fanned TCG Deck Showcase */}
          <div className="relative flex min-h-[300px] items-center justify-center py-4">
            <div className="pointer-events-none absolute h-60 w-60 rounded-full bg-gradient-to-tr from-cyan-500/20 via-sky-500/15 to-amber-400/20 blur-3xl" />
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

      {/* Game Modes Grid */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">
            Modos &amp; Sistemas do Jogo
          </h2>
          <p className="text-sm font-semibold text-slate-400">
            Acesse qualquer módulo do Card Verse.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gameModes.map((mode) => {
            const Icon = mode.icon;
            return (
              <Link key={mode.title} href={mode.href}>
                <div
                  className={`group relative flex h-full flex-col justify-between rounded-2xl border-2 border-b-[6px] bg-gradient-to-b p-5 transition hover:-translate-y-1 hover:brightness-110 ${mode.accent}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-white/15 bg-black/45 shadow-inner">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display rounded-xl bg-emerald-400 px-3 py-1 text-xs font-bold tracking-wide text-slate-950">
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

                  <div className="font-display mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-white">
                    Acessar
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
