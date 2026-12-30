// Espelho de motor/apuracao.py. ferramentas/conferir_paridade.py confere os dois.
import resseguroRegras from '@regras/verticais/resseguradoras.json';
import { diario, lancamento, r2, soma, tributo } from './base';
import { ALIQUOTAS, aliquotaFinanceira } from './regras';

export const TIPOS_RESSEGURADORA = resseguroRegras.parametros.tipos;
export type TipoResseguradora = keyof typeof TIPOS_RESSEGURADORA;

/** Crédito separado por tributo. CBS só abate CBS e IBS só abate IBS. */
export interface Credito {
  cbs: number;
  ibs: number;
  total: number;
}
export const SEM_CREDITO: Credito = { cbs: 0, ibs: 0, total: 0 };

/** Tributo contido nas compras, à alíquota geral. O valor pago já inclui IBS e CBS. */
export function creditoDeCompras({ compras_pagas, fracao_regular }: { compras_pagas: number; fracao_regular: number }): Credito {
  const g = ALIQUOTAS.aliquota_geral;
  const pago = compras_pagas * fracao_regular;
  const total = r2((pago * g.total) / (1 + g.total));
  const ibs = r2((pago * g.ibs) / (1 + g.total));
  return { cbs: r2(total - ibs), ibs, total };
}

export interface EntradaBase {
  receitas: number;
  deducoes: number;
  ano?: number;
  transicao?: number;
  aplicacoes?: number;
  negativa_ibs?: number;
  negativa_cbs?: number;
}

/**
 * Tabela 12 do Anexo I da DeRE, códigos de base 3010 e 3020, e Decreto 12.955, art. 274.
 * O valor recebido já traz o tributo, por isso a diferença é dividida por 1 mais as alíquotas. transicao é o prêmio que já pagou
 * PIS e Cofins e só paga IBS. Dedução maior que a receita vira base negativa, que só abate a base dos meses seguintes.
 */
export function fecharBase({ receitas, deducoes, ano = 2027, transicao = 0, aplicacoes = 0, negativa_ibs = 0, negativa_cbs = 0 }: EntradaBase) {
  const a = aliquotaFinanceira(ano);
  const { total, ibs } = a;
  if (transicao && ibs === null) throw new Error('Sem a divisão da alíquota não há como separar o prêmio que só paga IBS');
  const diferenca = receitas + transicao - deducoes;
  const naTransicao = receitas + transicao ? (diferenca * transicao) / (receitas + transicao) : 0;
  const bruta = diferenca - naTransicao + aplicacoes;
  const base_cbs = r2(bruta / (1 + total));
  const base_ibs = transicao ? r2(bruta / (1 + total) + naTransicao / (1 + ibs!)) : base_cbs;
  const usada_ibs = Math.min(Math.max(base_ibs, 0), negativa_ibs);
  const usada_cbs = Math.min(Math.max(base_cbs, 0), negativa_cbs);
  const apurada_ibs = r2(Math.max(base_ibs, 0) - usada_ibs);
  const apurada_cbs = r2(Math.max(base_cbs, 0) - usada_cbs);
  // Em 2027 e 2028 o IBS se divide ao meio entre o estado e o município.
  const cbs = ibs === null ? null : tributo(apurada_cbs, a.cbs!);
  const metade = ibs === null ? null : tributo(apurada_ibs, ibs / 2);
  return {
    receitas: r2(receitas),
    transicao: r2(transicao),
    aplicacoes: r2(aplicacoes),
    deducoes: r2(deducoes),
    margem: r2(diferenca + aplicacoes),
    base_ibs,
    base_cbs,
    usada_ibs,
    usada_cbs,
    apurada_ibs,
    apurada_cbs,
    cbs,
    ibs_estadual: metade,
    ibs_municipal: metade,
    tributo: cbs === null || metade === null ? tributo(apurada_cbs, total) : r2(cbs + 2 * metade),
    negativa_ibs: r2(negativa_ibs - usada_ibs + Math.max(-base_ibs, 0)),
    negativa_cbs: r2(negativa_cbs - usada_cbs + Math.max(-base_cbs, 0)),
  };
}
export type BaseFechada = ReturnType<typeof fecharBase>;

/**
 * Apuração assistida: o débito das bases contra o crédito das compras. CBS só abate CBS e IBS só abate IBS.
 * anterior é o crédito que sobrou do mês passado. O que sobra deste mês sai em "saldo", para o próximo.
 */
