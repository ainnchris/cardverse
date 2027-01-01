import { NicknameGate } from '@/components/layout/NicknameGate';
import { AttackNotice } from '@/components/layout/AttackNotice';
import { FirstSteps, ShopTabs } from '@/components/layout/Guide';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Fredoka, JetBrains_Mono, Nunito } from 'next/font/google';
import { Navbar } from '@/components/layout/Navbar';
import './globals.css';

const fredoka = Fredoka({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

const nunito = Nunito({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['500', '700'],
});

export const metadata: Metadata = {
  title: 'Card Verse',
  description:
    'Colecione cartas holográficas, abra pacotes, complete seu álbum, troque com amigos e batalhe no Card Verse.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${fredoka.variable} ${nunito.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#070a16] text-slate-100 lg:pl-64">
        <Suspense fallback={null}>
          <Navbar />
        </Suspense>
        <main className="flex-1"><Suspense><NicknameGate /></Suspense><Suspense><AttackNotice /></Suspense><Suspense><ShopTabs /></Suspense>{children}<Suspense><FirstSteps /></Suspense></main>
        <footer className="border-t-2 border-white/10 bg-[#050711] py-6 text-center text-xs font-semibold text-slate-400">
          <div className="mx-auto max-w-7xl px-4">
            © 2026 Card Verse — Todos os direitos reservados
          </div>
          <nav className="mt-2 flex justify-center gap-4">
              <a href="/privacidade" className="hover:text-cyan-300">Política de Privacidade</a>
              <a href="/termos" className="hover:text-cyan-300">Termos de Serviço</a>
            </nav>
          </footer>
      </body>
    </html>
  );
}
