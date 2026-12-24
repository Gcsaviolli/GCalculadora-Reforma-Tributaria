import historiaJson from '@dados/historia.json';
import noticiasJson from '@dados/noticias.json';
import type { Fonte, Grau, Vertical } from './catalogos';
import type { PublicoId } from './publicos';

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

/** A sequência que liga as publicações aos exemplos. */
export const HISTORIA = historiaJson as unknown as {
  titulo: string;
  texto: string;
  normas: string[];
  noticias: string[];
  /** Áreas a que o passo interessa. */
  publicos: PublicoId[];
  exemplo: [frente: 'seguradora' | 'resseguradora' | 'previdencia' | 'corretor', id: string] | null;
  tela?: string;
  chamada?: string;
}[];
