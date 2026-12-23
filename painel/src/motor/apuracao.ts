import previdenciaRegras from '@regras/verticais/previdencia_eapc.json';
import resseguroRegras from '@regras/verticais/resseguradoras.json';
import { diario, lancamento, r2, type Lancamento } from './base';
import { ALIQUOTAS, aliquotaFinanceira } from './regras';

export const TIPOS_RESSEGURADORA = resseguroRegras.parametros.tipos;
export const MODALIDADES_PREVIDENCIA = previdenciaRegras.parametros.modalidades;
export type TipoResseguradora = keyof typeof TIPOS_RESSEGURADORA;
export type ModalidadePrevidencia = keyof typeof MODALIDADES_PREVIDENCIA;

interface CreditoCompras {
  cbs: number;
  ibs: number;
  total: number;
}

/** Tributo contido nas compras, à alíquota geral. O valor pago já inclui IBS e CBS. */
export function creditoDeCompras({ compras_pagas, fracao_regular }: { compras_pagas: number; fracao_regular: number }): CreditoCompras {
  const g = ALIQUOTAS.aliquota_geral;
  const pago = compras_pagas * fracao_regular;
  const total = r2((pago * g.total) / (1 + g.total));
  const ibs = r2((pago * g.ibs) / (1 + g.total));
  return { cbs: r2(total - ibs), ibs, total };
}

export interface Apuracao {
  receitas: number;
  deducoes: number;
  margem: number;
  base: number;
  base_negativa_a_transportar: number;
  tributo: number;
  cbs: number | null;
  ibs: number | null;
  credito_compras: number;
  credito_usado: number;
  a_recolher: number;
  saldo_credor: number;
}

/** Base, tributo e compensação. CBS só abate CBS e IBS só abate IBS quando a divisão é conhecida. */
function apurar(receitas: number, deducoes: number, ano: number, credito: CreditoCompras, baseNegativa = 0): Apuracao {
  const a = aliquotaFinanceira(ano);
  const margem = r2(receitas - deducoes - baseNegativa);
  const base = Math.max(0, margem);
  const tributo = r2(base * a.total);
  let cbs: number | null = null;
  let ibs: number | null = null;
  let usado = Math.min(tributo, credito.total);
  if (a.ibs !== null) {
    ibs = r2(base * a.ibs);
    cbs = r2(tributo - ibs);
    usado = r2(Math.min(cbs, credito.cbs) + Math.min(ibs, credito.ibs));
  }
  return {
    receitas: r2(receitas),
    deducoes: r2(deducoes),
    margem,
    base,
    base_negativa_a_transportar: r2(Math.max(0, -margem)),
    tributo,
    cbs,
    ibs,
    credito_compras: credito.total,
    credito_usado: usado,
    a_recolher: r2(tributo - usado),
    saldo_credor: r2(credito.total - usado),
  };
}

/** Compras, compensação e recolhimento, iguais nas quatro entidades. */
const fechamento = (a: Apuracao, compras: number): Lancamento[] => [
  lancamento('Compras do mês', 'O tributo da nota vira direito e não entra na despesa.', [['despesas', r2(compras - a.credito_compras)], ['recuperar', a.credito_compras]], [['bancos', compras]]),
  lancamento('Compensação', 'Crédito abate o débito do mesmo tributo.', [['recolher', a.credito_usado]], [['recuperar', a.credito_usado]]),
  lancamento('Recolhimento', 'No mês seguinte.', [['recolher', a.a_recolher]], [['bancos', a.a_recolher]]),
];

function comparar(a: Apuracao, hoje: number, denominador: number) {
  const efeito_liquido = r2(a.tributo - a.credito_compras);
  return { hoje, efeito_liquido, diferenca: r2(efeito_liquido - hoje), percentual: denominador > 0 ? a.tributo / denominador : 0 };
}

export interface EntradaSeguradora {
  premios: number;
  sinistros_sem_credito: number;
  sinistros_com_credito?: number;
  salvados?: number;
  comissoes?: number;
  restituicoes?: number;
  cosseguro_cedido?: number;
  resseguro_cedido?: number;
  recuperacao_resseguro?: number;
  rendimento_reservas?: number;
  fracao_sem_credito?: number;
  base_negativa_anterior?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  iof?: number;
  ano?: number;
}

