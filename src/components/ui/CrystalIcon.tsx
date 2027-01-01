import React from 'react';

/** Aglomerado de cristais (não é um diamante). */
export function CrystalIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#22d3ee" d="M12 1l4 5v12l-4 3-4-3V6z" />
      <path fill="#a5f3fc" d="M12 1v20l-4-3V6z" />
      <path fill="#0891b2" d="M3 9l3 2 1.5 10H5L3 17zM21 9l-3 2-1.5 10H19l2-4z" />
      <path fill="#155e75" d="M3 21h18v2H3z" />
    </svg>
  );
}
