// Espelho de motor/companhia.py. ferramentas/conferir_paridade.py confere os dois.
import { fecharBase } from './apuracao';
import { r2, repartir, soma, tributo } from './base';
import { dereDoAno, partesDaCarteira, type Contas, type FatoresDeCliente, type Ritmo } from './dere';

export type GrupoId = 'pf' | 'pj_sem_credito' | 'pj_com_credito';
const CLIENTES: [GrupoId, boolean][] = [['pf', false], ['pj_sem_credito', false], ['pj_com_credito', true]];
/** Contas que acompanham o preço. A comissão é uma porcentagem do prêmio. */
const SEGUEM_O_PREMIO = ['premios_emitidos', 'aumento_ppng', 'aumento_premios_a_receber', 'comissoes', 'aumento_comissao_diferida'] as const;

export interface EntradaCarteira extends FatoresDeCliente {
  /** O total que o cliente paga na regra nova, com IBS e CBS dentro. Hoje ele pagava esse prêmio sem o reajuste, mais o IOF. */
  premios: number;
  sinistros: number;
  comissoes: number;
  salvados?: number;
  rendimento_reservas?: number;
  iof?: number;
  ano?: number;
  reajuste?: number;
}

/** Divide a carteira entre pessoa física, PJ sem crédito e PJ com crédito. */
export function calcularCarteira({ premios, sinistros, comissoes, salvados = 0, rendimento_reservas = 0, participacao_pj = 0.35, pj_com_credito = 0.6, indenizacao_pj = 1, comissao_pj = 1, iof = 0.0738, ano = 2027, reajuste = 0 }: EntradaCarteira) {
  if (reajuste <= -1) throw new Error('O reajuste não pode zerar o prêmio');
  const partes = partesDaCarteira({ participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj });
  const colunas = [repartir(premios, partes.premio), repartir(sinistros, partes.sinistro), repartir(salvados, partes.sinistro), repartir(comissoes, partes.comissao), repartir(rendimento_reservas, partes.premio)];
  const grupos = CLIENTES.map(([grupo, credita], i) => {
    const [premio, sinistro, salvado, comissao, rendimento] = colunas.map((c) => c[i]);
    const sinistro_dedutivel = credita ? 0 : r2(sinistro - salvado);
    const margem = r2(premio - comissao - sinistro_dedutivel + (credita ? 0 : rendimento));
    // Pessoa física e PJ sem crédito somam na mesma base, então a parte de cada um pode ser negativa.
    const x = fecharBase({ receitas: Math.abs(margem), deducoes: 0, ano });
    const devido = margem >= 0 ? x.tributo : 0 - x.tributo;
    const credito_concedido = credita ? Math.max(0, devido) : 0;
    const hoje = r2(premio / (1 + reajuste));
    const iof_hoje = tributo(hoje, iof);
    return { grupo, premio, sinistro, salvados: salvado, comissao, rendimento, sinistro_dedutivel, margem, tributo: devido, credito_concedido, iof_hoje, custo_hoje: r2(hoje + iof_hoje), custo_novo: r2(premio - credito_concedido) };
  });
  return { grupos, credito_concedido: r2(soma(grupos.map((g) => g.credito_concedido))), iof_hoje: r2(soma(grupos.map((g) => g.iof_hoje))) };
}

/** Resultado do ano. Despesa aparece com sinal negativo. No prêmio é o tributo que sai antes da receita, e na despesa o que passa por ela. */
function demonstrar(c: Contas, noPremio: number, naDespesa: number, credito: number, irEfetivo: number) {
  const d = {
    premios_ganhos: r2(c.premios_emitidos - c.aumento_ppng - noPremio),
    sinistros: r2(c.salvados_e_ressarcimentos - c.indenizacoes - c.assistencia_e_despesas - c.aumento_ibnr),
    comissoes: r2(c.aumento_comissao_diferida - c.comissoes),
    resseguro: r2(c.recuperacao_resseguro - c.resseguro_cedido),
    outras_operacionais: -c.outras_operacionais,
    pessoal: -c.pessoal,
    compras: r2(credito - c.servicos_de_terceiros - c.instalacoes - c.publicidade),
    diversas: -c.diversas,
    tributos: -r2(c.outros_tributos + naDespesa),
    financeiro: r2(c.receitas_financeiras - c.despesas_financeiras),
  };
  const antes_do_ir = r2(soma(Object.values(d)));
  const ir = r2(Math.max(0, antes_do_ir - c.participacoes) * irEfetivo);
  return { ...d, antes_do_ir, participacoes: -c.participacoes, ir: -ir, lucro: r2(antes_do_ir - c.participacoes - ir) };
}

