import { CONTEUDO, PARA_QUEM } from './autonomo';
import { FUNDAMENTOS, NORMAS } from './catalogos';
import { COLABORADOR } from './colaborador';
import { EXECUTIVO } from './executivo';
import { NOTICIAS } from './noticias';
import { semAcento, TERMOS } from './termos';
import { FRENTES_DO_MERCADO, VISOES, type Endereco, type VisaoId } from './rotas';
import { produtosDe } from './vidas';

export interface Achado {
  titulo: string;
  tipo: string;
  /** Texto que ajuda a achar e aparece embaixo do título. */
  texto: string;
  tela: Endereco;
  /** Palavras a mais que levam a este item. */
  outras?: string;
}

const tela = (visao: VisaoId, aba: string, item?: string): Endereco => ({ visao, aba, ...(item && { item }) });

const DESCRICAO: Record<string, string> = {
  'newsletter/edicao': 'O que foi publicado e o que muda aqui',
  'newsletter/normas': 'As leis e orientações que sustentam a página',
  'newsletter/calendario': 'Alíquotas e prazos, ano a ano',
  'geral/resumo': 'Da competência para o caixa, em sete passos',
  'geral/credito': 'Treze perfis de pessoa física e empresa',
  'geral/iss': 'Alíquota da corretagem em cada cidade',
  'geral/perguntas': 'Respostas curtas, com a fonte',
  'executivo/impacto': 'Tributo, lucro, caixa e preço de uma companhia',
  'executivo/decisoes': 'O que decidir, quem decide e até quando',
  'executivo/resumo': 'Uma folha para levar à reunião',
  'colaborador/seguradora': 'O que muda em cada área e o que fazer',
  'colaborador/resseguradora': 'O que muda em cada área e o que fazer',
  'colaborador/corretora': 'O que muda em cada área e o que fazer',
  'autonomo/caso': 'O que muda e o que fazer em cada caso',
  'autonomo/quanto': 'Comissão do mês, hoje e na regra nova',
  'autonomo/regime': 'Pessoa física, Simples, híbrido ou presumido',
  'autonomo/nota': 'Os campos da nota da comissão',
  'autonomo/cliente': 'Mensagens prontas para copiar',
  'contratos/seguro': 'Doze seguros, do início ao fim',
  'contratos/resseguro': 'Sete contratos, do início ao fim',
  'contratos/corretagem': 'A comissão em cada contrato',
  'contratos/creditos': 'O que abate a base e o que gera crédito',
  'contratos/calcular': 'A conta do mês com os seus valores',
  'dere/mes': 'Balancete, eventos, duas bases, CBS e IBS de um mês',
  'dere/ano': 'Doze meses de apuração, hoje e na regra nova',
  'dere/contas': 'Código de tributação de cada conta e prazo de cada evento',
};

type NoIndice = { achado: Achado; titulo: string; tudo: string };
const indexar = (achado: Achado): NoIndice => ({ achado, titulo: semAcento(achado.titulo), tudo: semAcento(`${achado.titulo} ${achado.texto} ${achado.outras ?? ''} ${achado.tipo}`) });

