import fundamentosJson from '@regras/fundamentos.json';
import grausJson from '@regras/graus.json';
import guiasJson from '@regras/guias.json';
import normasJson from '@regras/normas.json';

export interface Fonte {
  nome: string;
  url: string;
}
export type Grau = keyof typeof grausJson;
export const GRAUS = grausJson as Record<Grau, { rotulo: string; selo: string; significado: string }>;

export type Vertical = 'corretores' | 'seguradoras' | 'resseguradoras' | 'previdencia_eapc';

export interface Fundamento {
  id: string;
  titulo: string;
  grau: Grau;
  selo: string;
  verticais: Vertical[];
  /** Identificadores em regras/normas.json, da mais importante para a menos. */
  normas: string[];
  explicacao: string;
  codigo_oficial: string | null;
  fontes: Fonte[];
}
export const FUNDAMENTOS = fundamentosJson as Fundamento[];
const porId = new Map(FUNDAMENTOS.map((f) => [f.id, f]));
export function fundamento(id: string): Fundamento {
  const f = porId.get(id);
  if (!f) throw new Error(`Fundamento ${id} não está em regras/fundamentos.json`);
  return f;
}

export interface CampoGuia {
  titulo: string;
  o_que_e: string;
  como_decidir: string;
  valor_inicial: string;
  graus: Grau[];
  fontes: Fonte[];
}
export type GuiaId = keyof typeof guiasJson;
export const GUIAS = guiasJson as unknown as Record<GuiaId, { titulo: string; campos: CampoGuia[] }>;

export type TipoNorma = 'lei' | 'julgado' | 'orientacao' | 'setor' | 'hoje';
export interface Norma {
  id: string;
  nome: string;
  tipo: TipoNorma;
  situacao: string;
  quando?: string;
  define: string;
  url: string;
}
export const NORMAS = normasJson as Norma[];
const normaPorId = new Map(NORMAS.map((n) => [n.id, n]));
export function norma(id: string): Norma {
  const n = normaPorId.get(id);
  if (!n) throw new Error(`Norma ${id} não está em regras/normas.json`);
  return n;
}
/** Normas citadas por uma lista de regras, sem repetir. */
export const normasDe = (regras: string[]) => [...new Set(regras.flatMap((r) => fundamento(r).normas))].map(norma);
