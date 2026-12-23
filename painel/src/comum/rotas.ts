/** Visões e abas da página, na ordem da tela. O endereço usa estes nomes: #corretor/nota. */
const DEMAIS = [
  ['apuracao', 'Apuração'],
  ['produtos', 'Produtos'],
  ['lancamentos', 'Lançamentos e resultado'],
  ['impactos', 'Impactos'],
  ['fontes', 'Regras e fontes'],
] as const;

export const VISOES = [
  {
    id: 'inicio',
    nome: 'Comece aqui',
    abas: [
      ['panorama', 'Panorama'],
      ['passo-a-passo', 'A conta, passo a passo'],
      ['linha-do-tempo', 'Linha do tempo'],
      ['glossario', 'Glossário'],
    ],
  },
  {
    id: 'corretor',
    nome: 'Corretor',
    abas: [
      ['regime', 'Seu regime'],
      ['produtos', 'Produtos'],
      ['nota', 'Nota'],
      ['lancamentos', 'Lançamentos'],
      ['demonstracoes', 'DRE e balanço'],
      ['impactos', 'Impactos'],
      ['fontes', 'Regras e fontes'],
    ],
  },
  {
    id: 'seguradora',
    nome: 'Seguradora',
    abas: [
      ['resumo', 'Resumo'],
      ['creditos', 'Créditos e deduções'],
      ['ramos', 'Ramos'],
      ['produtos', 'Produtos'],
      ['apuracao', 'Apuração do mês'],
      ['lancamentos', 'Lançamentos'],
      ['demonstracoes', 'DRE e balanço'],
      ['impactos', 'Impactos'],
      ['conferir', 'Conferir proposta'],
      ['fontes', 'Regras e fontes'],
    ],
  },
  { id: 'resseguradora', nome: 'Resseguradora', abas: DEMAIS },
  { id: 'previdencia', nome: 'Previdência', abas: DEMAIS },
  { id: 'capitalizacao', nome: 'Capitalização', abas: DEMAIS },
  { id: 'newsletter', nome: 'Newsletter', abas: [] },
] as const;

export type VisaoId = (typeof VISOES)[number]['id'];
export interface Endereco {
  visao: VisaoId;
  aba: string;
}

export const visaoDe = (id: string) => VISOES.find((v) => v.id === id);
export const abasDe = (id: VisaoId): readonly (readonly [string, string])[] => visaoDe(id)!.abas;
export const primeiraAba = (id: VisaoId) => abasDe(id)[0]?.[0] ?? '';

/** Lê "#visao/aba". Endereço desconhecido cai na primeira aba, nunca em tela vazia. */
export function lerEndereco(hash: string): Endereco {
  const [v, a] = hash.replace(/^#/, '').split('/');
  const visao = visaoDe(v)?.id ?? 'inicio';
  return { visao, aba: abasDe(visao).some(([id]) => id === a) ? a : primeiraAba(visao) };
}

export const escreverEndereco = ({ visao, aba }: Endereco) => `#${visao}${aba ? `/${aba}` : ''}`;

const REPOSITORIO = 'https://github.com/Gcsaviolli/GCalculadora-Reforma-Tributaria';
export const LINKS = {
  repositorio: REPOSITORIO,
  metodologia: `${REPOSITORIO}/blob/main/docs/METODOLOGIA.md`,
  apontar: ({ visao, aba }: Endereco) =>
    `${REPOSITORIO}/issues/new?${new URLSearchParams({ template: 'apontamento.yml', title: `[${visao}${aba ? `/${aba}` : ''}] `, onde: `${visao}${aba ? `/${aba}` : ''}` })}`,
};
