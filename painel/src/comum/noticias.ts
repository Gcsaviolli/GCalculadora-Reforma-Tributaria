import historiaJson from '@dados/historia.json';
import noticiasJson from '@dados/noticias.json';
import type { Fonte, Grau, Vertical } from './catalogos';
import type { PublicoId } from './publicos';
import { diasAte } from './formato';
import type { FrenteId } from './rotas';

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

/** A sequência que liga as publicações aos exemplos. */
export const HISTORIA = historiaJson as unknown as {
  titulo: string;
  texto: string;
  normas: string[];
  noticias: string[];
  /** Áreas a que o passo interessa. */
  publicos: PublicoId[];
  exemplo: [frente: 'seguradora' | 'resseguradora' | 'corretor', id: string] | null;
  tela?: string;
  chamada?: string;
}[];
