import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { repoCreateCard, repoListCards } from '@/lib/server/repository';
import type { CardAvailability, CardEdition, CardRarity } from '@/types/card';

const VALID_RARITIES: CardRarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
const VALID_EDITIONS: CardEdition[] = ['standard', 'limited', 'event', 'special', 'commemorative'];
const VALID_AVAILABILITY: CardAvailability[] = ['active', 'inactive', 'archived'];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === 'true';

    if (includeInactive) {
      const adminCheck = await requireAdminAccess();
      if (!adminCheck.ok) {
        // Non-admins only receive active cards
        const result = await repoListCards(false);
        return NextResponse.json({
          cards: result.cards,
          maxCards: result.maxCards,
          totalRegistered: result.cards.length,
          rarityConfigs: result.rarityConfigs,
        });
      }
    }

    const result = await repoListCards(includeInactive);
    return NextResponse.json({
      cards: result.cards,
      maxCards: result.maxCards,
      totalRegistered: result.cards.length,
      rarityConfigs: result.rarityConfigs,
    });
  } catch (err) {
    console.error('[GET /api/cards]', err);
    return NextResponse.json(
      { error: 'Falha ao carregar o catálogo de cartas.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const body = await request.json();

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const rarity = body.rarity as CardRarity;
    const edition = (body.edition ?? 'standard') as CardEdition;
    const availability = (body.availability ?? 'active') as CardAvailability;

    if (!name || name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { error: 'O nome da carta deve ter entre 2 e 60 caracteres.' },
        { status: 400 }
      );
    }
    if (!description || description.length < 5 || description.length > 320) {
      return NextResponse.json(
        { error: 'A descrição deve ter entre 5 e 320 caracteres.' },
        { status: 400 }
      );
    }
    if (!imageUrl) {
      return NextResponse.json(
        { error: 'A carta precisa de uma imagem (upload ou URL).' },
        { status: 400 }
      );
    }
    if (!VALID_RARITIES.includes(rarity)) {
      return NextResponse.json({ error: 'Raridade inválida.' }, { status: 400 });
    }
    if (!VALID_EDITIONS.includes(edition)) {
      return NextResponse.json({ error: 'Edição inválida.' }, { status: 400 });
    }
    if (!VALID_AVAILABILITY.includes(availability)) {
      return NextResponse.json(
        { error: 'Status de disponibilidade inválido.' },
        { status: 400 }
      );
    }

    const stats = body.stats ?? {};
    const card = await repoCreateCard({
      name,
      description,
      imageUrl,
      rarity,
      edition,
      availability,
      packEligible:
        typeof body.packEligible === 'boolean'
          ? body.packEligible
          : edition === 'standard',
      stats: {
        strength: Number(stats.strength ?? 50),
        speed: Number(stats.speed ?? 50),
        defense: Number(stats.defense ?? 50),
      },
    });

    return NextResponse.json({ card }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao criar a carta.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
