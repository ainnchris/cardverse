'use client';

import { balanceStats, baseStat, BUDGET, CAP, MAX_LEVEL, STEP } from '@/lib/balance';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  Dices,
  Edit3,
  Eye,
  Gift,
  ImagePlus,
  Loader2,
  Plus,
  Power,
  Save,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { HoloCard } from '@/components/cards/HoloCard';
import { ImageCropModal } from '@/components/admin/ImageCropModal';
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

function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

type AdminTab = 'catalog' | 'players' | 'economy' | 'rates';

interface AdminPlayer {
  id: string;
  username: string;
  avatar_url: string | null;
  role: string;
  level: number;
  xp: number;
  crystals: number;
  daily_spins: number;
  upgrade_points: number;
  is_suspended: boolean;
  active_title: string;
}

interface AdminInventoryItem {
  instance_id: string;
  card_id: string;
  obtained_at: string;
  origin_label: string;
  is_prestige: boolean;
  upgrade_level: number;
  cards: {
    id: string;
    name: string;
    image_url: string;
    rarity: CardRarity;
  } | null;
}

/** Divide o orçamento da raridade em três atributos diferentes. */
function rollStats(rarity: CardRarity) {
  const total = randomInRange(Math.round(BUDGET[rarity] * 0.9), BUDGET[rarity]);
  const w = [0, 1, 2].map(() => 0.6 + Math.random() * 0.8);
  const sum = w[0] + w[1] + w[2];
  const [strength, speed, defense] = w.map((n) => baseStat(Math.floor((total * n) / sum), rarity));
  return { strength, speed, defense };
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('catalog');
  const [cards, setCards] = useState<CardDefinition[]>([]);
  const [rarityConfigs, setRarityConfigs] = useState<RarityConfig[]>(
    DEFAULT_RARITY_CONFIGS
  );
  const [maxCards, setMaxCards] = useState(MAX_CARDS_LIMIT);
  const [loading, setLoading] = useState(true);
  const [authBlocked, setAuthBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [form, setForm] = useState<CardFormState>(EMPTY_FORM);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Players & Inventories state
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<AdminPlayer | null>(null);
  const [playerInventory, setPlayerInventory] = useState<AdminInventoryItem[]>([]);
  const [grantCardId, setGrantCardId] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [wipeId, setWipeId] = useState('');
  const [editResources, setEditResources] = useState({
    xp: 0,
    crystals: 0,
    dailySpins: 0,
    upgradePoints: 0,
  });

  // Economy & Rates state
  const [economyData, setEconomyData] = useState<{
    totalPlayers: number;
    totalCrystals: number;
    totalUpgradePoints: number;
    totalXp: number;
    totalInstances: number;
    rarityCirculation: Record<string, number>;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; type: string; summary: string; timestamp: string }>
  >([]);
  const [editableRates, setEditableRates] = useState<
    Array<{ id: string; label: string; drop_chance: number }>
  >([]);
  const [economyValues, setEconomyValues] = useState<{
    systemSell: Record<CardRarity, { upgrade_points: number; xp: number }>;
    marketListing: Record<CardRarity, { upgrade_points: number; xp: number }>;
  } | null>(null);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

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

  const fetchPlayers = useCallback(async (q = '') => {
    const res = await fetch(
      `/api/admin/players?q=${encodeURIComponent(q)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      setPlayers(data.players ?? []);
    }
  }, []);

  const fetchPlayerInventory = useCallback(async (playerId: string) => {
    setPicked([]);
    const res = await fetch(`/api/admin/players?playerId=${playerId}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      setPlayerInventory(data.inventory ?? []);
    }
  }, []);

  const fetchEconomy = useCallback(async () => {
    const res = await fetch('/api/admin/economy', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setEconomyData(data.economy ?? null);
      setAuditLogs(data.logs ?? []);
      setEditableRates(data.rarityConfigs ?? []);
      if (data.economyValues) setEconomyValues(data.economyValues);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (activeTab === 'players') {
        const res = await fetch(
          `/api/admin/players?q=${encodeURIComponent(playerSearch)}`,
          { cache: 'no-store' }
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          setPlayers(data.players ?? []);
        }
      }
      if (activeTab === 'economy' || activeTab === 'rates') {
        const res = await fetch('/api/admin/economy', { cache: 'no-store' });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setEconomyData(data.economy ?? null);
          setAuditLogs(data.logs ?? []);
          setEditableRates(data.rarityConfigs ?? []);
          if (data.economyValues) setEconomyValues(data.economyValues);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeTab, playerSearch]);

  const handleRandomizeStats = () => setForm((prev) => ({ ...prev, ...rollStats(prev.rarity) }));

  // carta nova: sorteia sozinho ao abrir o formulário, trocar a raridade ou a imagem
  useEffect(() => {
    if (!form.id) setForm((prev) => ({ ...prev, ...rollStats(prev.rarity) }));
  }, [form.id, form.rarity, form.imageUrl]);

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      // 1. Request signed direct upload URL (bypasses Vercel's 4.5 MB limit, allows up to 10 MB)
      const signRes = await fetch('/api/upload/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        showFeedback('error', signData.error ?? 'Erro ao preparar upload.');
        return;
      }

      if (signData.mode === 'supabase' && signData.signedUrl) {
        const putRes = await fetch(signData.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          showFeedback('error', 'Falha ao enviar imagem para o Storage.');
          return;
        }
        setForm((prev) => ({ ...prev, imageUrl: signData.publicUrl }));
        showFeedback('success', 'Imagem enviada com sucesso!');
        return;
      }

      // 2. Local fallback via /api/upload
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
          : `Carta "${data.card.name}" publicada no catálogo!`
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
          ? `"${card.name}" possui cópias em inventários e foi arquivada.`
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
    if (res.ok) {
      showFeedback('success', `1 cópia de "${card.name}" concedida!`);
    }
  };

  const handleSelectAdminPlayer = (p: AdminPlayer) => {
    setSelectedPlayer(p);
    setEditResources({
      xp: p.xp,
      crystals: p.crystals,
      dailySpins: p.daily_spins,
      upgradePoints: p.upgrade_points,
    });
    void fetchPlayerInventory(p.id);
  };

  const handleAdminGrantToPlayer = async () => {
    if (!selectedPlayer || !grantCardId) return;
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'grant_card',
        playerId: selectedPlayer.id,
        cardId: grantCardId,
      }),
    });
    if (res.ok) {
      showFeedback('success', `Carta concedida para ${selectedPlayer.username}!`);
      await fetchPlayerInventory(selectedPlayer.id);
    }
  };

  const bulkRemove = async (body: object, question: string) => {
    if (!window.confirm(question)) return;
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    window.alert(res.ok ? `${data.removed} cópia(s) removida(s).` : data.error);
    setPicked([]);
    if (selectedPlayer) void fetchPlayerInventory(selectedPlayer.id);
  };

  const handleAdminRemoveInstance = async (instanceId: string) => {
    if (!selectedPlayer) return;
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remove_instance', instanceId }),
    });
    if (res.ok) {
      showFeedback('success', 'Cópia removida do inventário.');
      await fetchPlayerInventory(selectedPlayer.id);
    }
  };

  const handleSavePlayerResources = async () => {
    if (!selectedPlayer) return;
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_player',
        playerId: selectedPlayer.id,
        ...editResources,
      }),
    });
    if (res.ok) {
      showFeedback('success', `Dados de ${selectedPlayer.username} atualizados!`);
      await fetchPlayers(playerSearch);
    }
  };

  const handleToggleSuspend = async (p: AdminPlayer) => {
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_player',
        playerId: p.id,
        isSuspended: !p.is_suspended,
      }),
    });
    if (res.ok) {
      showFeedback(
        'success',
        `${p.username} ${!p.is_suspended ? 'suspenso' : 'reativado'}.`
      );
      await fetchPlayers(playerSearch);
    }
  };

  const handleSaveRatesAndEconomy = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/economy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rarityConfigs: editableRates,
          economyValues,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showFeedback('error', data.error ?? 'Erro ao salvar probabilidades.');
        return;
      }
      showFeedback('success', 'Probabilidades e valores salvos ao vivo!');
      await fetchCatalog();
      await fetchEconomy();
    } finally {
      setSaving(false);
    }
  };

  const previewCard: CardDefinition = useMemo(
    () => ({
      id: form.id ?? 'preview',
      code: '',
      name: form.name.trim() || 'Nome da Carta',
      description:
        form.description.trim() ||
        'Pré-visualização em tempo real do acabamento holográfico.',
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
    [form]
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        RARITY_THEMES[c.rarity].label.toLowerCase().includes(q)
    );
  }, [cards, search]);

  if (authBlocked) {
    return (
      <div style={{ '--c': '#a78bfa' } as React.CSSProperties} className="cv-page cv-admin mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4">
        <div className="cv-hero  w-full p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="font-display mt-3 text-xl font-bold text-white">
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Painel Administrativo Avançado
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-400">
            Gerencie cartas, inventários dos jogadores, economia e probabilidades ao vivo.
          </p>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'catalog', label: 'Catálogo & Criador', icon: Plus },
            { id: 'players', label: 'Jogadores & Inventários', icon: Users },
            { id: 'economy', label: 'Economia & Auditoria', icon: Activity },
            {
              id: 'rates',
              label: 'Probabilidades & Preços',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`font-display flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-bold transition ${
              activeTab === id
                ? 'border-cyan-400 bg-cyan-500/20 text-white'
                : 'border-white/10 bg-black/40 text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-sm font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: CATALOG & CREATOR */}
      {activeTab === 'catalog' && (
        <div className="space-y-8">
          <section className="cv-panel grid gap-8 p-5 sm:p-7 lg:grid-cols-[1fr_320px]">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
                  {form.id ? (
                    <>
                      <Edit3 className="h-5 w-5 text-cyan-400" />
                      Editar Carta
                    </>
                  ) : (
                    <>
                      <Plus className="h-5 w-5 text-cyan-400" />
                      Nova Carta ({cards.length}/{maxCards})
                    </>
                  )}
                </h2>
                {form.id && (
                  <button
                    type="button"
                    onClick={() => setForm(EMPTY_FORM)}
                    className="text-xs font-bold text-slate-400 hover:text-white"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
                    Nome da Carta
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Cavaleiro Sombrio"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
                    Raridade
                  </label>
                  <select
                    value={form.rarity}
                    onChange={(e) =>
                      setForm({ ...form, rarity: e.target.value as CardRarity })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3.5 py-2.5 text-sm text-white"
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
                <label className="mb-1.5 block text-xs font-bold text-slate-300">
                  Descrição / Lore
                </label>
                <textarea
                  required
                  rows={2}
                  minLength={5}
                  maxLength={320}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Descreva a história ou habilidade da carta..."
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-300">
                    Imagem da Carta
                  </label>
                  <span className="font-mono text-[11px] font-semibold text-cyan-300">
                    Tamanho máximo: 10 MB • PNG, JPG, WEBP ou SVG
                  </span>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-950/35 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/45">
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploading ? 'Enviando...' : 'Enviar / Cortar Imagem'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (file.type === 'image/svg+xml') {
                          void handleImageUpload(file);
                        } else {
                          setPendingCropFile(file);
                        }
                      }}
                    />
                  </label>

                  <div className="relative flex-1">
                    <ImagePlus className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={form.imageUrl}
                      onChange={(e) =>
                        setForm({ ...form, imageUrl: e.target.value })
                      }
                      placeholder="URL da imagem..."
                      className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-9 pr-3.5 text-sm text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Stats + Randomizer Button */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">(máx. {CAP[form.rarity] - MAX_LEVEL * STEP} por atributo)</span>
                  <button
                    type="button"
                    onClick={handleRandomizeStats}
                    className="cv-btn-dark px-3 py-1.5 text-xs text-cyan-300"
                  >
                    <Dices className="h-4 w-4" />
                    Gerar Atributos Aleatórios
                  </button>
                </div>

                <p className="mb-2 rounded-lg bg-black/40 px-3 py-2 text-xs text-slate-300">
                  Orçamento da raridade: <b className="text-white">{form.strength + form.speed + form.defense} de {BUDGET[form.rarity]}</b>. No jogo ficará:
                  <b className="text-cyan-300"> {Object.values(balanceStats(form, form.rarity)).join(' / ')}</b> (Força / Velocidade / Defesa)
                </p>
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
                        <span className="font-bold text-slate-300">{label}</span>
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
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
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
                    className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3 py-2.5 text-sm text-white"
                  >
                    {(Object.keys(EDITION_LABELS) as CardEdition[]).map((ed) => (
                      <option key={ed} value={ed}>
                        {EDITION_LABELS[ed]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">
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
                    className="w-full rounded-xl border border-white/15 bg-[#090d18] px-3 py-2.5 text-sm text-white"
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

              <button
                type="submit"
                disabled={saving}
                className="cv-btn-primary px-6 py-3 text-sm disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {form.id ? 'Salvar Alterações' : 'Publicar Carta no Catálogo'}
              </button>
            </form>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/40 p-5">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Eye className="h-4 w-4 text-cyan-400" />
                Pré-visualização ao vivo
              </div>
              <HoloCard card={previewCard} owned size="md" />
            </div>
          </section>

          {/* Cards Table */}
          <section className="cv-panel space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Cartas Cadastradas ({filteredCards.length})
              </h2>
              <select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)} className="rounded-xl border border-white/15 bg-[#090d18] px-3 py-2 text-sm text-white">
                <option value="">Todas as raridades</option>
                {[['common', 'Comum'], ['rare', 'Rara'], ['epic', 'Épica'], ['legendary', 'Lendária'], ['mythic', 'Mítica']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar carta..."
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-2 pl-9 pr-3 text-sm text-white"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8 text-slate-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Carregando...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5">Carta</th>
                      <th className="px-3 py-2.5">Raridade</th>
                      <th className="px-3 py-2.5">Atributos</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredCards.filter((c) => !rarityFilter || c.rarity === rarityFilter).map((card) => {
                      const theme = RARITY_THEMES[card.rarity];
                      return (
                        <tr key={card.id} className="hover:bg-white/[0.03]">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={card.imageUrl}
                                alt={card.name}
                                className="h-10 w-8 rounded object-cover"
                              />
                              <div>
                                <div className="font-bold text-white">
                                  {card.name}
                                </div>
                                <div className="text-xs text-slate-400">
                                  {EDITION_LABELS[card.edition]}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${theme.badgeClass}`}
                            >
                              {theme.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-300">
                            F {card.stats.strength} • V {card.stats.speed} • D{' '}
                            {card.stats.defense}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            {card.availability}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleGrantCopy(card)}
                                title="Conceder 1 cópia para mim"
                                className="rounded-lg border border-cyan-500/30 bg-cyan-950/30 p-2 text-cyan-300"
                              >
                                <Gift className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleAvailability(card)}
                                title="Ativar / Desativar"
                                className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300"
                              >
                                <Power className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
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
                                }}
                                title="Editar"
                                className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(card)}
                                title="Excluir ou Arquivar"
                                className="rounded-lg border border-rose-500/25 bg-rose-950/30 p-2 text-rose-300"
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
      )}

      {/* TAB 2: PLAYERS & INVENTORIES */}
      {activeTab === 'players' && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Players List */}
          <section className="cv-panel space-y-4 p-5">
            <h2 className="font-display text-lg font-bold text-white">
              Jogadores ({players.length})
            </h2>
            <input
              type="text"
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              placeholder="Buscar jogador..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
            />
              <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectAdminPlayer(p)}
                  className={`flex w-full items-center justify-between rounded-xl border-2 p-3 text-left text-xs transition ${
                    selectedPlayer?.id === p.id
                      ? 'border-cyan-400 bg-cyan-950/40 text-white'
                      : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="font-display text-sm font-bold">
                      {p.username}{' '}
                      {p.is_suspended && (
                        <span className="text-rose-400">(Suspenso)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Nv.{p.level} • {p.crystals} Cristais • {p.upgrade_points} PM
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Selected Player Management */}
          <section className="cv-panel space-y-6 p-6">
            {!selectedPlayer ? (
              <p className="text-sm font-semibold text-slate-400">
                Selecione um jogador à esquerda para gerenciar seu inventário e recursos.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Gerenciando: {selectedPlayer.username}
                    </h2>
                    <p className="font-mono text-xs text-slate-400">
                      {selectedPlayer.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleSuspend(selectedPlayer)}
                    className="cv-btn-dark px-3.5 py-2 text-xs text-rose-300"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {selectedPlayer.is_suspended ? 'Reativar Conta' : 'Suspender Conta'}
                  </button>
                </div>

                {/* Adjust Resources */}
                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      XP Total
                    </label>
                    <input
                      type="number"
                      value={editResources.xp}
                      onChange={(e) =>
                        setEditResources({
                          ...editResources,
                          xp: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      Cristais
                    </label>
                    <input
                      type="number"
                      value={editResources.crystals}
                      onChange={(e) =>
                        setEditResources({
                          ...editResources,
                          crystals: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      Giros Diários
                    </label>
                    <input
                      type="number"
                      value={editResources.dailySpins}
                      onChange={(e) =>
                        setEditResources({
                          ...editResources,
                          dailySpins: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400">
                      Pontos Melhoria
                    </label>
                    <input
                      type="number"
                      value={editResources.upgradePoints}
                      onChange={(e) =>
                        setEditResources({
                          ...editResources,
                          upgradePoints: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSavePlayerResources()}
                  className="cv-btn-primary px-4 py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  Salvar Recursos do Jogador
                </button>

                {/* Grant Card to Player */}
                <div className="flex flex-col gap-2.5 border-t border-white/10 pt-4 sm:flex-row">
                  <select
                    value={grantCardId}
                    onChange={(e) => setGrantCardId(e.target.value)}
                    className="flex-1 rounded-xl border border-white/15 bg-[#090d18] px-3 py-2 text-sm text-white"
                  >
                    <option value="">Selecionar carta para conceder...</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({RARITY_THEMES[c.rarity].label})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!grantCardId}
                    onClick={() => void handleAdminGrantToPlayer()}
                    className="cv-btn-primary px-4 py-2 text-xs disabled:opacity-50"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    Conceder Carta
                  </button>
                </div>

                {/* Player Inventory List */}
                <div className="space-y-2 border-t border-white/10 pt-4">
                  <h3 className="font-display text-sm font-bold text-white">
                    Inventário de {selectedPlayer.username} ({playerInventory.length}{' '}
                    cópias)
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button type="button" className="cv-btn-dark px-3 py-1.5"
                      onClick={() => setPicked(picked.length === playerInventory.length ? [] : playerInventory.map((i) => i.instance_id))}>
                      Selecionar todas
                    </button>
                    <button type="button" disabled={!picked.length} className="cv-btn-dark px-3 py-1.5 text-rose-300 disabled:opacity-40"
                      onClick={() => void bulkRemove({ action: 'remove_many', instanceIds: picked }, `Remover ${picked.length} carta(s)?`)}>
                      Remover selecionadas ({picked.length})
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {playerInventory.map((item) => (
                      <div
                        key={item.instance_id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <input type="checkbox" className="h-4 w-4" checked={picked.includes(item.instance_id)}
                            onChange={(e) => setPicked(e.target.checked ? [...picked, item.instance_id] : picked.filter((x) => x !== item.instance_id))} />
                          {item.cards && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.cards.image_url}
                              alt={item.cards.name}
                              className="h-9 w-7 rounded object-cover"
                            />
                          )}
                          <div>
                            <div className="font-bold text-white">
                              {item.cards?.name ?? 'Carta'}{' '}
                              {item.is_prestige && (
                                <span className="text-amber-300">(Prestige)</span>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {item.origin_label} • {item.instance_id.slice(0, 8)}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void handleAdminRemoveInstance(item.instance_id)
                          }
                          className="rounded-lg border border-rose-500/30 bg-rose-950/35 px-2.5 py-1 text-rose-300 hover:bg-rose-900/50"
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {activeTab !== 'economy' && (
        <section className="cv-panel flex flex-wrap items-center gap-3 p-4 text-sm">
          <b className="text-rose-300">Remover carta de TODOS os jogadores:</b>
          <select value={wipeId} onChange={(e) => setWipeId(e.target.value)} className="rounded-lg border border-white/15 bg-[#090d18] px-3 py-2 text-white">
            <option value="">Escolha a carta...</option>
            {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" disabled={!wipeId} className="cv-btn-dark px-4 py-2 text-rose-300 disabled:opacity-40"
            onClick={() => void bulkRemove({ action: 'remove_card_all', cardId: wipeId }, 'Apagar essa carta do inventário de TODOS? Não dá para desfazer.')}>
            Remover de todos
          </button>
        </section>
      )}

      {/* TAB 3: ECONOMY & AUDIT LOGS */}
      {activeTab === 'economy' && (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="cv-panel p-4">
              <div className="text-xs font-bold text-slate-400">Jogadores</div>
              <div className="font-display mt-1 text-2xl font-bold text-white">
                {economyData?.totalPlayers ?? 0}
              </div>
            </div>
            <div className="cv-panel p-4">
              <div className="text-xs font-bold text-cyan-300">
                Cristais Circulando
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-white">
                {economyData?.totalCrystals ?? 0}
              </div>
            </div>
            <div className="cv-panel p-4">
              <div className="text-xs font-bold text-amber-300">
                Pontos de Melhoria
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-white">
                {economyData?.totalUpgradePoints ?? 0}
              </div>
            </div>
            <div className="cv-panel p-4">
              <div className="text-xs font-bold text-emerald-300">
                Míticas / Lendárias
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-white">
                {economyData?.rarityCirculation?.mythic ?? 0} /{' '}
                {economyData?.rarityCirculation?.legendary ?? 0}
              </div>
            </div>
            <div className="cv-panel p-4">
              <div className="text-xs font-bold text-amber-200">
                Cartas Prestige
              </div>
              <div className="font-display mt-1 text-2xl font-bold text-white">
                {economyData?.rarityCirculation?.prestige ?? 0}
              </div>
            </div>
          </section>

          <section className="cv-panel space-y-3 p-6">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
              <Activity className="h-5 w-5 text-cyan-400" />
              Logs Recentes de Auditoria
            </h2>
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="mr-2 rounded bg-cyan-500/20 px-2 py-0.5 font-bold text-cyan-300">
                      {log.type}
                    </span>
                    <span className="text-white">{log.summary}</span>
                  </div>
                  <span className="font-mono text-slate-400">
                    {new Date(log.timestamp).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: LIVE PROBABILITIES & ECONOMY VALUES */}
      {activeTab === 'rates' && (
        <div className="cv-panel space-y-6 p-6">
          <div>
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-white">
              <Coins className="h-5 w-5 text-amber-400" />
              Editor de Probabilidades &amp; Valores ao Vivo
            </h2>
            <p className="text-xs font-semibold text-slate-400">
              Ajuste as chances de drop (soma deve ser 100%) e os valores de venda do Sistema e Mercado.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-5">
            {editableRates.map((r, idx) => (
              <div
                key={r.id}
                className="rounded-xl border border-white/10 bg-black/40 p-3"
              >
                <label className="text-xs font-bold text-slate-300">
                  {r.label} (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={r.drop_chance}
                  onChange={(e) => {
                    const copy = [...editableRates];
                    copy[idx] = { ...r, drop_chance: Number(e.target.value) };
                    setEditableRates(copy);
                  }}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                />
              </div>
            ))}
          </div>

          {economyValues && (
            <div className="space-y-3 border-t border-white/10 pt-4">
              <h3 className="font-display text-sm font-bold text-white">
                Valores de Venda ao Sistema (PM / XP)
              </h3>
              <div className="grid gap-3 sm:grid-cols-5">
                {(Object.keys(economyValues.systemSell) as CardRarity[]).map(
                  (rar) => (
                    <div
                      key={rar}
                      className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-3"
                    >
                      <div className="text-xs font-bold uppercase text-cyan-300">
                        {RARITY_THEMES[rar].label}
                      </div>
                      <input
                        type="number"
                        value={economyValues.systemSell[rar].upgrade_points}
                        onChange={(e) =>
                          setEconomyValues({
                            ...economyValues,
                            systemSell: {
                              ...economyValues.systemSell,
                              [rar]: {
                                ...economyValues.systemSell[rar],
                                upgrade_points: Number(e.target.value),
                              },
                            },
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
                        placeholder="PM"
                      />
                      <input
                        type="number"
                        value={economyValues.systemSell[rar].xp}
                        onChange={(e) =>
                          setEconomyValues({
                            ...economyValues,
                            systemSell: {
                              ...economyValues.systemSell,
                              [rar]: {
                                ...economyValues.systemSell[rar],
                                xp: Number(e.target.value),
                              },
                            },
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
                        placeholder="XP"
                      />
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRatesAndEconomy()}
            className="cv-btn-primary px-6 py-3 text-sm"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar Configurações ao Vivo
          </button>
        </div>
      )}

      <ImageCropModal
        key={pendingCropFile ? `${pendingCropFile.name}-${pendingCropFile.size}` : 'empty'}
        file={pendingCropFile}
        onCancel={() => setPendingCropFile(null)}
        onConfirm={(croppedFile) => {
          setPendingCropFile(null);
          void handleImageUpload(croppedFile);
        }}
      />
    </div>
  );
}
