import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export interface PlayerProfile {
  id: string;
  discordId: string | null;
  username: string;
  avatarUrl: string | null;
  role: 'player' | 'admin';
  level: number;
  xp: number;
  isSuspended: boolean;
  createdAt: string;
}

export interface AuthContext {
  configured: boolean;
  mode: 'supabase' | 'local';
  profile: PlayerProfile | null;
}

function getAdminDiscordIds(): Set<string> {
  const raw = process.env.ADMIN_DISCORD_IDS ?? '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export async function getCurrentAuthContext(): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      mode: 'local',
      profile: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, mode: 'local', profile: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      configured: true,
      mode: 'supabase',
      profile: null,
    };
  }

  let { data: row, error: profileErr } = await supabase
    .from('profiles')
    .select(
      'id, discord_id, username, avatar_url, role, level, xp, is_suspended, created_at'
    )
    .eq('id', user.id)
    .single();

  // Auto-heal: if user is authenticated in Supabase Auth but profile row is missing, create it via admin client
  if (!row) {
    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      const meta = user.user_metadata ?? {};
      const username =
        meta.full_name ||
        meta.name ||
        meta.user_name ||
        user.email?.split('@')[0] ||
        'Jogador';
      const discordId = meta.provider_id || meta.sub || null;
      const avatarUrl = meta.avatar_url || null;

      const { data: inserted, error: insertErr } = await adminClient
        .from('profiles')
        .upsert(
          {
            id: user.id,
            discord_id: discordId,
            username,
            avatar_url: avatarUrl,
          },
          { onConflict: 'id' }
        )
        .select(
          'id, discord_id, username, avatar_url, role, level, xp, is_suspended, created_at'
        )
        .single();

      if (inserted) {
        row = inserted;
        profileErr = null;
      } else if (insertErr) {
        console.error('[auth] Failed to auto-create profile:', insertErr.message);
      }
    }
  }

  if (!row) {
    if (profileErr) {
      console.error('[auth] Profile lookup error:', profileErr.message);
    }
    return {
      configured: true,
      mode: 'supabase',
      profile: null,
    };
  }

  let effectiveRole = row.role as 'player' | 'admin';
  const adminDiscordIds = getAdminDiscordIds();

  // Promote configured admin Discord IDs automatically on backend
  if (
    row.discord_id &&
    adminDiscordIds.has(row.discord_id) &&
    effectiveRole !== 'admin'
  ) {
    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      await adminClient
        .from('profiles')
        .update({ role: 'admin', updated_at: new Date().toISOString() })
        .eq('id', row.id);
      effectiveRole = 'admin';
    }
  }

  return {
    configured: true,
    mode: 'supabase',
    profile: {
      id: row.id,
      discordId: row.discord_id,
      username: row.username,
      avatarUrl: row.avatar_url,
      role: effectiveRole,
      level: row.level,
      xp: Number(row.xp),
      isSuspended: Boolean(row.is_suspended),
      createdAt: row.created_at,
    },
  };
}

export async function requireAdminAccess(): Promise<
  { ok: true; mode: 'supabase' | 'local' } | { ok: false; status: number; error: string }
> {
  const ctx = await getCurrentAuthContext();
  if (ctx.mode === 'local') {
    return { ok: true, mode: 'local' };
  }

  if (!ctx.profile) {
    return {
      ok: false,
      status: 401,
      error: 'Autenticação necessária para acessar o painel administrativo.',
    };
  }

  if (ctx.profile.role !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Acesso negado. Apenas administradores autorizados podem realizar esta ação.',
    };
  }

  return { ok: true, mode: 'supabase' };
}
