import fundamentosJson from '@regras/fundamentos.json';
import grausJson from '@regras/graus.json';
import guiasJson from '@regras/guias.json';
import origensJson from '@regras/origens.json';
import ramosJson from '@dados/ramos.json';
import produtosJson from '@dados/produtos.json';
import { r2 } from '../motor/base';

export interface Fonte {
  nome: string;
  url: string;
}
export type Grau = keyof typeof grausJson;
export const GRAUS = grausJson as Record<Grau, { rotulo: string; selo: string; significado: string }>;

export type Vertical = 'corretores' | 'seguradoras' | 'resseguradoras' | 'previdencia_eapc' | 'capitalizacao';

export interface Fundamento {
  id: string;
  titulo: string;
  grau: Grau;
  selo: string;
  verticais: Vertical[];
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

export type OrigemId = keyof typeof origensJson;
export const ORIGENS = origensJson as Record<OrigemId, { grau: Grau; texto: string }[]>;

export const CENARIOS = { base: 'Caso-base', sinistro_menor: 'Sinistro 20% menor', sinistro_maior: 'Sinistro 20% maior', comissao_menor: 'Comissão 20% menor', comissao_maior: 'Comissão 20% maior' } as const;
export type Cenario = keyof typeof CENARIOS;
export interface Ramo {
  codigo: string;
  nome: string;
  familia: string;
  iof: number;
  publico: 'pf' | 'pj' | 'ambos';
  premio_milhoes: number;
  sinal: 'cai' | 'sobe' | 'depende';
  /** Sinistro, comissão, cessão, recuperação e provisão média, em fração do prêmio, em cinco cenários inventados. */
  cenarios: Record<Cenario, number[]>;
}
export const RAMOS = ramosJson.ramos as unknown as Ramo[];
export const FAMILIAS = [...new Set(RAMOS.map((r) => r.familia))];
export function ramo(codigo: string): Ramo {
  const r = RAMOS.find((x) => x.codigo === codigo);
  if (!r) throw new Error(`Ramo ${codigo} não está em dados/ramos.json`);
  return r;
}
export const PRODUTOS = produtosJson.produtos;
export function produto(codigo: string) {
  const p = PRODUTOS.find((x) => x.ramo === codigo);
  if (!p) throw new Error(`Ramo ${codigo} não está em dados/produtos.json`);
  return p;
}
/** Comissão da apólice de exemplo deste ramo. */
export const comissaoDaApolice = (codigo: string) => r2(produto(codigo).premio * ramo(codigo).cenarios.base[1]);
