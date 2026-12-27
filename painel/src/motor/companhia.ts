// Espelho de motor/companhia.py. ferramentas/conferir_paridade.py confere os dois.
import { calcularSeguradora } from './apuracao';
import { r2, tributo as tributar } from './base';
import { aliquotaFinanceira } from './regras';

export type GrupoId = 'pf' | 'pj_sem_credito' | 'pj_com_credito';
const GRUPOS: [GrupoId, boolean][] = [['pf', false], ['pj_sem_credito', false], ['pj_com_credito', true]];

const soma = (lista: number[]) => lista.reduce((s, x) => s + x, 0);

/** Tributo com arredondamento simétrico para valores que reduzem a base. */
function comSinal(valor: number, aliquota: number): number {
  const t = tributar(Math.abs(valor), aliquota);
  return valor < 0 && t ? -t : t;
}

/** Divide o total pelos pesos. Os centavos que sobram ficam na maior parte. */
function repartir(total: number, pesos: number[]): number[] {
  const todos = soma(pesos);
  if (todos <= 0) throw new Error('Os pesos precisam somar mais que zero');
  const partes = pesos.map((p) => r2((total * p) / todos));
  const maior = pesos.indexOf(Math.max(...pesos));
  partes[maior] = r2(total - soma(partes.filter((_, i) => i !== maior)));
  return partes;
}

export interface FatoresDeCliente {
  participacao_pj?: number;
  pj_com_credito?: number;
  /** Indenização por real de prêmio do cliente PJ, comparada com a do PF. */
  indenizacao_pj?: number;
  comissao_pj?: number;
}
export interface EntradaCarteira extends FatoresDeCliente {
  premios: number;
  sinistros: number;
  comissoes: number;
  salvados?: number;
  rendimento_reservas?: number;
  iof?: number;
  ano?: number;
}

/** Divide a carteira entre pessoa física, PJ sem crédito e PJ com crédito. */
export function calcularCarteira({ premios, sinistros, comissoes, salvados = 0, rendimento_reservas = 0, participacao_pj = 0.35, pj_com_credito = 0.6, indenizacao_pj = 1, comissao_pj = 1, iof = 0.0738, ano = 2027 }: EntradaCarteira) {
  if (!(participacao_pj >= 0 && participacao_pj <= 1 && pj_com_credito >= 0 && pj_com_credito <= 1 && indenizacao_pj > 0 && comissao_pj > 0)) throw new Error('Fatores fora do intervalo');
  const partes = [1 - participacao_pj, participacao_pj * (1 - pj_com_credito), participacao_pj * pj_com_credito];
  const pesar = (f: number) => partes.map((p, i) => p * (i ? f : 1));
  const [risco, venda] = [pesar(indenizacao_pj), pesar(comissao_pj)];
  const colunas = [repartir(premios, partes), repartir(sinistros, risco), repartir(salvados, risco), repartir(comissoes, venda), repartir(rendimento_reservas, partes)];
  const aliquota = aliquotaFinanceira(ano).total;
  const grupos = GRUPOS.map(([grupo, credita], i) => {
    const [premio, sinistro, salvado, comissao, rendimento] = colunas.map((c) => c[i]);
    const sinistro_dedutivel = credita ? 0 : r2(sinistro - salvado);
    const base = r2(premio - comissao - sinistro_dedutivel + (credita ? 0 : rendimento));
    const tributo = comSinal(base, aliquota);
    const credito_concedido = credita ? Math.max(0, tributo) : 0;
    return { grupo, premio, sinistro, salvados: salvado, comissao, rendimento, sinistro_dedutivel, base, tributo, credito_concedido, custo_hoje: r2(premio + comSinal(premio, iof)), custo_novo: r2(premio + tributo - credito_concedido) };
  });
  return { grupos, credito_concedido: r2(soma(grupos.map((g) => g.credito_concedido))) };
}

const CONTAS = [
  'premios_emitidos', 'aumento_ppng', 'premios_a_receber', 'aumento_premios_a_receber', 'ppng', 'depositos', 'indenizacoes', 'assistencia_e_despesas', 'salvados_e_ressarcimentos', 'aumento_ibnr',
  'sinistros_a_pagar', 'ibnr', 'aumento_sinistros_a_pagar', 'salvados_em_estoque', 'comissoes', 'aumento_comissao_diferida', 'comissao_diferida', 'debitos_operacionais', 'resseguro_cedido',
  'recuperacao_resseguro', 'creditos_de_resseguro', 'pessoal', 'servicos_de_terceiros', 'instalacoes', 'publicidade', 'diversas', 'outras_operacionais', 'outros_tributos', 'imobilizado_e_intangivel',
  'contas_a_pagar', 'outros_debitos', 'outros_creditos', 'receitas_financeiras', 'despesas_financeiras', 'caixa', 'aplicacoes', 'participacoes', 'dividendos',
] as const;
export type Contas = Record<(typeof CONTAS)[number], number>;
/** Contas que acompanham o preço. A comissão é uma porcentagem do prêmio. */
const SEGUEM_O_PREMIO = ['premios_emitidos', 'aumento_ppng', 'aumento_premios_a_receber', 'comissoes', 'aumento_comissao_diferida'] as const;