export function compensar(bases: BaseFechada[], credito: Credito, anterior: Credito = SEM_CREDITO) {
  const devido = r2(soma(bases.map((b) => b.tributo)));
  const tem: Credito = { cbs: r2(credito.cbs + anterior.cbs), ibs: r2(credito.ibs + anterior.ibs), total: r2(credito.total + anterior.total) };
  let cbs: number | null = null;
  let ibs: number | null = null;
  let usado: Credito;
  if (bases.some((b) => b.cbs === null)) {
    // De 2029 em diante a divisão da alíquota não saiu. Só o total faz sentido.
    tem.cbs = tem.ibs = 0;
    usado = { cbs: 0, ibs: 0, total: Math.min(devido, tem.total) };
  } else {
    cbs = r2(soma(bases.map((b) => b.cbs!)));
    ibs = r2(soma(bases.map((b) => b.ibs_estadual! + b.ibs_municipal!)));
    const [c, i] = [Math.min(cbs, tem.cbs), Math.min(ibs, tem.ibs)];
    usado = { cbs: c, ibs: i, total: r2(c + i) };
  }
  const saldo: Credito = { cbs: r2(tem.cbs - usado.cbs), ibs: r2(tem.ibs - usado.ibs), total: r2(tem.total - usado.total) };
  return {
    tributo: devido,
    cbs,
    ibs,
    credito_compras: credito.total,
    credito_usado: usado.total,
    a_recolher: r2(devido - usado.total),
    saldo,
    saldo_credor: saldo.total,
    liquido: r2(devido - credito.total),
  };
}
export type Compensacao = ReturnType<typeof compensar>;

/**
 * IN RFB 2.121, art. 736. Pela competência: prêmio emitido, sem a parcela que foi para a provisão e sem o cedido.
 * indenizacoes é o sinistro pago menos salvados, ressarcimentos e a parte do resseguro. Não foi localizada regra que leve mês negativo adiante.
 */
export function pisCofinsDoMes({ emitidos, aumento_ppng, indenizacoes, cedidos = 0 }: { emitidos: number; aumento_ppng: number; indenizacoes: number; cedidos?: number }) {
  const base = r2(Math.max(0, emitidos - aumento_ppng - cedidos - indenizacoes));
  return { emitidos: r2(emitidos), aumento_ppng: r2(aumento_ppng), cedidos: r2(cedidos), indenizacoes: r2(indenizacoes), base, tributo: tributo(base, ALIQUOTAS.regra_atual.pis_cofins_companhia) };
}
export type PisCofinsDoMes = ReturnType<typeof pisCofinsDoMes>;

export interface EntradaSeguradora {
  /** O total que entrou no banco, com o tributo dentro. */
  premios_recebidos: number;
  premios_emitidos?: number | null;
  aumento_ppng?: number;
  /** Fração do prêmio recebido que veio de segurado que toma crédito. */
  parte_com_credito?: number;
  sinistros_sem_credito?: number;
  sinistros_com_credito?: number;
  salvados?: number;
  comissoes?: number;
  restituicoes?: number;
  cosseguro_cedido?: number;
  resseguro_cedido?: number;
  recuperacao_resseguro?: number;
  rendimento_reservas?: number;
  base_negativa_anterior?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  ano?: number;
}

/**
 * Um mês da companhia nas duas regras: PIS e Cofins pela competência, IBS e CBS pelo caixa.
 * Comissão, devolução e cosseguro seguem a fração do prêmio com crédito, e o salvado é o de sinistro que reduz a base.
 */