/** Art. 223 da LC 214. Um mês da companhia, pelo caixa. */
export function calcularSeguradora(e: EntradaSeguradora) {
  const { premios, sinistros_sem_credito, sinistros_com_credito = 0, salvados = 0, comissoes = 0, restituicoes = 0, cosseguro_cedido = 0, resseguro_cedido = 0, recuperacao_resseguro = 0, rendimento_reservas = 0, fracao_sem_credito = 1, base_negativa_anterior = 0, compras_pagas = 0, fracao_regular = 0.8, iof = 0.0738, ano = 2027 } = e;
  const rendimento_tributavel = r2(rendimento_reservas * fracao_sem_credito);
  const sinistro_dedutivel = r2(Math.max(0, sinistros_sem_credito - salvados));
  const deducoes = r2(sinistro_dedutivel + comissoes + restituicoes + cosseguro_cedido);
  const a = apurar(r2(premios + rendimento_tributavel), deducoes, ano, creditoDeCompras({ compras_pagas, fracao_regular }), base_negativa_anterior);
  const sinistros = r2(sinistros_sem_credito + sinistros_com_credito);
  const baseHoje = Math.max(0, premios - restituicoes - cosseguro_cedido - resseguro_cedido - Math.max(0, sinistros - salvados - recuperacao_resseguro));
  const pis_cofins_hoje = r2(baseHoje * ALIQUOTAS.regra_atual.pis_cofins_companhia);
  const iof_hoje = r2(Math.max(0, premios - restituicoes) * iof);
  const lancamentos = diario([
    lancamento('Prêmios recebidos', 'O tributo entra junto e fica no passivo.', [['bancos', r2(premios + a.tributo)]], [['premios', premios], ['recolher', a.tributo]]),
    lancamento('Rendimento das reservas', 'Receita financeira. Só parte dela entra na base.', [['bancos', rendimento_reservas]], [['financeiro', rendimento_reservas]]),
    lancamento('Sinistros pagos', 'Todos passam pelo resultado. Só deduz o de quem não toma crédito.', [['sinistros', sinistros]], [['bancos', sinistros]]),
    lancamento('Salvados vendidos', 'Reduz o sinistro.', [['bancos', salvados]], [['sinistros', salvados]]),
    lancamento('Comissões pagas', 'Com nota do corretor.', [['comissoes', comissoes]], [['bancos', comissoes]]),
    lancamento('Prêmios restituídos', 'Cancelamento devolve prêmio.', [['premios', restituicoes]], [['bancos', restituicoes]]),
    lancamento('Cosseguro cedido', 'Parte da outra companhia.', [['cedido', cosseguro_cedido]], [['bancos', cosseguro_cedido]]),
    lancamento('Resseguro, líquido', 'Não deduz da base nova.', [['cedido', resseguro_cedido], ['bancos', recuperacao_resseguro]], [['bancos', resseguro_cedido], ['sinistros', recuperacao_resseguro]]),
    ...fechamento(a, compras_pagas),
  ]);
  return { ...a, rendimento_tributavel, sinistro_dedutivel, iof_hoje, pis_cofins_hoje, ...comparar(a, r2(iof_hoje + pis_cofins_hoje), premios), lancamentos };
}

export interface EntradaResseguradora {
  premios_aceitos: number;
  retrocessao?: number;
  sinistros?: number;
  comissoes?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  tipo?: TipoResseguradora;
}

/** Art. 223, § 4º: alíquota zero. Art. 52: o crédito das compras é mantido. */
export function calcularResseguradora({ premios_aceitos, retrocessao = 0, sinistros = 0, comissoes = 0, compras_pagas = 0, fracao_regular = 0.8, tipo = 'local' }: EntradaResseguradora) {
  const cfg = TIPOS_RESSEGURADORA[tipo];
  const credito = cfg.credito_no_pais ? creditoDeCompras({ compras_pagas, fracao_regular }).total : 0;
  const premio_retido = r2(Math.max(0, premios_aceitos - retrocessao));
  const hoje = r2(Math.max(0, premio_retido - sinistros) * cfg.pis_cofins);
  const lancamentos = diario([
    lancamento('Prêmios aceitos', 'Alíquota zero, sem tributo destacado.', [['bancos', premios_aceitos]], [['premios', premios_aceitos]]),
    lancamento('Retrocessão', 'Também com alíquota zero.', [['cedido', retrocessao]], [['bancos', retrocessao]]),
    lancamento('Sinistros pagos', 'Parte da resseguradora.', [['sinistros', sinistros]], [['bancos', sinistros]]),
    lancamento('Comissões pagas às cedentes', 'Integra o contrato de resseguro.', [['comissoes', comissoes]], [['bancos', comissoes]]),
    lancamento('Compras do mês', 'O crédito fica como direito até a devolução.', [['despesas', r2(compras_pagas - credito)], ['recuperar', credito]], [['bancos', compras_pagas]]),
  ]);
  return {
    premio_retido,
    resultado_tecnico: r2(premio_retido - sinistros - comissoes),
    tributo: 0,
    a_recolher: 0,
    credito_compras: credito,
    saldo_credor: credito,
    hoje,
    efeito_liquido: r2(-credito),
    diferenca: r2(-credito - hoje),
    lancamentos,
  };
}

export interface EntradaPrevidencia {
  contribuicoes: number;
  fracao_provisao?: number;
  encargo_fundo?: number;
  reversao_retida?: number;
  beneficios_risco?: number;
  restituicoes?: number;
  intermediacao?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  modalidade?: ModalidadePrevidencia;
  ano?: number;
}

