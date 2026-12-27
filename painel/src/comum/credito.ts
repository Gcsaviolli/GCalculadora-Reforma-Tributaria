import quemCreditaJson from '@regras/quem_credita.json';
import { calcularSeguradora, creditoDeCompras } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularCorretor, simplesNacional, type Modo } from '../motor/corretor';
import { ALIQUOTAS } from '../motor/regras';

export type Resposta = 'sim' | 'nao' | 'depende';
export type Repasse = 'cheio' | 'parte' | 'nao' | 'depende' | 'nao_se_aplica';
export interface Perfil {
  id: string;
  grupo: string;
  nome: string;
  exemplo: string;
  credita: Resposta;
  novidade?: string;
  resumo: string;
  compras: string;
  seguro: string;
  repassa: { tipo: Repasse; texto: string };
  cuidado: string;
  regras: string[];
  tela?: string;
}
export const { condicoes: CONDICOES, grupos: GRUPOS, perfis: PERFIS } = quemCreditaJson as unknown as {
  condicoes: { titulo: string; texto: string; regra: string }[];
  grupos: { id: string; nome: string }[];
  perfis: Perfil[];
};

export type Fornecedor = 'regular' | 'simples';
/** Parte de IBS e CBS no DAS de um prestador do Anexo III, com a receita estimada em regras/aliquotas.json. */
export const FATIA_DO_DAS = simplesNacional({ receita_anual: ALIQUOTAS.estimativas.receita_anual_corretora_simples, ano: 2027 })!.aliquota_ibs_cbs;

/** Tributo que o corretor paga sobre a comissão, e que o segurado do regime regular credita. Em "dentro", a comissão já é o total da nota. */
export const creditoDaCorretagem = (comissao: number, corretor: Fornecedor, modo: Modo = 'fora') =>
  comissao <= 0 ? 0 : corretor === 'simples' ? r2(comissao * FATIA_DO_DAS) : calcularCorretor({ comissao, regime: 'presumido', modo })!.credito_cliente;

/** Crédito de quem compra um serviço ou produto comum. O valor pago já inclui o tributo. */
export const creditoDaCompra = (pago: number, fornecedor: Fornecedor) => (fornecedor === 'simples' ? r2(pago * FATIA_DO_DAS) : creditoDeCompras({ compras_pagas: pago, fracao_regular: 1 }).total);

export interface Contrato {
  premio: number;
  comissao: number;
  resseguro?: number;
  indenizacao?: number;
}
/** O mesmo contrato visto por quem não toma crédito e por quem toma. */
export function contratoPara(credita: boolean, { premio, comissao, resseguro = 0, indenizacao = 0 }: Contrato, corretor: Fornecedor = 'regular') {
  const x = calcularSeguradora({ premios: premio, comissoes: comissao, resseguro_cedido: resseguro, sinistros_sem_credito: credita ? 0 : indenizacao, sinistros_com_credito: credita ? indenizacao : 0 });
  const corretagem = creditoDaCorretagem(comissao, corretor);
  return {
    hoje: x.hoje,
    iof: x.iof_hoje,
    pisCofins: x.pis_cofins_hoje,
    base: x.base,
    tributo: x.tributo,
    corretagem,
    volta: credita ? r2(x.tributo + corretagem) : 0,
  };
}
