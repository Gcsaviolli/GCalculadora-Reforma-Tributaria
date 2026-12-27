import historiaJson from '@dados/historia.json';
import noticiasJson from '@dados/noticias.json';
import type { Fonte, Grau, Vertical } from './catalogos';
import { diasAte } from './formato';
import type { Compromisso } from './levar';
import { FRENTES_DO_MERCADO, LINKS, type FrenteId } from './rotas';

export interface Noticia {
  id: string;
  data: string;
  data_texto?: string;
  fonte_nome: string;
  titulo: string;
  resumo: string;
  url: string;
  fontes?: Fonte[];
  grau?: Grau;
  grupo?: string;
  verticais: Vertical[];
  situacao?: string;
  efeito_pagina?: string;
  aba?: string | null;
  /** Identificadores em regras/normas.json. */
  normas?: string[];
  selo: string;
}
export const NOTICIAS = noticiasJson as unknown as {
  edicao: number;
  atualizado_em: string;
  proximas_datas: { data: string | null; rotulo: string; titulo: string; url: string; verticais: Vertical[] }[];
  itens: Noticia[];
};

/** Nome da frente nas publicações e nas regras. */
export const VERTICAL: Record<FrenteId, Vertical> = { seguradora: 'seguradoras', resseguradora: 'resseguradoras', corretora: 'corretores' };
/** Datas que ainda não passaram, da frente pedida ou de todas. A que não tem dia marcado continua na lista. */
export const proximasDatas = (frente?: FrenteId) =>
  NOTICIAS.proximas_datas
    .filter((d) => (!d.data || diasAte(d.data) >= 0) && (!frente || d.verticais.includes(VERTICAL[frente])))
    .sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));
/** As frentes como a tela escreve: "Seguradora e Corretora". */
export function nomesDasFrentes(verticais: readonly string[]): string {
  const nomes = FRENTES_DO_MERCADO.filter(([f]) => verticais.includes(VERTICAL[f])).map(([, nome]) => nome);
  return nomes.length === FRENTES_DO_MERCADO.length ? 'Todos' : nomes.join(' e ');
}
/** As próximas datas com dia marcado, para a agenda. */
export const agendaDasDatas = (): Compromisso[] =>
  proximasDatas().flatMap((d) => (d.data ? [{ id: `prazo-${d.data}-${d.titulo.length}`, data: d.data, titulo: d.titulo, texto: `${d.rotulo}. ${nomesDasFrentes(d.verticais)}.\n${d.url}\n${LINKS.pagina}` }] : []));

/** Os sete passos da Visão geral. Cada um liga publicação, norma, regra e a tela em que se vê na prática. */
export interface PassoDaHistoria {
  id: string;
  titulo: string;
  texto: string;
  regras: string[];
  /** Identificadores em regras/normas.json e em dados/noticias.json. */
  normas: string[];
  noticias: string[];
  tela: string;
  chamada: string;
}
export const HISTORIA = historiaJson as PassoDaHistoria[];