/** Art. 224 da LC 214. O benefício de risco só deduz em previdência complementar. */
export function calcularPrevidencia({ contribuicoes, fracao_provisao = 0.98, encargo_fundo = 0, reversao_retida = 0, beneficios_risco = 0, restituicoes = 0, intermediacao = 0, compras_pagas = 0, fracao_regular = 0.8, modalidade = 'vgbl', ano = 2027 }: EntradaPrevidencia) {
  const provisao = r2(contribuicoes * fracao_provisao);
  const beneficio_dedutivel = modalidade === 'vgbl' ? 0 : r2(beneficios_risco);
  const receitas = r2(contribuicoes + encargo_fundo + reversao_retida);
  const a = apurar(receitas, r2(provisao + beneficio_dedutivel + restituicoes + intermediacao), ano, creditoDeCompras({ compras_pagas, fracao_regular }));
  const hoje = r2(Math.max(0, receitas - provisao - restituicoes) * ALIQUOTAS.regra_atual.pis_cofins_companhia);
  const lancamentos = diario([
    lancamento('Contribuições recebidas', 'O tributo entra junto e fica no passivo.', [['bancos', r2(contribuicoes + a.tributo)]], [['contribuicoes', contribuicoes], ['recolher', a.tributo]]),
    lancamento('Constituição de provisão', 'Reserva do participante, fora da base.', [['provisoes_resultado', provisao]], [['provisoes', provisao]]),
    lancamento('Encargo do fundo', 'Taxa retida pela entidade.', [['bancos', encargo_fundo]], [['encargos', encargo_fundo]]),
    lancamento('Reversão retida', 'Receita própria, dentro da base.', [['provisoes', reversao_retida]], [['reversao', reversao_retida]]),
    lancamento('Benefícios de risco pagos', 'Pecúlio, pensão e invalidez.', [['beneficios', beneficios_risco]], [['bancos', beneficios_risco]]),
    lancamento('Restituições', 'Valor devolvido que já tinha entrado como receita.', [['contribuicoes', restituicoes]], [['bancos', restituicoes]]),
    lancamento('Intermediação paga', 'Com nota do intermediário.', [['comissoes', intermediacao]], [['bancos', intermediacao]]),
    ...fechamento(a, compras_pagas),
  ]);
  return { ...a, provisao, beneficio_dedutivel, credito_cliente: 0, ...comparar(a, hoje, contribuicoes), lancamentos };
}

export interface EntradaCapitalizacao {
  arrecadacao: number;
  cota_capitalizacao?: number;
  cota_sorteio?: number;
  prescricao_penalidades?: number;
  reversao_retida?: number;
  cancelamentos?: number;
  intermediacao?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  cliente_com_credito?: boolean;
  ano?: number;
}

/** Art. 225 da LC 214. */
export function calcularCapitalizacao({ arrecadacao, cota_capitalizacao = 0.85, cota_sorteio = 0.05, prescricao_penalidades = 0, reversao_retida = 0, cancelamentos = 0, intermediacao = 0, compras_pagas = 0, fracao_regular = 0.8, cliente_com_credito = false, ano = 2027 }: EntradaCapitalizacao) {
  if (cota_capitalizacao < 0 || cota_sorteio < 0 || cota_capitalizacao + cota_sorteio > 1 + 1e-9) throw new Error('As cotas não podem ser negativas nem passar de 100%');
  const resgate = r2(arrecadacao * cota_capitalizacao);
  const sorteio = r2(arrecadacao * cota_sorteio);
  const provisao = r2(resgate + sorteio);
  const proprias = r2(prescricao_penalidades + reversao_retida);
  const receitas = r2(arrecadacao + proprias);
  const a = apurar(receitas, r2(provisao + cancelamentos + intermediacao), ano, creditoDeCompras({ compras_pagas, fracao_regular }));
  const hoje = r2(Math.max(0, receitas - provisao - cancelamentos) * ALIQUOTAS.regra_atual.pis_cofins_companhia);
  const lancamentos = diario([
    lancamento('Arrecadação', 'O tributo entra junto e fica no passivo.', [['bancos', r2(arrecadacao + a.tributo)]], [['contribuicoes', arrecadacao], ['recolher', a.tributo]]),
    lancamento('Provisões de resgate e de sorteio', 'Fora da base.', [['provisoes_resultado', provisao]], [['provisoes', provisao]]),
    lancamento('Prescrição, penalidade e reversão', 'Receita própria, dentro da base.', [['provisoes', proprias]], [['reversao', proprias]]),
    lancamento('Cancelamentos', 'Valor devolvido que já tinha entrado como receita.', [['contribuicoes', cancelamentos]], [['bancos', cancelamentos]]),
    lancamento('Intermediação paga', 'Com nota do intermediário.', [['comissoes', intermediacao]], [['bancos', intermediacao]]),
    ...fechamento(a, compras_pagas),
  ]);
  return { ...a, resgate, sorteio, provisao, credito_cliente: cliente_com_credito ? a.tributo : 0, ...comparar(a, hoje, arrecadacao), lancamentos };
}
