import noticiasJson from '@dados/noticias.json';
import type { Fonte, Grau, Vertical } from './catalogos';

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
  selo: string;
}
export const NOTICIAS = noticiasJson as unknown as {
  edicao: number;
  atualizado_em: string;
  proximas_datas: { data: string | null; rotulo: string; titulo: string; url: string; verticais: Vertical[] }[];
  itens: Noticia[];
};