export function calcularSeguradora(e: EntradaSeguradora) {
  const { premios_recebidos, premios_emitidos = null, aumento_ppng = 0, parte_com_credito = 0, sinistros_sem_credito = 0, sinistros_com_credito = 0, salvados = 0, comissoes = 0, restituicoes = 0, cosseguro_cedido = 0, resseguro_cedido = 0, recuperacao_resseguro = 0, rendimento_reservas = 0, base_negativa_anterior = 0, compras_pagas = 0, fracao_regular = 0.8, ano = 2027 } = e;
  if (!(parte_com_credito >= 0 && parte_com_credito <= 1)) throw new Error('A parte com crédito precisa ficar entre 0 e 1');
  const emitidos = premios_emitidos ?? premios_recebidos;
  const com = r2(premios_recebidos * parte_com_credito);
  const comuns = r2(comissoes + restituicoes + cosseguro_cedido);
  const comunsCom = r2(comuns * parte_com_credito);
  const rendimento = premios_recebidos ? r2(rendimento_reservas * (1 - parte_com_credito)) : 0;
  const com_credito = fecharBase({ receitas: com, deducoes: comunsCom, ano });
  const sem_credito = fecharBase({ receitas: r2(premios_recebidos - com + salvados), deducoes: r2(comuns - comunsCom + sinistros_sem_credito), ano, aplicacoes: rendimento, negativa_ibs: base_negativa_anterior, negativa_cbs: base_negativa_anterior });
  const a = compensar([sem_credito, com_credito], creditoDeCompras({ compras_pagas, fracao_regular }));
  const indenizacoes = r2(sinistros_sem_credito + sinistros_com_credito - salvados - recuperacao_resseguro);
  const hoje = pisCofinsDoMes({ emitidos: r2(emitidos - restituicoes), aumento_ppng, indenizacoes, cedidos: r2(cosseguro_cedido + resseguro_cedido) });
  return { sem_credito, com_credito, ...a, hoje, diferenca: r2(a.liquido - hoje.tributo) };
}
export type MesDaSeguradora = ReturnType<typeof calcularSeguradora>;

/** Lei 10.865, art. 7º, § 1º: PIS e Cofins de importação sobre 15% do prêmio cedido ao exterior. Paga quem cede. */
export function importacaoNoResseguro(premio: number): number {
  const regra = ALIQUOTAS.regra_atual;
  return tributo(r2(premio * regra.base_do_resseguro_no_exterior), regra.pis_cofins_importacao);
}

export interface EntradaResseguradora {
  premios_aceitos: number;
  retrocessao?: number;
  sinistros?: number;
  comissoes?: number;
  compras_pagas?: number;
  fracao_regular?: number;
  tipo?: TipoResseguradora;
  aumento_ppng?: number;
}

/**
 * Art. 223, § 4º: alíquota zero. Art. 52: o crédito das compras é mantido.
 * Hoje, como na seguradora, a parte do prêmio que foi para a provisão ainda não conta (IN RFB 2.121, art. 736, III).
 * importacao_hoje é o PIS e a Cofins de importação. Sai do caixa da cedente e não entra no resultado da resseguradora.
 */
export function calcularResseguradora({ premios_aceitos, retrocessao = 0, sinistros = 0, comissoes = 0, compras_pagas = 0, fracao_regular = 0.8, tipo = 'local', aumento_ppng = 0 }: EntradaResseguradora) {
  const cfg = TIPOS_RESSEGURADORA[tipo];
  const credito = cfg.credito_no_pais ? creditoDeCompras({ compras_pagas, fracao_regular }).total : 0;
  const premio_retido = r2(Math.max(0, premios_aceitos - retrocessao));
  const hoje = r2(Math.max(0, premio_retido - aumento_ppng - sinistros) * cfg.pis_cofins);
  const [guardado, voltou] = [Math.max(0, aumento_ppng), Math.max(0, -aumento_ppng)];
  const lancamentos = diario([
    lancamento('Prêmios aceitos', 'Alíquota zero, sem tributo destacado.', [['bancos', premios_aceitos]], [['premios', premios_aceitos]]),
    lancamento('Retrocessão', 'Também com alíquota zero.', [['cedido', retrocessao]], [['bancos', retrocessao]]),
    lancamento('Provisão de prêmios não ganhos', 'O risco que ainda vai correr.', [['variacao_ppng', guardado], ['ppng', voltou]], [['ppng', guardado], ['variacao_ppng', voltou]]),
    lancamento('Sinistros pagos', 'Parte da resseguradora.', [['sinistros', sinistros]], [['bancos', sinistros]]),
    lancamento('Comissões pagas às cedentes', 'Integra o contrato de resseguro.', [['comissoes', comissoes]], [['bancos', comissoes]]),
    lancamento('Compras do mês', 'O crédito fica como direito até a devolução.', [['despesas', r2(compras_pagas - credito)], ['recuperar', credito]], [['bancos', compras_pagas]]),
  ]);
  return {
    premio_retido,
    resultado_tecnico: r2(premio_retido - aumento_ppng - sinistros - comissoes),
    tributo: 0,
    a_recolher: 0,
    credito_compras: credito,
    saldo_credor: credito,
    hoje,
    importacao_hoje: cfg.cedente_importa ? importacaoNoResseguro(premios_aceitos) : 0,
    efeito_liquido: r2(-credito),
    diferenca: r2(-credito - hoje),
    lancamentos,
  };
}
