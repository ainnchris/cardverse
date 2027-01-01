import { LegalPage } from '@/components/layout/LegalPage';

export const metadata = { title: 'Termos de Serviço | CardVerse' };

export default function Page() {
  return (
    <LegalPage
      title="Termos de Serviço"
      sections={[
        ['O serviço', 'O CardVerse é um jogo de cartas colecionáveis feito para diversão. Ao entrar, você concorda com estes termos.'],
        ['Sua conta', 'Você é responsável pelo uso da conta com a qual entra. Não compartilhe seu acesso.'],
        ['Itens do jogo', 'Cartas, cristais, pontos e XP existem apenas no jogo, não têm valor em dinheiro e não podem ser convertidos em dinheiro.'],
        ['Conduta', 'Não é permitido usar falhas, automações ou várias contas para obter vantagem, nem ofender outros jogadores. Contas que descumprirem podem ser suspensas.'],
        ['Mudanças', 'O jogo está em desenvolvimento. Regras, cartas, atributos e recompensas podem mudar, e o serviço pode ficar indisponível, sem garantia de funcionamento contínuo.'],
        ['Contato', 'Fale pelo e-mail de suporte exibido na tela de login do Google ou com um administrador do CardVerse.'],
      ]}
    />
  );
}
