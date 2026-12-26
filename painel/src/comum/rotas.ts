/** Visões e abas da página, na ordem da tela. O endereço usa estes nomes: #seguradora/vida/automovel. */
export const VISOES = [
  {
    id: 'newsletter',
    nome: 'Newsletter',
    abas: [
      ['edicao', 'Edição atual'],
      ['normas', 'Leis e normas'],
      ['calendario', '2026 a 2033'],
    ],
  },
  {
    id: 'geral',
    nome: 'Visão geral',
    abas: [
      ['resumo', 'Tudo em uma tela'],
      ['credito', 'Quem toma crédito'],
      ['iss', 'ISS por município'],
    ],
  },
  {
    id: 'seguradora',
    nome: 'Seguradora',
    abas: [
      ['vida', 'Do início ao fim'],
      ['companhia', 'A companhia inteira'],
      ['creditos', 'O que reduz e o que credita'],
      ['calcular', 'Calcular um mês'],
    ],
  },
  {
    id: 'resseguradora',
    nome: 'Resseguradora',
    abas: [
      ['vida', 'Do início ao fim'],
      ['calcular', 'Calcular um mês'],
    ],
  },
  {
    id: 'corretor',
    nome: 'Corretora',
    abas: [
      ['vida', 'Do início ao fim'],
      ['nota', 'A nota da comissão'],
      ['calcular', 'Calcular um mês'],
    ],
  },
] as const;

export type VisaoId = (typeof VISOES)[number]['id'];
export interface Endereco {
  visao: VisaoId;
  aba: string;
  /** Produto ou norma aberta na aba. */
  item?: string;
}
export type Abrir = (destino: Endereco) => void;

export const visaoDe = (id: string) => VISOES.find((v) => v.id === id);
export const abasDe = (id: VisaoId): readonly (readonly [string, string])[] => visaoDe(id)!.abas;
export const primeiraAba = (id: VisaoId) => abasDe(id)[0][0];

/** Lê "#visao/aba/item". Endereço desconhecido cai na primeira aba, nunca em tela vazia. */
export function lerEndereco(hash: string): Endereco {
  const [v, a, item] = hash.replace(/^#/, '').split('/');
  const visao = visaoDe(v)?.id ?? 'newsletter';
  if (!abasDe(visao).some(([id]) => id === a)) return { visao, aba: primeiraAba(visao) };
  return { visao, aba: a, ...(item && { item }) };
}

export const escreverEndereco = ({ visao, aba, item }: Endereco) => `#${[visao, aba, item].filter(Boolean).join('/')}`;

const REPOSITORIO = 'https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria';
export const LINKS = {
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
  ir: (aba: string) => void;
  /** Produto ou norma aberta em uma aba. */
  item: (aba: string) => string | undefined;
  escolher: (aba: string, item?: string) => void;
  abrir: Abrir;
}
