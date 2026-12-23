import impactosJson from '@regras/impactos.json';
import type { Fonte, Grau, Vertical } from './catalogos';

export interface Impacto {
  id: string;
  vertical: Vertical;
  grupo: string;
  titulo: string;
  subtitulo: string;
  alcance: string;
  filtro: string[];
  graus: Grau[];
  situacao: string[];
  o_que_muda: string;
  efeito: string;
  grau_efeito: Grau[];
  fontes: Fonte[];
}
export const IMPACTOS = impactosJson as unknown as Impacto[];
