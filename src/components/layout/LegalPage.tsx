import React from 'react';

export function LegalPage({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <article className="cv-panel space-y-5 p-6 sm:p-8">
        <h1 className="font-display text-2xl font-black text-white">{title}</h1>
        <p className="text-xs text-slate-400">CardVerse (cardverseng.site). Atualizado em 1º de janeiro de 2027.</p>
        {sections.map(([heading, text]) => (
          <section key={heading} className="space-y-1">
            <h2 className="font-display font-bold text-cyan-200">{heading}</h2>
            <p className="text-sm leading-relaxed text-slate-300">{text}</p>
          </section>
        ))}
      </article>
    </div>
  );
}
