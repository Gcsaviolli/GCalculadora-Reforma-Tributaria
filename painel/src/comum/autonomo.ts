import dados from '@dados/autonomo.json';
import type { Caminho } from '../motor/autonomo';
import type { Pergunta, Tarefa } from './colaborador';
import { LINKS } from './rotas';
import type { Compromisso } from './levar';

interface Afirmacao {
  texto: string;
  regras: string[];
}
export interface Perfil {
  id: string;
  nome: string;
  /** Em que situação a pessoa se reconhece. */
  se: string;
  resposta: string;
  muda: Afirmacao[];
  nao_muda: Afirmacao[];
  fazer: Tarefa[];
}
/** Com quem o corretor conversa. O identificador é o que vai no endereço da tela. */
export const PARA_QUEM = [['pessoa-fisica', 'Cliente pessoa física'], ['empresa', 'Cliente empresa'], ['companhia', 'Companhia']] as const;
export interface Mensagem {
  id: string;
  para: (typeof PARA_QUEM)[number][0];
  situacao: string;
  texto: string;
  regras: string[];
}
export const CONTEUDO = dados as unknown as {
  perfis: Perfil[];
  decidir: { se: string; entao: string; por_que: string; regras: string[] }[];
  nota: { campo: string; por: string; por_que: string; regras: string[] }[];
  mensagens: Mensagem[];
  enganos: { engano: string; verdade: string; regras: string[] }[];
  perguntas: Pergunta[];
};
export const perfilDe = (id?: string) => CONTEUDO.perfis.find((p) => p.id === id);
export const agendaDoPerfil = (p: Perfil): Compromisso[] =>
  p.fazer.flatMap((t) => (t.quando ? [{ id: `autonomo-${t.id}`, data: t.quando, titulo: `Prazo: ${t.fazer}`, texto: `${t.marco}. ${t.como}\n${LINKS.pagina}#autonomo/caso/${p.id}` }] : []));

/** Caminho que o caso usa quando a pessoa abre a conta a partir dele. */
export const CAMINHO_DO_PERFIL: Record<string, Caminho> = { 'corretor-pf': 'pf', 'corretora-simples': 'simples', preposto: 'pf', prestador: 'pf' };