/** Resultado do ano. Despesa aparece com sinal negativo. */
function demonstrar(c: Contas, tributos: number, compras: number, irEfetivo: number) {
  const d = {
    premios_ganhos: r2(c.premios_emitidos - c.aumento_ppng),
    sinistros: r2(c.salvados_e_ressarcimentos - c.indenizacoes - c.assistencia_e_despesas - c.aumento_ibnr),
    comissoes: r2(c.aumento_comissao_diferida - c.comissoes),
    resseguro: r2(c.recuperacao_resseguro - c.resseguro_cedido),
    outras_operacionais: -c.outras_operacionais,
    pessoal: -c.pessoal,
    compras: -compras,
    diversas: -c.diversas,
    tributos: -r2(c.outros_tributos + tributos),
    financeiro: r2(c.receitas_financeiras - c.despesas_financeiras),
  };
  const antes_do_ir = r2(soma(Object.values(d)));
  const ir = r2(Math.max(0, antes_do_ir - c.participacoes) * irEfetivo);
  return { ...d, antes_do_ir, participacoes: -c.participacoes, ir: -ir, lucro: r2(antes_do_ir - c.participacoes - ir) };
}

/** Saldos do início (0) ou do fim do ano (1). As aplicações recebem o caixa do ano. */
function balancoDe(c: Contas, fim: 0 | 1, aRecolher: number, aCompensar = 0) {
  return {
    ativo: {
      caixa: c.caixa,
      aplicacoes: c.aplicacoes,
      premios_a_receber: r2(c.premios_a_receber + fim * c.aumento_premios_a_receber),
      creditos_de_resseguro: c.creditos_de_resseguro,
      tributo_a_compensar: aCompensar,
      outros_creditos: c.outros_creditos,
      salvados_em_estoque: c.salvados_em_estoque,
      comissao_diferida: r2(c.comissao_diferida + fim * c.aumento_comissao_diferida),
      imobilizado_e_intangivel: c.imobilizado_e_intangivel,
    },
    passivo: {
      contas_a_pagar: c.contas_a_pagar,
      tributos_a_recolher: aRecolher,
      debitos_operacionais: c.debitos_operacionais,
      depositos: c.depositos,
      ppng: r2(c.ppng + fim * c.aumento_ppng),
      sinistros_a_pagar: r2(c.sinistros_a_pagar + fim * c.aumento_sinistros_a_pagar),
      ibnr: r2(c.ibnr + fim * c.aumento_ibnr),
      outros_debitos: c.outros_debitos,
      patrimonio: 0,
    },
  };
}

export interface EntradaCompanhia extends FatoresDeCliente {
  contas: Contas;
  iof?: number;
  ir_efetivo?: number;
  fracao_do_rendimento?: number;
  fracao_regular?: number;
  ano?: number;
  /** Muda só a regra nova: 0,05 baixa em 5% o prêmio sem tributo e o que acompanha o prêmio, como a comissão. */
  reducao_do_premio?: number;
}

