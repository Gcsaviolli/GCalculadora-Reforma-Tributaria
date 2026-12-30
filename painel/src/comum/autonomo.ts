import dados from '@dados/autonomo.json';
import { CAMINHOS } from '../motor/autonomo';
import { SERVICOS } from '../motor/regras';
import type { Pergunta, Tarefa } from './colaborador';
import { LINKS } from './rotas';
import type { Compromisso } from './levar';
import type { Mes } from './mes';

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
export const PARA_QUEM = [['pessoa-fisica', 'Cliente pessoa física'], ['empresa', 'Cliente empresa'], ['companhia', 'Companhia'], ['corretor', 'Corretor que me paga']] as const;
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

/** Por onde a conta começa quando a pessoa abre "Fazer a conta" no próprio caso. */
const conta = (como: (typeof CAMINHOS)[number], servico: (typeof SERVICOS)[number] = 'corretagem'): Pick<Mes, 'como' | 'servico'> => ({ como: CAMINHOS.indexOf(como), servico: SERVICOS.indexOf(servico) });
export const CONTA_DO_PERFIL: Record<string, Pick<Mes, 'como' | 'servico'>> = { 'corretor-pf': conta('pf'), 'corretora-simples': conta('simples'), preposto: conta('pf'), prestador: conta('pf', 'comum') };

type Depois = readonly { para: string; nome?: string; texto: string }[];
const DE_QUEM_RECEBE_COMISSAO: Depois = [
  { para: 'autonomo/regime', texto: 'A comissão em que abrir empresa passa a compensar.' },
  { para: 'autonomo/nota', texto: 'O que escrever em cada campo da nota da comissão.' },
  { para: 'autonomo/cliente', texto: 'Mensagens prontas para cliente e companhia.' },
];
/** Para onde ir depois do caso. Preposto não abre empresa, e a nota do prestador não é a da comissão. */
export const DEPOIS_DO_PERFIL: Record<string, Depois> = {
  'corretor-pf': DE_QUEM_RECEBE_COMISSAO,
  'corretora-simples': DE_QUEM_RECEBE_COMISSAO,
  preposto: [
    { para: 'autonomo/cliente/corretor', nome: 'Mensagem para o corretor', texto: 'Combinar por escrito se o imposto entra além da parte do preposto.' },
    { para: 'geral/credito/pf-pequena', nome: 'Quem fica fora de CBS e IBS', texto: 'Autônomo de receita baixa, com ocupação da lista do MEI.' },
    { para: 'autonomo/caso/corretor-pf', nome: 'Quem tem registro de corretor', texto: 'O que muda para quem recebe direto da companhia.' },
  ],
  prestador: [
    { para: 'autonomo/cliente/companhia', nome: 'Mensagem para a companhia', texto: 'Pedir por escrito que o imposto entre além do preço.' },
    { para: 'geral/credito/pf-contribuinte', nome: 'O que dá crédito', texto: 'O que o autônomo recupera nas compras e o que repassa a quem contrata.' },
    { para: 'geral/iss', texto: 'A alíquota da cidade, que sai da base de CBS e IBS.' },
  ],
};
