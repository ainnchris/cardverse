import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const MAX_DIRECT_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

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
    const contentType =
      typeof body.contentType === 'string' ? body.contentType : '';
    const size = Number(body.size ?? 0);

    const ext = MIME_TO_EXT[contentType];
    if (!ext) {
      return NextResponse.json(
        { error: 'Formato não suportado. Use PNG, JPG, WEBP ou SVG.' },
        { status: 400 }
      );
    }

    if (size > MAX_DIRECT_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'A imagem deve ter no máximo 10 MB.' },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    if (!admin || !isServiceRoleConfigured()) {
      return NextResponse.json({ mode: 'local' });
    }

    const storagePath = `cards/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await admin.storage
      .from('card-images')
      .createSignedUploadUrl(storagePath);

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Falha ao gerar URL de upload.' },
        { status: 400 }
      );
    }

    const { data: pub } = admin.storage
      .from('card-images')
      .getPublicUrl(storagePath);

    return NextResponse.json({
      mode: 'supabase',
      signedUrl: data.signedUrl,
      token: data.token,
      path: storagePath,
      publicUrl: pub.publicUrl,
    });
  } catch (err) {
    console.error('[POST /api/upload/signed-url]', err);
    return NextResponse.json(
      { error: 'Erro ao preparar upload.' },
      { status: 500 }
    );
  }
}