export interface EntradaCompanhia extends FatoresDeCliente {
  contas: Contas;
  ritmo: Ritmo;
  iof?: number;
  ir_efetivo?: number;
  fracao_regular?: number;
  ano?: number;
  /** Muda só a regra nova: 0,03 sobe em 3% o prêmio e o que acompanha o prêmio, como a comissão. */
  reajuste?: number;
}

/**
 * Doze meses com as mesmas operações, nas duas regras. Na nova, a carteira inteira já entrou nela, sem parcela de transição.
 * Hoje a companhia paga PIS e Cofins pela competência. Na nova, IBS e CBS saem das doze DeREs do ano, pelo caixa.
 * O IOF de hoje é do cliente. Passa pela companhia e fica fora do resultado e do balanço.
 */
export function calcularCompanhia({ contas: c, ritmo, participacao_pj = 0.35, pj_com_credito = 0.6, indenizacao_pj = 1, comissao_pj = 1, iof = 0.0738, ir_efetivo = 0.35, fracao_regular = 0.8, ano = 2027, reajuste = 0 }: EntradaCompanhia) {
  if (!(reajuste > -1 && reajuste < 1)) throw new Error('O reajuste precisa ficar entre -100% e 100%');
  const fatores = { participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj };
  const n: Contas = reajuste ? { ...c, ...Object.fromEntries(SEGUEM_O_PREMIO.map((k) => [k, r2(c[k] * (1 + reajuste))])) } : c;
  const doAno = (contas: Contas) => dereDoAno({ contas, ritmo, ...fatores, fracao_regular, ano }).total;
  const { hoje: hojeComReajuste, ...a } = doAno(n);
  const hoje = reajuste ? doAno(c).hoje : hojeComReajuste;
  const compras = r2(c.servicos_de_terceiros + c.instalacoes + c.publicidade);
  const pago = r2(c.indenizacoes + c.assistencia_e_despesas - c.aumento_sinistros_a_pagar);
  const carteira = calcularCarteira({ premios: a.recebido, sinistros: pago, comissoes: n.comissoes, salvados: c.salvados_e_ressarcimentos, rendimento_reservas: a.rendimento, ...fatores, iof, ano, reajuste });

  /** O prêmio a receber e a provisão ficam sem o tributo, que só nasce no recebimento. */
  const embutido = (saldo: number) => (a.recebido ? r2((saldo * a.tributo) / a.recebido) : 0);

  /** Saldos do começo (0) ou do fim do ano (1), sem as aplicações e o patrimônio. */
  const saldosDe = (x: Contas, fim: 0 | 1, nova: boolean, aRecolher: number, credor: number) => {
    const aReceber = r2(x.premios_a_receber + fim * x.aumento_premios_a_receber);
    const ppng = r2(x.ppng + fim * x.aumento_ppng);
    return {
      ativo: {
        caixa: x.caixa,
        aplicacoes: 0,
        premios_a_receber: nova ? r2(aReceber - embutido(aReceber)) : aReceber,
        creditos_de_resseguro: x.creditos_de_resseguro,
        tributo_a_compensar: credor,
        outros_creditos: x.outros_creditos,
        salvados_em_estoque: x.salvados_em_estoque,
        comissao_diferida: r2(x.comissao_diferida + fim * x.aumento_comissao_diferida),
        imobilizado_e_intangivel: x.imobilizado_e_intangivel,
      },
      passivo: {
        contas_a_pagar: x.contas_a_pagar,
        tributos_a_recolher: aRecolher,
        debitos_operacionais: x.debitos_operacionais,
        depositos: x.depositos,
        ppng: nova ? r2(ppng - embutido(ppng)) : ppng,
        sinistros_a_pagar: r2(x.sinistros_a_pagar + fim * x.aumento_sinistros_a_pagar),
        ibnr: r2(x.ibnr + fim * x.aumento_ibnr),
        outros_debitos: x.outros_debitos,
        patrimonio: 0,
      },
    };
  };
  type Balanco = ReturnType<typeof saldosDe>;
  const somar = (b: Balanco) => r2(soma(Object.values(b.ativo)) - soma(Object.values(b.passivo)));

  const inicio = saldosDe(c, 0, false, r2(hoje / 12), 0);
  inicio.ativo.aplicacoes = c.aplicacoes;
  const patrimonio = somar(inicio);
  inicio.passivo.patrimonio = patrimonio;

  const cenario = (x: Contas, nova: boolean, devido: number, credor: number) => {
    const aRecolher = r2(devido / 12);
    const balanco = saldosDe(x, 1, nova, aRecolher, credor);
    // As aplicações do começo são o que falta para o mesmo patrimônio. As do fim recebem o caixa do ano.
    const aplicado = r2(patrimonio - somar(saldosDe(x, 0, nova, aRecolher, 0)));
    let tributo_na_provisao = 0;
    if (nova) {
      const guardado = (fim: 0 | 1) => {
        const [cheio, liquido] = [saldosDe(x, fim, false, 0, 0), saldosDe(x, fim, true, 0, 0)];
        return cheio.passivo.ppng - liquido.passivo.ppng - (cheio.ativo.premios_a_receber - liquido.ativo.premios_a_receber);
      };
      tributo_na_provisao = r2(guardado(1) - guardado(0));
    }
    const noPremio = nova ? r2(a.tributo - tributo_na_provisao) : 0;
    const dre = demonstrar(x, noPremio, nova ? 0 : hoje, nova ? a.credito_compras : 0, ir_efetivo);
    const entradas = r2(x.premios_emitidos - x.aumento_premios_a_receber) + x.salvados_e_ressarcimentos + x.recuperacao_resseguro + x.receitas_financeiras;
    const saidas =
      pago + x.comissoes + x.resseguro_cedido + x.outras_operacionais + x.pessoal + compras + x.diversas + x.outros_tributos +
      x.despesas_financeiras + x.participacoes - dre.ir + x.dividendos + devido;
    balanco.ativo.aplicacoes = r2(aplicado + entradas - saidas);
    balanco.passivo.patrimonio = r2(patrimonio + dre.lucro - x.dividendos);
    return { dre, balanco, tributo_no_resultado: nova ? r2(noPremio - a.credito_compras) : hoje, tributo_na_provisao, caixa_do_ano: r2(entradas - saidas), diferenca_do_balanco: somar(balanco) };
  };
  return {
    carteira,
    apuracao: { ...a, pis_cofins_hoje: hoje, iof_hoje: carteira.iof_hoje, diferenca: r2(a.liquido - hoje) },
    inicio,
    hoje: cenario(c, false, hoje, 0),
    nova: cenario(n, true, a.a_recolher, a.saldo_credor),
  };
}
export type Companhia = ReturnType<typeof calcularCompanhia>;

/**
 * O reajuste do prêmio que devolve a companhia ao lucro de hoje e o efeito do reajuste escolhido.
 * O lucro sobe em linha reta com o prêmio, então dois pontos bastam para achar o reajuste neutro.
 */
export function calcularReajuste({ reajuste = 0, ...outros }: EntradaCompanhia) {
  const cheio = calcularCompanhia(outros);
  const subida = calcularCompanhia({ ...outros, reajuste: 0.01 }).nova.dre.lucro - cheio.nova.dre.lucro;
  const x = reajuste ? calcularCompanhia({ ...outros, reajuste }) : cheio;
  return {
    reajuste_neutro: subida > 0 ? (0.01 * (cheio.hoje.dre.lucro - cheio.nova.dre.lucro)) / subida : null,
    ganho_dos_clientes: r2(soma(x.carteira.grupos.map((g) => g.custo_hoje - g.custo_novo))),
    ganho_da_companhia: r2(x.nova.dre.lucro - x.hoje.dre.lucro),
    companhia: x,
  };
}
export type Reajuste = ReturnType<typeof calcularReajuste>;