let indice: NoIndice[] | undefined;
function montar() {
  const achados: Achado[] = [
    ...VISOES.flatMap((v) => v.abas.map(([aba, nome]) => ({ titulo: nome, tipo: v.nome, texto: DESCRICAO[`${v.id}/${aba}`] ?? '', tela: tela(v.id, aba) }))),
    ...FRENTES_DO_MERCADO.flatMap(([f, nome]) => COLABORADOR[f].map((a) => ({ titulo: a.nome, tipo: `Área da ${f}`, texto: a.titulo, outras: `${nome} ${a.resumo}`, tela: tela('colaborador', f, a.id) }))),
    ...CONTEUDO.perfis.map((p) => ({ titulo: p.nome, tipo: 'Autônomo', texto: p.se, outras: p.resposta, tela: tela('autonomo', 'caso', p.id) })),
    ...FRENTES_DO_MERCADO.flatMap(([f]) => COLABORADOR[f].flatMap((a) => a.perguntas.map((p) => ({ titulo: p.pergunta, tipo: `Dúvida, ${a.nome}`, texto: p.resposta, tela: tela('colaborador', f, a.id) })))),
    ...CONTEUDO.perguntas.map((p) => ({ titulo: p.pergunta, tipo: 'Dúvida, autônomo', texto: p.resposta, tela: tela('autonomo', 'caso') })),
    ...FRENTES_DO_MERCADO.flatMap(([f]) => EXECUTIVO[f].decisoes.map((d) => ({ titulo: d.pergunta, tipo: `Decisão da ${f}`, texto: d.por_que, tela: tela('executivo', 'decisoes', f) }))),
    ...FRENTES_DO_MERCADO.flatMap(([f]) => COLABORADOR[f].flatMap((a) => a.tarefas.map((t) => ({ titulo: t.fazer, tipo: `Tarefa, ${a.nome}`, texto: `${t.marco}. ${t.como}`, tela: tela('colaborador', f, a.id) })))),
    ...CONTEUDO.mensagens.map((m) => ({ titulo: m.situacao, tipo: 'Mensagem pronta', texto: m.texto, outras: PARA_QUEM.find(([p]) => p === m.para)![1], tela: tela('autonomo', 'cliente', m.para) })),
    ...produtosDe('seguradora').map((p) => ({ titulo: p.nome, tipo: 'Seguro', texto: `${p.quem}.`, outras: p.familia, tela: tela('contratos', 'seguro', p.id) })),
    ...produtosDe('resseguradora').map((p) => ({ titulo: p.nome, tipo: 'Resseguro', texto: `${p.quem}.`, outras: p.familia, tela: tela('contratos', 'resseguro', p.id) })),
    ...TERMOS.map((t) => ({ titulo: t.nome, tipo: 'Palavra', texto: t.texto, outras: t.formas.join(' '), tela: tela('geral', 'perguntas', t.id) })),
    ...NORMAS.map((n) => ({ titulo: n.nome, tipo: 'Norma', texto: n.define, tela: tela('newsletter', 'normas', n.id) })),
    ...FUNDAMENTOS.filter((f) => f.normas.length).map((f) => ({ titulo: f.titulo, tipo: 'Regra', texto: f.explicacao, tela: tela('newsletter', 'normas', f.normas[0]) })),
    ...NOTICIAS.itens.map((n) => ({ titulo: n.titulo, tipo: 'Publicação', texto: n.resumo, tela: tela('newsletter', 'edicao', n.id) })),
  ];
  return achados.map(indexar);
}

let cidades: Promise<void> | undefined;
/** A lista de municípios é grande. Só entra na busca depois que ela abre. */
export const carregarCidades = () =>
  (cidades ??= import('./iss').then(({ MUNICIPIOS }) => {
    indice ??= montar();
    indice.push(...MUNICIPIOS.map((m) => indexar({ titulo: `${m.nome}, ${m.uf}`, tipo: 'ISS da cidade', texto: m.aliquota === null ? 'Fora do cadastro nacional' : `${m.aliquota.toLocaleString('pt-BR')}% na corretagem de seguros`, tela: tela('geral', 'iss', m.id) })));
  }));

/** Todas as palavras precisam aparecer. Título que começa com a busca vem primeiro. */
export function buscar(texto: string, limite = 24): Achado[] {
  indice ??= montar();
  const palavras = semAcento(texto).split(/\s+/).filter(Boolean);
  if (!palavras.length) return indice.slice(0, VISOES.reduce((s, v) => s + v.abas.length, 0)).map((x) => x.achado);
  const inteiro = palavras.join(' ');
  const nota = (x: { titulo: string }) => (x.titulo.startsWith(inteiro) ? 0 : palavras.every((p) => x.titulo.includes(p)) ? 1 : palavras.some((p) => x.titulo.includes(p)) ? 2 : 3);
  return indice
    .filter((x) => palavras.every((p) => x.tudo.includes(p)))
    .map((x, i) => ({ x, i, n: nota(x) }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .slice(0, limite)
    .map(({ x }) => x.achado);
}