/** Doze meses com as mesmas operações, pela regra de hoje e pela regra nova. Um doze avos do tributo fica a recolher no fim. */
export function calcularCompanhia({ contas: c, participacao_pj = 0.35, pj_com_credito = 0.6, indenizacao_pj = 1, comissao_pj = 1, iof = 0.0738, ir_efetivo = 0.35, fracao_do_rendimento = 0.7, fracao_regular = 0.8, ano = 2027, reducao_do_premio = 0 }: EntradaCompanhia) {
  if (!(reducao_do_premio > -1 && reducao_do_premio < 1)) throw new Error('A redução do prêmio precisa ficar entre -100% e 100%');
  const nova: Contas = reducao_do_premio ? { ...c, ...Object.fromEntries(SEGUEM_O_PREMIO.map((k) => [k, r2(c[k] * (1 - reducao_do_premio))])) } : c;
  const pago = r2(c.indenizacoes + c.assistencia_e_despesas - c.aumento_sinistros_a_pagar);
  const compras = r2(c.servicos_de_terceiros + c.instalacoes + c.publicidade);
  const apurar = (x: Contas) => {
    const recebido = r2(x.premios_emitidos - x.aumento_premios_a_receber);
    const carteira = calcularCarteira({ premios: recebido, sinistros: pago, comissoes: x.comissoes, salvados: c.salvados_e_ressarcimentos, rendimento_reservas: r2(c.receitas_financeiras * fracao_do_rendimento), participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj, iof, ano });
    const [pf, pjSem, com] = carteira.grupos;
    const { lancamentos: _, ...apuracao } = calcularSeguradora({
      premios: recebido,
      sinistros_sem_credito: r2(pf.sinistro + pjSem.sinistro),
      sinistros_com_credito: com.sinistro,
      salvados: r2(pf.salvados + pjSem.salvados),
      comissoes: x.comissoes,
      resseguro_cedido: c.resseguro_cedido,
      // Salvado de quem toma crédito só pesa na conta de hoje, onde reduz o sinistro como a recuperação do resseguro.
      recuperacao_resseguro: r2(c.recuperacao_resseguro + com.salvados),
      rendimento_reservas: r2(pf.rendimento + pjSem.rendimento),
      fracao_sem_credito: 1,
      compras_pagas: compras,
      fracao_regular,
      iof,
      ano,
    });
    return { recebido, carteira, apuracao };
  };
  const { recebido, carteira, apuracao } = apurar(nova);
  let recebidoHoje = recebido;
  if (nova !== c) {
    // O lado de hoje continua com o prêmio cheio.
    const h = apurar(c);
    recebidoHoje = h.recebido;
    carteira.grupos.forEach((g, i) => (g.custo_hoje = h.carteira.grupos[i].custo_hoje));
    const { iof_hoje, pis_cofins_hoje, hoje } = h.apuracao;
    Object.assign(apuracao, { iof_hoje, pis_cofins_hoje, hoje, diferenca: r2(apuracao.efeito_liquido - hoje) });
  }

  const inicio = balancoDe(c, 0, r2(apuracao.hoje / 12));
  const patrimonio = r2(soma(Object.values(inicio.ativo)) - soma(Object.values(inicio.passivo)));
  inicio.passivo.patrimonio = patrimonio;

  const cenario = (c: Contas, recebido: number, naDespesa: number, comprasLiquidas: number, cobrado: number, devido: number, saldoCredor: number) => {
    const dre = demonstrar(c, naDespesa, comprasLiquidas, ir_efetivo);
    const aRecolher = r2(devido / 12);
    const entradas = recebido + cobrado + c.salvados_e_ressarcimentos + c.recuperacao_resseguro + c.receitas_financeiras;
    const saidas =
      pago + c.comissoes + c.resseguro_cedido + c.outras_operacionais + c.pessoal + compras + c.diversas + c.outros_tributos +
      c.despesas_financeiras + c.participacoes - dre.ir + c.dividendos + inicio.passivo.tributos_a_recolher + devido - aRecolher;
    const balanco = balancoDe(c, 1, aRecolher, saldoCredor);
    balanco.ativo.aplicacoes = r2(c.aplicacoes + entradas - saidas);
    balanco.passivo.patrimonio = r2(patrimonio + dre.lucro - c.dividendos);
    return { dre, balanco, caixa_do_ano: r2(entradas - saidas), diferenca_do_balanco: r2(soma(Object.values(balanco.ativo)) - soma(Object.values(balanco.passivo))) };
  };
  return {
    carteira,
    apuracao,
    inicio,
    hoje: cenario(c, recebidoHoje, apuracao.pis_cofins_hoje, compras, apuracao.iof_hoje, apuracao.hoje, 0),
    nova: cenario(nova, recebido, 0, r2(compras - apuracao.credito_compras), apuracao.tributo, apuracao.a_recolher, apuracao.saldo_credor),
  };
}
export type Companhia = ReturnType<typeof calcularCompanhia>;

/**
 * Quanto do ganho da companhia vira preço menor. repasse 0 mantém o prêmio sem tributo. repasse 1 baixa o prêmio até o lucro voltar ao de hoje.
 * O lucro cai em linha reta com o prêmio, então dois pontos bastam para achar esse limite.
 */
export function calcularRepasse({ repasse = 0, ...outros }: Omit<EntradaCompanhia, 'reducao_do_premio'> & { repasse?: number }) {
  if (!(repasse >= 0 && repasse <= 1)) throw new Error('O repasse precisa ficar entre 0 e 1');
  const cheio = calcularCompanhia(outros);
  const queda = cheio.nova.dre.lucro - calcularCompanhia({ ...outros, reducao_do_premio: 0.01 }).nova.dre.lucro;
  const limite = queda > 0 ? (0.01 * (cheio.nova.dre.lucro - cheio.hoje.dre.lucro)) / queda : 0;
  const x = calcularCompanhia({ ...outros, reducao_do_premio: limite * repasse });
  const [hoje, nova] = [x.hoje.dre, x.nova.dre];
  return {
    reducao_limite: limite,
    reducao_do_premio: limite * repasse,
    ganho_dos_clientes: r2(soma(x.carteira.grupos.map((g) => g.custo_hoje - g.custo_novo))),
    ganho_da_companhia: r2(nova.lucro - hoje.lucro),
    aumento_do_ir: r2(hoje.ir - nova.ir),
    queda_da_comissao: r2(nova.comissoes - hoje.comissoes),
    companhia: x,
  };
}
export type Repasse = ReturnType<typeof calcularRepasse>;
