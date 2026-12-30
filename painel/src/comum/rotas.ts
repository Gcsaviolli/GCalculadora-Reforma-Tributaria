/** Visões e abas da página, na ordem da tela. O endereço usa estes nomes: #contratos/seguro/automovel. */
export const VISOES = [
  {
    id: 'newsletter',
    nome: 'Newsletter',
    abas: [
      ['edicao', 'Edição atual'],
      ['normas', 'Leis e normas'],
      ['calendario', 'Calendário até 2033'],
    ],
  },
  {
    id: 'geral',
    nome: 'Visão geral',
    abas: [
      ['resumo', 'A reforma em 7 passos'],
      ['credito', 'Quem toma crédito'],
      ['iss', 'ISS por município'],
      ['perguntas', 'Perguntas'],
    ],
  },
  {
    id: 'executivo',
    nome: 'Executivo',
    abas: [
      ['impacto', 'Impacto'],
      ['decisoes', 'Decisões e riscos'],
      ['resumo', 'Resumo para a reunião'],
    ],
  },
  {
    id: 'colaborador',
    nome: 'Colaborador',
    abas: [
      ['seguradora', 'Seguradora'],
      ['resseguradora', 'Resseguradora'],
      ['corretora', 'Corretora'],
    ],
  },
  {
    id: 'autonomo',
    nome: 'Autônomo',
    abas: [
      ['caso', 'O seu caso'],
      ['quanto', 'Quanto sobra no mês'],
      ['regime', 'Pessoa física ou empresa'],
      ['nota', 'Preencher a nota'],
      ['cliente', 'Falar com o cliente'],
    ],
  },
  {
    id: 'contratos',
    nome: 'Contratos',
    abas: [
      ['seguro', 'Seguro'],
      ['resseguro', 'Resseguro'],
      ['corretagem', 'Corretagem'],
      ['creditos', 'Reduz ou credita'],
      ['calcular', 'Calcular um mês'],
    ],
  },
  {
    id: 'dere',
    nome: 'DeRE',
    abas: [
      ['mes', 'O mês'],
      ['ano', 'O ano'],
      ['contas', 'As contas'],
    ],
  },
] as const;

export type VisaoId = (typeof VISOES)[number]['id'];
export interface Endereco {
  visao: VisaoId;
  aba: string;
  /** O que está aberto na aba: um contrato, uma norma, uma área. */
  item?: string;
}
export type Abrir = (destino: Endereco) => void;

export const visaoDe = (id: string) => VISOES.find((v) => v.id === id);
export const abasDe = (id: VisaoId): readonly (readonly [string, string])[] => visaoDe(id)!.abas;
export const primeiraAba = (id: VisaoId) => abasDe(id)[0][0];

/** As três frentes do mercado. É a escolha que se repete em Executivo, Colaborador e Calcular. */
export const FRENTES_DO_MERCADO = [
  ['seguradora', 'Seguradora'],
  ['resseguradora', 'Resseguradora'],
  ['corretora', 'Corretora'],
] as const;
export type FrenteId = (typeof FRENTES_DO_MERCADO)[number][0];
export const frenteDe = (id?: string): FrenteId => FRENTES_DO_MERCADO.find(([f]) => f === id)?.[0] ?? 'seguradora';

/** Endereços da versão de dezembro de 2026, já divulgados. Cada um leva à tela que ficou no lugar. */
const ANTIGOS: Record<string, string> = {
  'seguradora/vida': 'contratos/seguro',
  'seguradora/companhia': 'executivo/impacto/seguradora',
  'seguradora/creditos': 'contratos/creditos',
  'seguradora/calcular': 'contratos/calcular/seguradora',
  'resseguradora/vida': 'contratos/resseguro',
  'resseguradora/calcular': 'contratos/calcular/resseguradora',
  'corretor/vida': 'contratos/corretagem',
  'corretor/nota': 'autonomo/nota',
  'corretor/calcular': 'contratos/calcular/corretora',
  seguradora: 'contratos/seguro',
  resseguradora: 'contratos/resseguro',
  corretor: 'contratos/corretagem',
};

function atualizar(caminho: string): string {
  const [v, a, item] = caminho.split('/');
  const novo = ANTIGOS[`${v}/${a}`] ?? ANTIGOS[v];
  if (!novo) return caminho;
  if (!item) return novo;
  // Calcular guarda a frente e o exemplo no mesmo lugar: seguradora.automovel.
  return novo.split('/').length === 3 ? `${novo}.${item}` : `${novo}/${item}`;
}

/** Lê "#visao/aba/item". Endereço desconhecido cai na primeira aba, nunca em tela vazia. */
export function lerEndereco(hash: string): Endereco {
  const [v, a, item] = atualizar(hash.replace(/^#/, '').split('?')[0]).split('/');
  const visao = visaoDe(v)?.id ?? 'newsletter';
  if (!abasDe(visao).some(([id]) => id === a)) return { visao, aba: primeiraAba(visao) };
  return { visao, aba: a, ...(item && { item }) };
}

export const escreverEndereco = ({ visao, aba, item }: Endereco) => `#${[visao, aba, item].filter(Boolean).join('/')}`;
export const mesmaTela = (a: Endereco, b: Endereco) => a.visao === b.visao && a.aba === b.aba;

/** Nome da tela para um link: "Contratos, Seguro". */
export const nomeDaTela = ({ visao, aba }: Endereco) => `${visaoDe(visao)!.nome}, ${abasDe(visao).find(([id]) => id === aba)![1]}`;

/** O contrato de exemplo, visto de cada frente. "corretor" é o nome da frente nos dados. */
export const telaDoContrato = (frente: 'seguradora' | 'resseguradora' | 'corretor', item: string): Endereco => ({ visao: 'contratos', aba: { seguradora: 'seguro', resseguradora: 'resseguro', corretor: 'corretagem' }[frente], item });

const REPOSITORIO = 'https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria';
export const LINKS = {
  pagina: 'https://gcsaviolli.github.io/GCalculadora-Reforma-Tributaria/',
  repositorio: REPOSITORIO,
  metodologia: `${REPOSITORIO}/blob/main/docs/METODOLOGIA.md`,
  apontar: (endereco: Endereco) => {
    const onde = escreverEndereco(endereco).slice(1);
    return `${REPOSITORIO}/issues/new?${new URLSearchParams({ template: 'apontamento.yml', title: `[${onde}] `, onde })}`;
  },
};

/** O que toda visão recebe. */
export interface PropsVisao {
  aba: string;
  /** O que está aberto em uma aba. */
  item: (aba: string) => string | undefined;
  /** Troca o que está aberto na aba, sem voltar ao topo da página. */
  escolher: (aba: string, item?: string) => void;
  /** Vai para outra tela e volta ao topo, como um link comum. */
  abrir: Abrir;
}
