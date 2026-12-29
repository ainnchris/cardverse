import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { repoCreateCard, repoListCards } from '@/lib/server/repository';
import { buildStarterCardArt } from '@/lib/server/seed-art';
import type { CardEdition, CardRarity } from '@/types/card';

const STARTER_SEED: Array<{
  name: string;
  description: string;
  rarity: CardRarity;
  edition?: CardEdition;
  strength: number;
  speed: number;
  defense: number;
  motif: 'blade' | 'core' | 'wings' | 'eye' | 'crown' | 'pulse' | 'shield' | 'orbit';
}> = [
  { name: 'Sentinela de Néon', description: 'Unidade patrulheira das fronteiras digitais. Equilíbrio confiável para qualquer formação inicial.', rarity: 'common', strength: 42, speed: 48, defense: 46, motif: 'shield' },
  { name: 'Lâmina de Pulso', description: 'Batedor ágil equipado com lâminas de frequência curta que cortam escudos básicos.', rarity: 'common', strength: 54, speed: 58, defense: 32, motif: 'blade' },
  { name: 'Núcleo Estático', description: 'Módulo de contenção energética usado para estabilizar arenas de duelo.', rarity: 'common', strength: 35, speed: 38, defense: 62, motif: 'core' },
  { name: 'Vigia Espectral', description: 'Drone óptico de reconhecimento capaz de mapear padrões de ataque inimigos.', rarity: 'common', strength: 44, speed: 55, defense: 40, motif: 'eye' },
  { name: 'Asa de Titânio', description: 'Interceptador leve projetado para manobras rápidas em baixa altitude.', rarity: 'common', strength: 48, speed: 61, defense: 36, motif: 'wings' },
  { name: 'Ciber-Falcão Azur', description: 'Predador aéreo de alta velocidade que domina os céus sintéticos com precisão cirúrgica.', rarity: 'rare', strength: 62, speed: 78, defense: 50, motif: 'wings' },
  { name: 'Égide Cobalto', description: 'Barreira reativa de liga cobalto capaz de absorver impactos de alta energia.', rarity: 'rare', strength: 52, speed: 49, defense: 82, motif: 'shield' },
  { name: 'Sinalizador Quântico', description: 'Emite pulsos sincronizados que aceleram aliados e desorientam sensores.', rarity: 'rare', strength: 65, speed: 74, defense: 54, motif: 'pulse' },
  { name: 'Órbita Criogênica', description: 'Satélite defensivo que envolve o campo em um campo gravitacional congelante.', rarity: 'rare', strength: 58, speed: 64, defense: 72, motif: 'orbit' },
  { name: 'Valquíria Prisma', description: 'Guerreira refratada em cristal fotônico. Seus golpes dividem a luz em múltiplas trajetórias.', rarity: 'epic', strength: 82, speed: 86, defense: 66, motif: 'blade' },
  { name: 'Oráculo do Vazio', description: 'Entidade analítica que prevê o próximo movimento antes mesmo do comando ser enviado.', rarity: 'epic', strength: 72, speed: 84, defense: 79, motif: 'eye' },
  { name: 'Reator Carmesim', description: 'Coração instável de energia pura. Libera rajadas devastadoras em momentos críticos.', rarity: 'epic', strength: 91, speed: 68, defense: 74, motif: 'core' },
  { name: 'Soberano Solar', description: 'Guardião dourado da primeira era do Cardverse. Sua presença eleva o brilho de toda a coleção.', rarity: 'legendary', strength: 94, speed: 88, defense: 90, motif: 'crown' },
  { name: 'Serafim Aurora', description: 'Asas solares tecidas em plasma estelar. Atravessa defesas lendárias em frações de segundo.', rarity: 'legendary', strength: 89, speed: 97, defense: 82, motif: 'wings' },
  { name: 'Aethelgard, Singularidade', description: 'Anomalia cósmica primordial. Dizem que todas as cartas do universo nasceram de seu núcleo prismático.', rarity: 'mythic', edition: 'special', strength: 98, speed: 96, defense: 95, motif: 'orbit' },
];

export async function POST() {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const existing = await repoListCards(true);
    const existingNames = new Set(existing.cards.map((c) => c.name.toLowerCase()));

    let createdCount = 0;
    for (let i = 0; i < STARTER_SEED.length; i += 1) {
      const spec = STARTER_SEED[i];
      if (existingNames.has(spec.name.toLowerCase())) continue;

      const code = `#${String(existing.cards.length + createdCount + 1).padStart(3, '0')}`;
      await repoCreateCard({
        name: spec.name,
        description: spec.description,
        imageUrl: buildStarterCardArt(code, spec.name, spec.rarity, spec.motif),
        rarity: spec.rarity,
        edition: spec.edition ?? 'standard',
        availability: 'active',
        packEligible: true,
        stats: {
          strength: spec.strength,
          speed: spec.speed,
          defense: spec.defense,
        },
      });
      createdCount += 1;
    }

    return NextResponse.json({ createdCount });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao importar cartas iniciais.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
