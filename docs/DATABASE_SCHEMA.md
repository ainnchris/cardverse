# Cardverse — Estrutura de Dados e Migração para Supabase (Etapa 2)

Este documento descreve as entidades principais implementadas na **Etapa 1** (`src/types/card.ts` e `src/lib/server/db.ts`) e como elas serão mapeadas para tabelas PostgreSQL no **Supabase** na **Etapa 2**.

## 1. Catálogo de Cartas (`cards`)
Armazena a definição modular de até 300 cartas iniciais (extensível pelo painel administrativo).

- `id` (`uuid` / `text`, PK)
- `code` (`text`, único — ex: `#001`)
- `name` (`text`, 2–60 caracteres)
- `description` (`text`, 5–320 caracteres)
- `image_url` (`text` — URL no Supabase Storage ou `/uploads/cards/...`)
- `rarity` (`enum`: `common` | `rare` | `epic` | `legendary` | `mythic`)
- `edition` (`enum`: `standard` | `limited` | `event` | `special` | `commemorative`)
- `strength`, `speed`, `defense` (`integer`, 1–999)
- `availability` (`enum`: `active` | `inactive` | `archived`)
- `pack_eligible` (`boolean`)
- `created_at`, `updated_at` (`timestamptz`)

## 2. Instâncias / Cópias no Inventário (`card_instances`)
Cada cópia obtida por um jogador possui um registro individual com ID próprio, preservando duplicatas e permitindo trocas seguras.

- `instance_id` (`uuid`, PK)
- `card_id` (`uuid`, FK -> `cards.id`)
- `owner_id` (`uuid`, FK -> `profiles.id`)
- `obtained_at` (`timestamptz`)
- `source` (`enum`: `starter_pack` | `level_pack` | `event` | `trade` | `admin_grant`)
- `origin_label` (`text`)
- `locked_in_trade_id` (`uuid`, nullable — impede dupla negociação simultânea)

## 3. Procedência das Cartas (`card_provenance`)
Histórico imutável de criação e transferências de cada `instance_id`.

- `id` (`uuid`, PK)
- `instance_id` (`uuid`, FK -> `card_instances.instance_id`)
- `timestamp` (`timestamptz`)
- `action` (`enum`: `minted` | `transferred` | `granted`)
- `from_user_id` (`uuid`, nullable)
- `to_user_id` (`uuid`)
- `source` (`text`)
- `note` (`text`)

## 4. Segurança (RLS no Supabase — Etapa 2)
- Jogadores podem ler apenas suas próprias linhas privadas ou vitrines públicas autorizadas.
- Nenhuma tabela de inventário, XP ou catálogo aceita `INSERT`/`UPDATE`/`DELETE` direto do cliente; mutações críticas ocorrerão exclusivamente via **Server Actions / Route Handlers / RPCs transacionais** no backend.
