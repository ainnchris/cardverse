import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { repoDeleteCard, repoUpdateCard } from '@/lib/server/repository';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const updated = await repoUpdateCard(id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      description:
        typeof body.description === 'string' ? body.description : undefined,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
      rarity: body.rarity,
      edition: body.edition,
      availability: body.availability,
      packEligible:
        typeof body.packEligible === 'boolean' ? body.packEligible : undefined,
      stats: body.stats
        ? {
            strength: Number(body.stats.strength),
            speed: Number(body.stats.speed),
            defense: Number(body.stats.defense),
          }
        : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: 'Carta não encontrada.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ card: updated });
  } catch (err) {
    console.error('[PATCH /api/cards/[id]]', err);
    return NextResponse.json(
      { error: 'Falha ao atualizar a carta.' },
      { status: 400 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const { id } = await context.params;
    const result = await repoDeleteCard(id);

    if (!result.deleted && !result.archivedInstead) {
      return NextResponse.json(
        { error: 'Carta não encontrada.' },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('[DELETE /api/cards/[id]]', err);
    return NextResponse.json(
      { error: 'Falha ao remover a carta.' },
      { status: 500 }
    );
  }
}
