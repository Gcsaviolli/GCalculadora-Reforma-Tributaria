import quemCreditaJson from '@regras/quem_credita.json';
import { calcularSeguradora, creditoDeCompras } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularNota, simplesNacional, type Modo } from '../motor/corretor';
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

/** Tributo destacado na nota do corretor, que o segurado do regime regular credita. Em "dentro", a comissão já é o total da nota. */
export function creditoDaCorretagem(comissao: number, corretor: Fornecedor, modo: Modo = 'fora') {
  if (comissao <= 0) return 0;
  if (corretor === 'simples') return r2(comissao * FATIA_DO_DAS);
  const { cbs, ibs } = calcularNota({ comissao, regime: 'presumido', modo });
  return r2(cbs + ibs);
}

/** Crédito de quem compra um serviço ou produto comum. O valor pago já inclui o tributo. */
export const creditoDaCompra = (pago: number, fornecedor: Fornecedor) => (fornecedor === 'simples' ? r2(pago * FATIA_DO_DAS) : creditoDeCompras({ compras_pagas: pago, fracao_regular: 1 }).total);

export interface Contrato {
  premio: number;
  comissao: number;
  resseguro?: number;
  indenizacao?: number;
}
/** O mesmo contrato visto por quem não toma crédito e por quem toma. O prêmio é o total pago na regra nova, com o tributo dentro. */
export function contratoPara(credita: boolean, { premio, comissao, resseguro = 0, indenizacao = 0 }: Contrato, corretor: Fornecedor = 'regular') {
  const x = calcularSeguradora({
    premios_recebidos: premio,
    parte_com_credito: credita ? 1 : 0,
    comissoes: comissao,
    resseguro_cedido: resseguro,
    sinistros_sem_credito: credita ? 0 : indenizacao,
    sinistros_com_credito: credita ? indenizacao : 0,
  });
  const { margem, base_cbs: base } = credita ? x.com_credito : x.sem_credito;
  const corretagem = creditoDaCorretagem(comissao, corretor);
  return { hoje: x.hoje, margem, base, tributo: x.tributo, corretagem, volta: credita ? r2(x.tributo + corretagem) : 0 };
}
