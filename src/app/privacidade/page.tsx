import { LegalPage } from '@/components/layout/LegalPage';

export const metadata = { title: 'Política de Privacidade | CardVerse' };

export default function Page() {
  return (
    <LegalPage
      title="Política de Privacidade"
      sections={[
        ['O que coletamos', 'Ao entrar com Discord ou Google, recebemos o identificador da conta, nome, foto de perfil e e-mail. Durante o jogo, guardamos suas cartas, nível, XP, saldos, compras com moeda do jogo, trocas e batalhas.'],
        ['Para que usamos', 'Somente para fazer o login e o jogo funcionarem. Não vendemos seus dados, não exibimos anúncios e não usamos os dados do Google para outra finalidade.'],
        ['O que outros jogadores veem', 'Seu nome, foto, nível, coleção e resultados podem aparecer no ranking, no seu perfil, nas trocas e nas batalhas. Seu e-mail não é exibido.'],
        ['Onde os dados ficam', 'Usamos o Supabase para login e banco de dados e a Vercel para hospedar o site. Esses serviços tratam os dados conforme as próprias políticas.'],
        ['Cookies e armazenamento local', 'Usamos cookies para manter sua sessão e o armazenamento do navegador para lembrar preferências, como o guia inicial já visto.'],
        ['Exclusão e contato', 'Você pode pedir a consulta, correção ou exclusão da sua conta e dos seus dados pelo e-mail de suporte exibido na tela de login do Google ou a um administrador do CardVerse.'],
      ]}
    />
  );
}
