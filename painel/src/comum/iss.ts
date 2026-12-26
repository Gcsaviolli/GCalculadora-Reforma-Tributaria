import issJson from '@dados/iss.json';
import { r2 } from '../motor/base';
import { ANOS, fracaoIss } from '../motor/regras';
import { semAcento } from './publicos';

/** Alíquota lida na lei do município, para quem não está no cadastro nacional ou tem regra que o cadastro não mostra. */
interface Lei {
  uf: string;
  nome: string;
  aliquota: number;
  norma: string;
  url: string;
  lida_em: string;
  nota?: string;
}
const { arquivo, codigo, cadastro, leis } = issJson as unknown as {
  arquivo: string;
  codigo: string;
  /** Por estado: nome, alíquota em por cento e início da vigência. Alíquota nula é município sem informação. */
  cadastro: Record<string, [nome: string, aliquota: number | null, desde?: string][]>;
  leis: Lei[];
};
export const ARQUIVO = arquivo;
export const CODIGO = codigo;

export interface Municipio {
  id: string;
  uf: string;
  nome: string;
  /** Em por cento. Nula quando a prefeitura está fora do cadastro e a lei dela ainda não foi lida. */
  aliquota: number | null;
  desde?: string;
  lei?: Lei;
  busca: string;
}
const chave = (uf: string, nome: string) => `${uf.toLowerCase()}-${semAcento(nome).replace(/[^a-z0-9]+/g, '-')}`;
const porLei = new Map(leis.map((l) => [chave(l.uf, l.nome), l]));

export const MUNICIPIOS: Municipio[] = Object.entries(cadastro)
  .flatMap(([uf, lista]) =>
    lista.map(([nome, aliquota, desde]) => {
      const id = chave(uf, nome);
      const lei = porLei.get(id);
      return { id, uf, nome, aliquota: lei?.aliquota ?? aliquota, ...(!lei && desde && { desde }), ...(lei && { lei }), busca: semAcento(nome) };
    }),
  )
  .sort((a, b) => a.busca.localeCompare(b.busca) || a.uf.localeCompare(b.uf));
const CAPITAIS = new Set(
  'ac-rio-branco al-maceio am-manaus ap-macapa ba-salvador ce-fortaleza df-brasilia es-vitoria go-goiania ma-sao-luis mg-belo-horizonte ms-campo-grande mt-cuiaba pa-belem pb-joao-pessoa pe-recife pi-teresina pr-curitiba rj-rio-de-janeiro rn-natal ro-porto-velho rr-boa-vista rs-porto-alegre sc-florianopolis se-aracaju sp-sao-paulo to-palmas'.split(' '),
);
export const ehCapital = ({ id }: Municipio) => CAPITAIS.has(id);
export const UFS = Object.keys(cadastro).sort();
export const municipioDe = (id?: string) => MUNICIPIOS.find((m) => m.id === id);

export type FaixaIss = 'todas' | '2' | 'meio' | '5' | 'sem';
export const FAIXAS_ISS: [FaixaIss, string][] = [['todas', 'Todas'], ['2', '2%'], ['meio', 'Entre 2% e 5%'], ['5', '5%'], ['sem', 'Fora do cadastro']];
export const faixaDe = ({ aliquota: a }: Municipio): FaixaIss => (a === null ? 'sem' : a === 2 ? '2' : a === 5 ? '5' : 'meio');

/** As capitais vêm primeiro. Na busca, quem começa com o texto digitado passa à frente. */
export function procurar(texto: string, uf: string, faixa: FaixaIss): Municipio[] {
  const alvo = semAcento(texto.trim());
  const peso = (m: Municipio) => (alvo && !m.busca.startsWith(alvo) ? 2 : 0) + (ehCapital(m) ? 0 : 1);
  return MUNICIPIOS.filter((m) => (!uf || m.uf === uf) && (faixa === 'todas' || faixaDe(m) === faixa) && m.busca.includes(alvo)).sort((a, b) => peso(a) - peso(b));
}

/** A alíquota do município ano a ano, com a redução da LC 116. */
export const issPorAno = (aliquota: number) => ANOS.map((ano) => ({ ano, aliquota: r2(aliquota * fracaoIss(ano) * 100) / 100 }));

export const contar = (faixa: FaixaIss) => MUNICIPIOS.filter((m) => faixaDe(m) === faixa).length;
