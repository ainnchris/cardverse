-- ============================================================================
-- CARDVERSE — ETAPA 7: TÍTULOS DE PERFIL E RANKING GLOBAL
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

alter table public.profiles
  add column if not exists active_title text not null default 'Novato do Cardverse';
