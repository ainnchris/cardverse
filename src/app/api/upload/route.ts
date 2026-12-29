import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/server/auth';
import { isServiceRoleConfigured } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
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

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Nenhum arquivo de imagem enviado.' },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: 'Formato não suportado. Use PNG, JPG, WEBP ou SVG.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'A imagem deve ter no máximo 5 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = `${crypto.randomUUID()}.${ext}`;

    // Use Supabase Storage when configured
    const admin = createSupabaseAdminClient();
    if (admin && isServiceRoleConfigured()) {
      const storagePath = `cards/${filename}`;
      const { error: uploadErr } = await admin.storage
        .from('card-images')
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Erro no Supabase Storage: ${uploadErr.message}` },
          { status: 400 }
        );
      }

      const { data: pub } = admin.storage
        .from('card-images')
        .getPublicUrl(storagePath);

      return NextResponse.json({ url: pub.publicUrl });
    }

    // Local Stage 1 fallback
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'cards');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      url: `/uploads/cards/${filename}`,
    });
  } catch (err) {
    console.error('[POST /api/upload]', err);
    return NextResponse.json(
      { error: 'Falha ao salvar a imagem.' },
      { status: 500 }
    );
  }
}
