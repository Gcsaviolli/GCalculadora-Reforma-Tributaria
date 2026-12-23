import exemplosJson from '@dados/exemplos.json';
import { calcularCapitalizacao, calcularPrevidencia, calcularResseguradora, type ModalidadePrevidencia, type TipoResseguradora } from '../motor/apuracao';

interface Identificado {
  id: string;
  nome: string;
  contexto: string;
}
export interface ExemploResseguro extends Identificado {
  tipo: TipoResseguradora;
  premios_aceitos: number;
  retrocessao: number;
  sinistros: number;
  comissoes: number;
  compras_pagas: number;
}
export interface ExemploPrevidencia extends Identificado {
  modalidade: ModalidadePrevidencia;
  contribuicoes: number;
  fracao_provisao: number;
  encargo_fundo: number;
  reversao_retida: number;
  beneficios_risco: number;
  restituicoes: number;
  intermediacao: number;
  compras_pagas: number;
}
export interface ExemploCapitalizacao extends Identificado {
  arrecadacao: number;
  cota_capitalizacao: number;
  cota_sorteio: number;
  prescricao_penalidades: number;
  reversao_retida: number;
  cancelamentos: number;
  intermediacao: number;
  compras_pagas: number;
  cliente_com_credito: boolean;
}

export const RESSEGUROS = exemplosJson.resseguradoras as ExemploResseguro[];
export const PLANOS = exemplosJson.previdencia_eapc as ExemploPrevidencia[];
export const TITULOS = exemplosJson.capitalizacao as ExemploCapitalizacao[];

/** Uma linha da tabela que põe os produtos lado a lado. */
export interface LinhaProduto extends Identificado {
  entrada: number;
  hoje: number;
  tributo: number;
  credito: number;
  diferenca: number;
}

const linha = ({ id, nome, contexto }: Identificado, entrada: number, x: { hoje: number; tributo: number; credito_compras: number; diferenca: number }): LinhaProduto => ({ id, nome, contexto, entrada, hoje: x.hoje, tributo: x.tributo, credito: x.credito_compras, diferenca: x.diferenca });

export const linhasDeResseguro = () => RESSEGUROS.map((e) => linha(e, e.premios_aceitos, calcularResseguradora(e)));
export const linhasDePrevidencia = () => PLANOS.map((e) => linha(e, e.contribuicoes, calcularPrevidencia(e)));
export const linhasDeCapitalizacao = () => TITULOS.map((e) => linha(e, e.arrecadacao, calcularCapitalizacao(e)));
