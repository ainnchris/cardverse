import type { CardRarity } from '@/types/card';

/**
 * Generates crisp, deterministic cyber-collector SVG artwork data URIs for
 * seeded starter cards so they render offline with zero broken external URLs.
 */
export function buildStarterCardArt(
  code: string,
  title: string,
  rarity: CardRarity,
  motif: 'blade' | 'core' | 'wings' | 'eye' | 'crown' | 'pulse' | 'shield' | 'orbit'
): string {
  const palettes: Record<CardRarity, { bg1: string; bg2: string; accent: string; glow: string }> = {
    common: { bg1: '#0f172a', bg2: '#1e293b', accent: '#94a3b8', glow: '#64748b' },
    rare: { bg1: '#082f49', bg2: '#1e1b4b', accent: '#38bdf8', glow: '#0ea5e9' },
    epic: { bg1: '#2e1065', bg2: '#4c0519', accent: '#c084fc', glow: '#e879f9' },
    legendary: { bg1: '#451a03', bg2: '#3b0764', accent: '#fbbf24', glow: '#f59e0b' },
    mythic: { bg1: '#042f2e', bg2: '#4a044e', accent: '#22d3ee', glow: '#f43f5e' },
  };

  const p = palettes[rarity];

  const motifShapes: Record<typeof motif, string> = {
    blade: `<polygon points="200,55 232,175 200,265 168,175" fill="${p.accent}" fill-opacity="0.24" stroke="${p.accent}" stroke-width="2.5"/>
            <line x1="200" y1="45" x2="200" y2="275" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5"/>`,
    core: `<circle cx="200" cy="160" r="64" fill="none" stroke="${p.accent}" stroke-width="2" stroke-dasharray="10 6"/>
           <circle cx="200" cy="160" r="36" fill="${p.glow}" fill-opacity="0.32" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"/>
           <polygon points="200,115 240,160 200,205 160,160" fill="none" stroke="${p.accent}" stroke-width="2"/>`,
    wings: `<path d="M200 175 L95 95 L130 185 Z" fill="${p.accent}" fill-opacity="0.25" stroke="${p.accent}" stroke-width="2"/>
            <path d="M200 175 L305 95 L270 185 Z" fill="${p.accent}" fill-opacity="0.25" stroke="${p.accent}" stroke-width="2"/>
            <circle cx="200" cy="165" r="22" fill="#ffffff" fill-opacity="0.85"/>`,
    eye: `<path d="M90 160 Q200 75 310 160 Q200 245 90 160 Z" fill="${p.accent}" fill-opacity="0.16" stroke="${p.accent}" stroke-width="2.5"/>
          <circle cx="200" cy="160" r="30" fill="${p.glow}" fill-opacity="0.4" stroke="#ffffff" stroke-width="2"/>
          <circle cx="200" cy="160" r="11" fill="#ffffff"/>`,
    crown: `<polygon points="115,215 130,115 170,155 200,95 230,155 270,115 285,215" fill="${p.accent}" fill-opacity="0.26" stroke="${p.accent}" stroke-width="2.5"/>
            <circle cx="200" cy="90" r="8" fill="#ffffff"/>`,
    pulse: `<polyline points="70,165 130,165 155,105 185,220 215,85 245,205 270,165 330,165" fill="none" stroke="${p.accent}" stroke-width="3.5" stroke-linejoin="round"/>`,
    shield: `<path d="M200 75 L275 108 L262 200 L200 250 L138 200 L125 108 Z" fill="${p.accent}" fill-opacity="0.22" stroke="${p.accent}" stroke-width="2.5"/>
             <path d="M200 100 L248 122 L239 188 L200 222 L161 188 L152 122 Z" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.5"/>`,
    orbit: `<ellipse cx="200" cy="160" rx="95" ry="34" transform="rotate(-24 200 160)" fill="none" stroke="${p.accent}" stroke-width="2"/>
            <ellipse cx="200" cy="160" rx="95" ry="34" transform="rotate(24 200 160)" fill="none" stroke="${p.glow}" stroke-width="2"/>
            <circle cx="200" cy="160" r="24" fill="${p.accent}" fill-opacity="0.65" stroke="#ffffff" stroke-width="2"/>`,
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320" width="400" height="320">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
    <radialGradient id="aura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.glow}" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="320" fill="url(#bg)"/>
  <circle cx="200" cy="160" r="130" fill="url(#aura)"/>
  <g opacity="0.16" stroke="${p.accent}" stroke-width="0.7">
    <line x1="0" y1="80" x2="400" y2="80"/>
    <line x1="0" y1="160" x2="400" y2="160"/>
    <line x1="0" y1="240" x2="400" y2="240"/>
    <line x1="100" y1="0" x2="100" y2="320"/>
    <line x1="200" y1="0" x2="200" y2="320"/>
    <line x1="300" y1="0" x2="300" y2="320"/>
  </g>
  ${motifShapes[motif]}
  <text x="20" y="32" fill="${p.accent}" font-family="monospace" font-size="13" opacity="0.85">${code}</text>
  <text x="380" y="300" text-anchor="end" fill="#ffffff" font-family="sans-serif" font-size="11" opacity="0.45">${title.toUpperCase()}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
