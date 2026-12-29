'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Gift,
  ImagePlus,
  Loader2,
  Plus,
  Power,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import {
  DEFAULT_RARITY_CONFIGS,
  EDITION_LABELS,
  MAX_CARDS_LIMIT,
  RARITY_THEMES,
} from '@/lib/rarity';
import type {
  CardAvailability,
  CardDefinition,
  CardEdition,
  CardRarity,
  RarityConfig,
} from '@/types/card';

interface CardFormState {
  id: string | null;
  name: string;
  description: string;
  imageUrl: string;
  rarity: CardRarity;
  edition: CardEdition;
  availability: CardAvailability;
  packEligible: boolean;
  strength: number;
  speed: number;
  defense: number;
}

const EMPTY_FORM: CardFormState = {
  id: null,
  name: '',
  description: '',
  imageUrl: '',
  rarity: 'common',
  edition: 'standard',
  availability: 'active',
  packEligible: true,
  strength: 50,
  speed: 50,
  defense: 50,
};

export default function AdminPage() {
  const [cards, setCards] = useState<CardDefinition[]>([]);
  const [rarityConfigs, setRarityConfigs] = useState<RarityConfig[]>(
    DEFAULT_RARITY_CONFIGS
  );
  const [maxCards, setMaxCards] = useState(MAX_CARDS_LIMIT);
  const [loading, setLoading] = useState(true);
  const [authBlocked, setAuthBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<CardFormState>(EMPTY_FORM);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.mode === 'supabase' && me.profile?.role !== 'admin') {
          setAuthBlocked(true);
          return;
        }
      }

      const res = await fetch('/api/cards?includeInactive=true', {
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok) {
        setCards(data.cards ?? []);
        setMaxCards(data.maxCards ?? MAX_CARDS_LIMIT);
        if (data.rarityConfigs) setRarityConfigs(data.rarityConfigs);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao enviar imagem.');
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      showFeedback('success', 'Imagem enviada com sucesso!');
    } catch {
      showFeedback('error', 'Falha de rede ao enviar imagem.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        imageUrl: form.imageUrl,
        rarity: form.rarity,
        edition: form.edition,
        availability: form.availability,
        packEligible: form.packEligible,
        stats: {
          strength: form.strength,
          speed: form.speed,
          defense: form.defense,
        },
      };

      const isEditing = Boolean(form.id);
      const res = await fetch(
        isEditing ? `/api/cards/${form.id}` : '/api/cards',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao salvar carta.');
        return;
      }

      showFeedback(
        'success',
        isEditing
          ? `Carta "${data.card.name}" atualizada!`
          : `Carta "${data.card.name}" (${data.card.code}) publicada no catálogo!`
      );
      setForm(EMPTY_FORM);
      await fetchCatalog();
    } catch {
      showFeedback('error', 'Erro de conexão ao salvar carta.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (card: CardDefinition) => {
    const nextStatus: CardAvailability =
      card.availability === 'active' ? 'inactive' : 'active';
    const res = await fetch(`/api/cards/${card.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availability: nextStatus }),
    });
    if (res.ok) {
      showFeedback(
        'success',
        `${card.name} agora está ${nextStatus === 'active' ? 'Ativa' : 'Inativa'}.`
      );
      await fetchCatalog();
    }
  };

  const handleDelete = async (card: CardDefinition) => {
    const res = await fetch(`/api/cards/${card.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      showFeedback(
        'success',
        data.archivedInstead
          ? `"${card.name}" possui cópias em inventários e foi arquivada com segurança.`
          : `"${card.name}" removida do catálogo.`
      );
      if (form.id === card.id) setForm(EMPTY_FORM);
      await fetchCatalog();
    } else {
      showFeedback('error', data.error ?? 'Erro ao remover carta.');
    }
  };

  const handleGrantCopy = async (card: CardDefinition) => {
    const res = await fetch('/api/inventory/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardId: card.id }),
    });
    const data = await res.json();
    if (res.ok) {
      showFeedback(
        'success',
        `1 cópia de "${card.name}" adicionada ao inventário local (ID: ${data.instance.instanceId.slice(0, 14)}...).`
      );
    } else {
      showFeedback('error', data.error ?? 'Erro ao conceder cópia.');
    }
  };

  const startEdit = (card: CardDefinition) => {
    setForm({
      id: card.id,
      name: card.name,
      description: card.description,
      imageUrl: card.imageUrl,
      rarity: card.rarity,
      edition: card.edition,
      availability: card.availability,
      packEligible: card.packEligible,
      strength: card.stats.strength,
      speed: card.stats.speed,
      defense: card.stats.defense,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewCard: CardDefinition = useMemo(
    () => ({
      id: form.id ?? 'preview',
      code: form.id
        ? cards.find((c) => c.id === form.id)?.code ?? '#NEW'
        : `#${String(cards.length + 1).padStart(3, '0')}`,
      name: form.name.trim() || 'Nome da Carta',
      description:
        form.description.trim() ||
        'Pré-visualização em tempo real do acabamento holográfico e atributos.',
      imageUrl:
        form.imageUrl.trim() ||
        'data:image/svg+xml;utf8,' +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><rect width="400" height="320" fill="#0f172a"/><text x="200" y="165" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="16">Envie uma imagem</text></svg>`
          ),
      rarity: form.rarity,
      edition: form.edition,
      stats: {
        strength: form.strength,
        speed: form.speed,
        defense: form.defense,
      },
      availability: form.availability,
      packEligible: form.packEligible,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }),
    [form, cards]
  );

  const rarityCounts = useMemo(() => {
    const counts: Record<CardRarity, number> = {
      common: 0,
      rare: 0,
      epic: 0,
      legendary: 0,
      mythic: 0,
    };
    for (const c of cards) {
      counts[c.rarity] += 1;
    }
    return counts;
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        RARITY_THEMES[c.rarity].label.toLowerCase().includes(q)
    );
  }, [cards, search]);

  const handleSeedStarter = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/seed-starter', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showFeedback(
          'success',
          `${data.createdCount} cartas iniciais importadas para o catálogo!`
        );
        await fetchCatalog();
      } else {
        showFeedback('error', data.error ?? 'Erro ao importar cartas iniciais.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (authBlocked) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4">
        <div className="w-full rounded-3xl border border-rose-500/30 bg-[#090d18] p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 text-xl font-bold text-white">
            Acesso Restrito a Administradores
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Sua conta não possui permissão administrativa no servidor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header + Stage 1 Notice */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Painel Administrativo Modular
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Crie, edite, faça upload de artes e publique cartas diretamente no catálogo do jogo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {cards.length === 0 && !loading && (
            <button
              type="button"
              onClick={handleSeedStarter}
              disabled={saving}
              className="cv-btn-primary px-4 py-2.5 text-xs"
            >
              <Gift className="h-4 w-4" />
              Importar 15 Cartas Iniciais
            </button>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Painel protegido no backend por role Admin.
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Capacity & Rarity Distribution */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="text-xs font-medium text-slate-400">Capacidade Total</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {cards.length}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {maxCards}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500"
              style={{ width: `${Math.min(100, (cards.length / maxCards) * 100)}%` }}
            />
          </div>
        </div>

        {rarityConfigs.map((cfg) => {
          const theme = RARITY_THEMES[cfg.id];
          const count = rarityCounts[cfg.id];
          return (
            <div
              key={cfg.id}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold uppercase ${theme.textClass}`}>
                  {cfg.label}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {cfg.dropChance}%
                </span>
              </div>
              <div className="mt-1 text-xl font-bold text-white">
                {count}{' '}
                <span className="text-xs font-normal text-slate-500">
                  / {cfg.targetCount}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Form + Live Preview */}
      <section className="cv-panel grid gap-8 p-5 sm:p-7 lg:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              {form.id ? (
                <>
                  <Edit3 className="h-5 w-5 text-cyan-400" />
                  Editar Carta
                </>
              ) : (
                <>
                  <Plus className="h-5 w-5 text-cyan-400" />
                  Nova Carta
                </>
              )}
            </h2>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(EMPTY_FORM)}
                className="text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancelar edição
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Nome da Carta
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Dragão Prismático"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Raridade
              </label>
              <select
                value={form.rarity}
                onChange={(e) =>
                  setForm({ ...form, rarity: e.target.value as CardRarity })
                }
                className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                {rarityConfigs.map((cfg) => (
                  <option key={cfg.id} value={cfg.id}>
                    {cfg.label} ({cfg.dropChance}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Descrição / Lore
            </label>
            <textarea
              required
              rows={2}
              minLength={5}
              maxLength={320}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Descreva a história ou habilidade da carta..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {/* Image Upload + URL */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Imagem da Carta (Upload local ou URL)
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-950/35 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-900/45">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploading ? 'Enviando...' : 'Enviar Imagem'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageUpload(file);
                  }}
                />
              </label>

              <div className="relative flex-1">
                <ImagePlus className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="/uploads/cards/... ou https://..."
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-9 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                { key: 'strength', label: 'Força' },
                { key: 'speed', label: 'Velocidade' },
                { key: 'defense', label: 'Defesa' },
              ] as const
            ).map(({ key, label }) => (
              <div
                key={key}
                className="rounded-xl border border-white/10 bg-black/35 p-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">{label}</span>
                  <span className="font-mono font-bold text-white">
                    {form[key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={form[key]}
                  onChange={(e) =>
                    setForm({ ...form, [key]: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-cyan-400"
                />
              </div>
            ))}
          </div>

          {/* Edition & Availability */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Edição
              </label>
              <select
                value={form.edition}
                onChange={(e) => {
                  const edition = e.target.value as CardEdition;
                  setForm({
                    ...form,
                    edition,
                    packEligible: edition === 'standard',
                  });
                }}
                className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                {(Object.keys(EDITION_LABELS) as CardEdition[]).map((ed) => (
                  <option key={ed} value={ed}>
                    {EDITION_LABELS[ed]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Disponibilidade
              </label>
              <select
                value={form.availability}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availability: e.target.value as CardAvailability,
                  })
                }
                className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="active">Ativa (Publicado)</option>
                <option value="inactive">Inativa (Oculta)</option>
                <option value="archived">Arquivada</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={form.packEligible}
                onChange={(e) =>
                  setForm({ ...form, packEligible: e.target.checked })
                }
                className="h-4 w-4 accent-cyan-400"
              />
              Elegível para pacotes padrão
            </label>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving}
              className="cv-btn-primary px-6 py-3 text-sm disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {form.id ? 'Salvar Alterações' : 'Publicar Carta no Catálogo'}
            </button>
          </div>
        </form>

        {/* Live Holographic Preview */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/40 p-5">
          <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Eye className="h-4 w-4 text-cyan-400" />
            Pré-visualização ao vivo
          </div>
          <HoloCard card={previewCard} owned size="md" />
        </div>
      </section>

      {/* Registered Cards List */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-white">
            Cartas Cadastradas ({filteredCards.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, código ou raridade..."
              className="w-full rounded-xl border border-white/15 bg-black/50 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Carregando catálogo...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-black/40 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Carta</th>
                  <th className="px-4 py-3">Raridade</th>
                  <th className="px-4 py-3">Atributos</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredCards.map((card) => {
                  const theme = RARITY_THEMES[card.rarity];
                  return (
                    <tr key={card.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={card.imageUrl}
                            alt={card.name}
                            className="h-11 w-9 rounded-lg border border-white/10 object-cover"
                          />
                          <div>
                            <div className="font-semibold text-white">
                              <span className="mr-1.5 font-mono text-xs text-slate-400">
                                {card.code}
                              </span>
                              {card.name}
                            </div>
                            <div className="text-xs text-slate-400">
                              {EDITION_LABELS[card.edition]}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${theme.badgeClass}`}
                        >
                          {theme.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-300">
                        F {card.stats.strength} • V {card.stats.speed} • D{' '}
                        {card.stats.defense}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            card.availability === 'active'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : card.availability === 'inactive'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-slate-700/40 text-slate-400'
                          }`}
                        >
                          {card.availability === 'active'
                            ? 'Ativa'
                            : card.availability === 'inactive'
                            ? 'Inativa'
                            : 'Arquivada'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleGrantCopy(card)}
                            title="Conceder 1 cópia ao inventário (Teste de Duplicata)"
                            className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 p-2 text-cyan-300 hover:bg-cyan-900/45"
                          >
                            <Gift className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(card)}
                            title="Ativar / Desativar"
                            className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/10"
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(card)}
                            title="Editar carta"
                            className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/10"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(card)}
                            title="Excluir ou Arquivar"
                            className="rounded-lg border border-rose-500/25 bg-rose-950/30 p-2 text-rose-300 hover:bg-rose-900/45"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
