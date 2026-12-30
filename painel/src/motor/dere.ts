// Espelho de motor/dere.py. ferramentas/conferir_paridade.py confere os dois.
// A companhia escritura pela competência. A DeRE lê o mesmo balancete pelo caixa: o prêmio conta na baixa do direito, o sinistro e a
// comissão, no pagamento, e o rendimento, no resgate. Contas, códigos de tributação e grupos da base estão em regras/dere.json.
import regraDaDere from '@regras/dere.json';
import { SEM_CREDITO, compensar, creditoDeCompras, fecharBase, pisCofinsDoMes, type BaseFechada, type Credito } from './apuracao';
import { arredondar, diario, lancamento, r2, repartir, soma, type Lancamento, type Partida } from './base';

export type GrupoDaBase = 'sem' | 'com'; // segurado que não toma crédito e segurado que toma
export const GRUPOS = ['sem', 'com'] as const;
export type Lado = 'D' | 'C';
export interface ContaDaDere {
  id: string;
  /** Código no elenco da SUSEP. */
  codigo: string;
  nome: string;
  grupo: GrupoDaBase | null;
  tipo: 'ativo' | 'passivo' | 'patrimonio' | 'receita' | 'despesa' | 'auxiliar';
  codTrib: string;
  lado: Lado;
}
interface RegraDaBase {
  nome: string;
  grupo: GrupoDaBase;
  debito: string;
  receitas: string;
  transicao: string;
  deducoes: string;
  aplicacoes: string | null;
}
export const CONTAS_DA_DERE = regraDaDere.contas as unknown as ContaDaDere[];
const BASES = Object.values(regraDaDere.bases as unknown as Record<string, RegraDaBase>);

type Valores = Record<string, number>;
type Negativas = Record<GrupoDaBase, { ibs: number; cbs: number }>;
const ZERO: Negativas = { sem: { ibs: 0, cbs: 0 }, com: { ibs: 0, cbs: 0 } };

export interface EntradaValorApurado {
  lado: Lado;
  debito: number;
  credito: number;
  ajuste_debito?: number;
  ajuste_credito?: number;
}

/** D-1101, regra CONFERIR_VAPUR. O lado D parte dos débitos e o lado C, dos créditos. O ajuste de um lado soma no outro. */
export function valorApurado({ lado, debito, credito, ajuste_debito = 0, ajuste_credito = 0 }: EntradaValorApurado): number {
  if (lado !== 'D' && lado !== 'C') throw new Error('O lado do valor apurado é D ou C');
  if (!(ajuste_debito >= 0 && ajuste_debito <= debito && ajuste_credito >= 0 && ajuste_credito <= credito)) throw new Error('O ajuste não pode passar do movimento do mesmo lado');
  return lado === 'D' ? r2(debito - ajuste_debito + ajuste_credito) : r2(credito - ajuste_credito + ajuste_debito);
}

export interface EntradaRendimento {
  recebido: number;
  resgatado: number;
  dias_em_cobertura: number;
  dias_em_carteira: number;
}

/** D-1106. O rendimento conta quando é recebido ou resgatado, pela parte do tempo em que o ativo cobriu provisões. */
export function rendimentoApurado({ recebido, resgatado, dias_em_cobertura, dias_em_carteira }: EntradaRendimento): number {
  if (!(dias_em_cobertura >= 0 && dias_em_cobertura <= dias_em_carteira) || dias_em_carteira === 0) throw new Error('Os dias em cobertura não podem passar dos dias em carteira');
  return r2((recebido + resgatado) * arredondar(dias_em_cobertura / dias_em_carteira, 8));
}

export interface FatosDoGrupo {
  /** Parte do prêmio que a companhia separa para o tributo quando recebe. */
  taxa: number;
  emitido: number;
  cancelado: number;
  recebido: number;
  /** Prêmio que já pagou PIS e Cofins e entrou depois da virada. */
  antigo: number;
  restituido: number;
  aumento_ppng: number;
  comissao: number;
  comissao_paga: number;
  cosseguro: number;
  avisado: number;
  pago: number;
  salvados: number;
  ressarcimentos: number;
}
export interface Aplicacao extends EntradaRendimento {
  conta: string;
  rendimento: number;
  principal: number;
}
export interface FatosDoMes extends Record<GrupoDaBase, FatosDoGrupo> {
  ibnr: number;
  resseguro: number;
  recuperacao: number;
  compras: number;
  despesas: number;
  comissao_diferida: number;
  fracao_regular: number;
  pago_com_nota: number;
  aplicacoes: Aplicacao[];
}

/** O diário do mês, pela competência, com o que a DeRE pede além dele: a baixa sem dinheiro e as contas auxiliares. */
function lancar(fatos: FatosDoMes, saldos: Valores, credito: number) {
  const itens: Lancamento[] = [];
  const ajustes: Valores = {};
  const auxiliares: Valores = {};
  const reg = (evento: string, debitos: Partida[], creditos: Partida[], base = '') => void itens.push(lancamento(evento, base, debitos, creditos));
  const variar = (evento: string, despesa: string, provisao: string, valor: number, base = '') => {
    const [a, b]: Partida[][] = [[[despesa, Math.abs(valor)]], [[provisao, Math.abs(valor)]]];
    reg(evento, ...((valor >= 0 ? [a, b] : [b, a]) as [Partida[], Partida[]]), base);
  };

  for (const g of GRUPOS) {
    const x = fatos[g];
    const [emitido, cancelado, recebido, restituido] = [x.emitido, x.cancelado, x.recebido, x.restituido].map((v) => r2(v * (1 - x.taxa)));
    const embutido = r2(x.recebido - recebido);
    ajustes[`premios_${g}`] = cancelado;
    auxiliares[`tributo_${g}`] = embutido;
    reg('Prêmios emitidos', [[`premios_${g}`, emitido]], [[`r_premios_${g}`, emitido]], 'Já sem IBS e CBS, que só nascem no recebimento.');
    reg('Prêmios cancelados', [[`r_cancelados_${g}`, cancelado]], [[`premios_${g}`, cancelado]], 'Baixa sem dinheiro. A DeRE retira do valor apurado.');
    reg('Prêmios recebidos', [['bancos', x.recebido]], [[`premios_${g}`, recebido], ['estimado', embutido]], 'O tributo estimado vai para o passivo, sem passar pelo resultado.');
    reg('Prêmios antigos recebidos', [['bancos', x.antigo]], [[`antigos_${g}`, x.antigo]], 'Já pagaram PIS e Cofins. Só pagam IBS.');
    reg('Prêmios restituídos', [[`r_restituidos_${g}`, restituido], ['estimado', r2(x.restituido - restituido)]], [[`restituir_${g}`, x.restituido]]);
    reg('Devolução paga', [[`restituir_${g}`, x.restituido]], [['bancos', x.restituido]]);
    variar('Provisão de prêmios não ganhos', 'r_ppng', 'ppng', r2(x.aumento_ppng * (1 - x.taxa)), 'O prêmio recebido vira resultado aos poucos.');
    reg('Comissões do mês', [['r_comissoes', x.comissao]], [[`comissoes_${g}`, x.comissao]]);
    reg('Comissões pagas', [[`comissoes_${g}`, x.comissao_paga]], [['bancos', x.comissao_paga]], 'Com a nota do corretor.');
    reg('Cosseguro cedido', [['r_cosseguro', x.cosseguro]], [[`cosseguro_${g}`, x.cosseguro]]);
    reg('Cosseguro pago', [[`cosseguro_${g}`, x.cosseguro]], [['bancos', x.cosseguro]]);
    reg('Sinistros avisados', [[`r_sinistros_${g}`, x.avisado]], [[`sinistros_${g}`, x.avisado]], 'Entram no resultado. Ainda não reduzem a base.');
    reg('Sinistros pagos', [[`sinistros_${g}`, x.pago]], [['bancos', x.pago]]);
    reg('Salvados recolhidos', [[`salvados_${g}`, x.salvados]], [['r_salvados', x.salvados]]);
    reg('Salvados vendidos', [['bancos', x.salvados]], [[`salvados_${g}`, x.salvados]]);
    reg('Ressarcimentos reconhecidos', [[`ressarcimentos_${g}`, x.ressarcimentos]], [['r_ressarcimentos', x.ressarcimentos]]);
    reg('Ressarcimentos recebidos', [['bancos', x.ressarcimentos]], [[`ressarcimentos_${g}`, x.ressarcimentos]]);
  }
  variar('Comissão diferida', 'comissao_diferida', 'r_diferimento', fatos.comissao_diferida);
  variar('Sinistros não avisados', 'r_ibnr', 'ibnr', fatos.ibnr);
  reg('Resseguro cedido', [['r_resseguro', fatos.resseguro]], [['bancos', fatos.resseguro]], 'Alíquota zero. Não reduz a base.');
  reg('Recuperação do resseguro', [['bancos', fatos.recuperacao]], [['r_recuperacao', fatos.recuperacao]]);
  reg('Compras com nota', [['r_despesas', r2(fatos.compras - credito)], ['recuperar', credito]], [['bancos', fatos.compras]], 'O tributo da nota vira direito.');
  reg('Outras despesas', [['r_despesas', fatos.despesas]], [['bancos', fatos.despesas]]);
  for (const a of fatos.aplicacoes) {
    const entrou = r2(a.recebido + a.resgatado);
    reg('Rendimento do mês', [[a.conta, a.rendimento]], [[a.dias_em_cobertura ? 'r_rendimento' : 'r_rendimento_livre', a.rendimento]], 'Pela competência. A DeRE espera o resgate.');
    reg('Rendimento recebido', [['bancos', entrou]], [[a.conta, entrou]]);
    reg('Resgate e nova aplicação', [['bancos', a.principal], [a.conta, a.principal]], [[a.conta, a.principal], ['bancos', a.principal]]);
  }
  const [devido, pisCofins] = [-(saldos.recolher ?? 0), -(saldos.pis_cofins ?? 0)];
  reg('Tributo do mês anterior', [['recolher', devido], ['pis_cofins', pisCofins]], [['bancos', r2(devido + pisCofins)]]);
  const comNota = r2(fatos.sem.pago * fatos.pago_com_nota);
  Object.assign(auxiliares, { pago_dinheiro_sem: r2(fatos.sem.pago - comNota), pago_nota_sem: comNota, pago_com: fatos.com.pago });
  return { itens, ajustes, auxiliares };
}

/** Soma dos débitos e dos créditos de cada conta. */
function movimentos(itens: Lancamento[]): Record<string, [debito: number, credito: number]> {
  const m: Record<string, [number, number]> = {};
  for (const x of itens)
    for (const [lado, partidas] of [x.debitos, x.creditos].entries()) for (const [conta, valor] of partidas) (m[conta] ??= [0, 0])[lado] += valor;
  for (const par of Object.values(m)) [par[0], par[1]] = [r2(par[0]), r2(par[1])];
  return m;
}

export interface LinhaDoBalancete {
  conta: string;
  codTrib: string;
  lado: Lado;
  saldo_inicial: number;
  debito: number;
  credito: number;
  saldo_final: number;
  ajuste: number;
  apurado: number;
}

/**
 * D-1101. Saldo positivo é devedor. A conta auxiliar, de natureza 7, só leva o valor apurado.
 * Uma delas recebe o tributo que veio dentro do prêmio: a SUSEP guarda o prêmio a receber já sem ele, e a DeRE divide o total recebido.
 */
function fazerBalancete(itens: Lancamento[], saldos: Valores, ajustes: Valores, auxiliares: Valores): LinhaDoBalancete[] {
  const doMes = movimentos(itens);
  return CONTAS_DA_DERE.flatMap((c) => {
    const saldo_inicial = saldos[c.id] ?? 0;
    const [debito, credito] = doMes[c.id] ?? [0, 0];
    const auxiliar = auxiliares[c.id] ?? 0;
    if (!(saldo_inicial || debito || credito || auxiliar)) return [];
    const ajuste = ajustes[c.id] ?? 0;
    const apurado = c.tipo === 'auxiliar' ? auxiliar : valorApurado({ lado: c.lado, debito, credito, ajuste_credito: ajuste });
    return [{ conta: c.id, codTrib: c.codTrib, lado: c.lado, saldo_inicial, debito, credito, saldo_final: r2(saldo_inicial + debito - credito), ajuste, apurado }];
  });
}

export interface EntradaDereDoMes {
  fatos: FatosDoMes;
  /** O que o mês passado deixou: saldos das contas, base negativa e crédito. */
  saldos?: Valores | null;
  ano?: number;
  negativas?: Negativas | null;
  credito_anterior?: Credito;
}

/** Os fatos do mês viram diário, balancete e os eventos da DeRE. No fim saem o débito, o crédito e o que se paga. */
export function dereDoMes({ fatos, saldos: saldosDados, ano = 2027, negativas: negativasDadas, credito_anterior = SEM_CREDITO }: EntradaDereDoMes) {
  const [saldos, negativas] = [saldosDados ?? {}, negativasDadas ?? ZERO];
  const credito = creditoDeCompras({ compras_pagas: fatos.compras, fracao_regular: fatos.fracao_regular });
  const { itens, ajustes, auxiliares } = lancar(fatos, saldos, credito.total);
  // D-1106, um registro por aplicação.
  const aplicacoes = fatos.aplicacoes.map((a) => {
    const saldo_inicial = saldos[a.conta] ?? 0;
    return { ...a, saldo_inicial, saldo_final: r2(saldo_inicial + a.rendimento - a.recebido - a.resgatado), apurado: rendimentoApurado(a), aplicado: 0 };
  });
  const rendimento = r2(soma(aplicacoes.map((a) => a.apurado)));

  // D-9101: o valor apurado das contas, somado por código de tributação.
  const codigos: Valores = {};
  for (const x of fazerBalancete(itens, saldos, ajustes, auxiliares)) codigos[x.codTrib] = r2((codigos[x.codTrib] ?? 0) + x.apurado);
  const somar = (prefixo: string) => r2(soma(Object.entries(codigos).filter(([k]) => k.startsWith(prefixo)).map(([, v]) => v)));

  const [premiosSem, premiosCom] = [codigos['111112101'] ?? 0, codigos['111111101'] ?? 0];
  const bases = {} as Record<GrupoDaBase, BaseFechada>;
  for (const b of BASES) {
    const receitas = somar(b.receitas);
    // Só o prêmio de quem não toma crédito leva o rendimento das provisões para a base.
    const parte = b.aplicacoes && receitas && premiosSem ? r2((rendimento * premiosSem) / (premiosSem + premiosCom)) : 0;
    bases[b.grupo] = fecharBase({ receitas, deducoes: somar(b.deducoes), ano, transicao: somar(b.transicao), aplicacoes: parte, negativa_ibs: negativas[b.grupo].ibs, negativa_cbs: negativas[b.grupo].cbs });
  }
  const apuracao = compensar(GRUPOS.map((g) => bases[g]), credito, credito_anterior);

  itens.push(lancamento('Aferição', 'O tributo do mês sai da conta estimada.', [['estimado', apuracao.tributo]], [['recolher', apuracao.tributo]]));
  itens.push(lancamento('Compensação', 'O crédito das compras abate o débito.', [['recolher', apuracao.credito_usado]], [['recuperar', apuracao.credito_usado]]));
  const [entrou, saiu] = movimentos(itens).bancos ?? [0, 0];
  const sobra = r2(entrou - saiu);
  const [aplica, resgata]: Partida[] = [['aplic_livre', Math.abs(sobra)], ['bancos', Math.abs(sobra)]];
  itens.push(lancamento(sobra >= 0 ? 'Sobra aplicada' : 'Resgate para pagar o mês', 'O caixa volta ao saldo do começo do mês.', [sobra >= 0 ? aplica : resgata], [sobra >= 0 ? resgata : aplica]));
  for (const linha of aplicacoes) {
    linha.aplicado = linha.conta === 'aplic_livre' ? sobra : 0;
    linha.saldo_final = r2(linha.saldo_final + linha.aplicado);
  }

  const balancete = fazerBalancete(itens, saldos, ajustes, auxiliares);
  const [s, c] = [fatos.sem, fatos.com];
  const deducoes = ['comissoes_sem', 'comissoes_com', 'pago_nota_sem'].flatMap((conta) => balancete.filter((x) => x.conta === conta).map(({ apurado }) => ({ conta, apurado })));
  const hoje = pisCofinsDoMes({
    emitidos: r2(soma([s, c].map((x) => x.emitido - x.cancelado - x.restituido))),
    aumento_ppng: r2(s.aumento_ppng + c.aumento_ppng),
    indenizacoes: r2(soma([s, c].map((x) => x.pago - x.salvados - x.ressarcimentos)) - fatos.recuperacao),
    cedidos: r2(fatos.resseguro + s.cosseguro + c.cosseguro),
  });
  const sobrou = (g: GrupoDaBase) => ({ ibs: bases[g].negativa_ibs, cbs: bases[g].negativa_cbs });
  return {
    lancamentos: diario(itens),
    balancete,
    aplicacoes,
    rendimento,
    deducoes,
    codigos,
    ...bases,
    apuracao,
    hoje,
    saldos: Object.fromEntries(balancete.filter((x) => x.saldo_final).map((x) => [x.conta, x.saldo_final])) as Valores,
    negativas: { sem: sobrou('sem'), com: sobrou('com') } as Negativas,
  };
}
export type DereDoMes = ReturnType<typeof dereDoMes>;

export interface FatoresDeCliente {
  participacao_pj?: number;
  pj_com_credito?: number;
  /** Indenização por real de prêmio do cliente PJ, comparada com a do PF. */
  indenizacao_pj?: number;
  comissao_pj?: number;
}

/** Peso de cada cliente no prêmio, no sinistro e na comissão: pessoa física, PJ sem crédito e PJ com crédito. */
export function partesDaCarteira({ participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj }: Required<FatoresDeCliente>) {
  if (!(participacao_pj >= 0 && participacao_pj <= 1 && pj_com_credito >= 0 && pj_com_credito <= 1 && indenizacao_pj > 0 && comissao_pj > 0)) throw new Error('Fatores fora do intervalo');
  const premio = [1 - participacao_pj, participacao_pj * (1 - pj_com_credito), participacao_pj * pj_com_credito];
  const pesar = (f: number) => premio.map((p, i) => p * (i ? f : 1));
  return { premio, sinistro: pesar(indenizacao_pj), comissao: pesar(comissao_pj) };
}

const CONTAS = [
  'premios_emitidos', 'aumento_ppng', 'premios_a_receber', 'aumento_premios_a_receber', 'ppng', 'depositos', 'indenizacoes', 'assistencia_e_despesas', 'salvados_e_ressarcimentos', 'aumento_ibnr',
  'sinistros_a_pagar', 'ibnr', 'aumento_sinistros_a_pagar', 'salvados_em_estoque', 'comissoes', 'aumento_comissao_diferida', 'comissao_diferida', 'debitos_operacionais', 'resseguro_cedido',
  'recuperacao_resseguro', 'creditos_de_resseguro', 'pessoal', 'servicos_de_terceiros', 'instalacoes', 'publicidade', 'diversas', 'outras_operacionais', 'outros_tributos', 'imobilizado_e_intangivel',
  'contas_a_pagar', 'outros_debitos', 'outros_creditos', 'receitas_financeiras', 'despesas_financeiras', 'caixa', 'aplicacoes', 'participacoes', 'dividendos',
] as const;
/** As contas do ano da companhia, de dados/companhia.json. */
export type Contas = Record<(typeof CONTAS)[number], number>;

export interface MesDoRitmo {
  mes: string;
  dias: number;
  emissao: number;
  ganho: number;
  recebimento: number;
  avisado_sem: number;
  pago_sem: number;
  avisado_com: number;
  pago_com: number;
  salvados: number;
  fato: string | null;
}
/** Como o ano se divide em meses, de dados/dere.json. */
export interface Ritmo {
  parte_ja_tributada: number;
  cancelados: number;
  restituidos: number;
  pago_com_nota: number;
  salvados: number;
  meses: MesDoRitmo[];
  aplicacoes: { conta: string; parte: number; dias_de_cobertura: number | null; vence: string | null; recebe: Record<string, number> | null }[];
}

const DO_GRUPO = ['emitido', 'ganho', 'recebido', 'a_receber', 'ppng', 'avisado', 'pago', 'a_pagar', 'recuperado', 'estoque', 'comissao', 'comissao_a_pagar'] as const;
type ContasDoGrupo = Record<(typeof DO_GRUPO)[number], number>;

/** As contas do ano, divididas entre quem não toma crédito e quem toma. */
function porGrupo(c: Contas, partes: ReturnType<typeof partesDaCarteira>): Record<GrupoDaBase, ContasDoGrupo> {
  const sinistros = c.indenizacoes + c.assistencia_e_despesas;
  const itens: Record<(typeof DO_GRUPO)[number], [number, keyof typeof partes]> = {
    emitido: [c.premios_emitidos, 'premio'],
    ganho: [c.premios_emitidos - c.aumento_ppng, 'premio'],
    recebido: [c.premios_emitidos - c.aumento_premios_a_receber, 'premio'],
    a_receber: [c.premios_a_receber, 'premio'],
    ppng: [c.ppng, 'premio'],
    avisado: [sinistros, 'sinistro'],
    pago: [sinistros - c.aumento_sinistros_a_pagar, 'sinistro'],
    a_pagar: [c.sinistros_a_pagar, 'sinistro'],
    recuperado: [c.salvados_e_ressarcimentos, 'sinistro'],
    estoque: [c.salvados_em_estoque, 'sinistro'],
    comissao: [c.comissoes, 'comissao'],
    comissao_a_pagar: [c.debitos_operacionais, 'comissao'],
  };
  const grupos = { sem: {}, com: {} } as Record<GrupoDaBase, ContasDoGrupo>;
  for (const k of DO_GRUPO) {
    const [pf, pjSem, com] = repartir(r2(itens[k][0]), partes[itens[k][1]]);
    grupos.sem[k] = r2(pf + pjSem);
    grupos.com[k] = com;
  }
  return grupos;
}

/** As aplicações de cada mês. O rendimento corre todo mês e só vira caixa no cupom, no resgate ou no vencimento. */
function resgatesDoAno(contas: Contas, { meses, aplicacoes }: Ritmo): Aplicacao[][] {
  const partes = aplicacoes.map((a) => a.parte);
  const [anos, saldos] = [repartir(contas.receitas_financeiras, partes), repartir(contas.aplicacoes, partes)];
  const saida: Aplicacao[][] = meses.map(() => []);
  aplicacoes.forEach((a, k) => {
    const mensal = repartir(anos[k], meses.map(() => 1));
    let inicio = 0;
    meses.forEach((m, i) => {
      const vence = a.vence === m.mes;
      const entrou = a.recebe === null ? mensal[i] : r2(anos[k] * (a.recebe[m.mes] ?? 0));
      const dias = m.dias - inicio;
      const resgata = vence || a.recebe === null;
      saida[i].push({
        conta: a.conta,
        rendimento: mensal[i],
        recebido: resgata ? 0 : entrou,
        resgatado: resgata ? entrou : 0,
        principal: vence ? saldos[k] : 0,
        dias_em_cobertura: a.dias_de_cobertura === null ? dias : Math.min(dias, a.dias_de_cobertura),
        dias_em_carteira: dias,
      });
      if (vence) inicio = m.dias;
    });
  });
  return saida;
}

export interface EntradaDereDoAno extends FatoresDeCliente {
  contas: Contas;
  ritmo: Ritmo;
  fracao_regular?: number;
  ano?: number;
  /** Parte dos prêmios a receber do começo já pagou PIS e Cofins e, quando entra, só paga IBS. */
  transicao?: boolean;
}

/** Doze DeREs seguidas. A soma dos meses é o ano da companhia, e cada mês recebe os saldos e a base negativa do anterior. */
export function dereDoAno({ contas: c, ritmo, participacao_pj = 0.35, pj_com_credito = 0.6, indenizacao_pj = 1, comissao_pj = 1, fracao_regular = 0.8, ano = 2027, transicao = false }: EntradaDereDoAno) {
  const { meses } = ritmo;
  const grupos = porGrupo(c, partesDaCarteira({ participacao_pj, pj_com_credito, indenizacao_pj, comissao_pj }));
  const resgates = resgatesDoAno(c, ritmo);
  const rendimento = r2(soma(resgates.flat().map(rendimentoApurado)));
  const compras = r2(c.servicos_de_terceiros + c.instalacoes + c.publicidade);
  const despesas = r2(c.pessoal + c.diversas + c.outras_operacionais + c.outros_tributos + c.despesas_financeiras);

  // O tributo estimado de cada prêmio sai da margem esperada para o ano. A diferença aparece na aferição.
  const parteSem = grupos.sem.recebido / (grupos.sem.recebido + grupos.com.recebido);
  const estimar = (g: GrupoDaBase, deducoes: number, recuperado: number, aplicacoes: number) => {
    const { recebido } = grupos[g];
    const x = fecharBase({ receitas: r2(recebido + recuperado), deducoes: r2(deducoes), ano, aplicacoes });
    return recebido ? arredondar(x.tributo / recebido, 6) : 0;
  };
  const taxas: Record<GrupoDaBase, number> = {
    sem: estimar('sem', grupos.sem.comissao + grupos.sem.pago, grupos.sem.recuperado, r2(rendimento * parteSem)),
    com: estimar('com', grupos.com.comissao, 0, 0),
  };

  const peso = (k: Exclude<keyof MesDoRitmo, 'mes' | 'fato'>) => meses.map((m) => m[k]);
  const antigos: Record<GrupoDaBase, number> = { sem: 0, com: 0 };
  if (transicao) for (const g of GRUPOS) antigos[g] = r2(grupos[g].a_receber * ritmo.parte_ja_tributada);
  const curvasDe = (g: GrupoDaBase) => {
    const x = grupos[g];
    return {
      emitido: repartir(x.emitido, peso('emissao')),
      ganho: repartir(x.ganho, peso('ganho')),
      recebido: repartir(x.recebido, peso('recebimento')),
      comissao: repartir(x.comissao, peso('emissao')),
      comissao_paga: repartir(x.comissao, peso('recebimento')),
      avisado: repartir(x.avisado, peso(`avisado_${g}`)),
      pago: repartir(x.pago, peso(`pago_${g}`)),
      recuperado: repartir(x.recuperado, peso('salvados')),
    };
  };
  const curvas = { sem: curvasDe('sem'), com: curvasDe('com') };
  const iguais = meses.map(() => 1);
  const fixos = {
    ibnr: repartir(c.aumento_ibnr, iguais),
    resseguro: repartir(c.resseguro_cedido, iguais),
    recuperacao: repartir(c.recuperacao_resseguro, iguais),
    compras: repartir(compras, iguais),
    despesas: repartir(despesas, iguais),
    comissao_diferida: repartir(c.aumento_comissao_diferida, peso('emissao')),
  };

  const fatosDoGrupo = (g: GrupoDaBase, i: number): FatosDoGrupo => {
    const x = curvas[g];
    const antigo = i === 0 ? antigos[g] : 0;
    const cancelado = r2(x.emitido[i] * ritmo.cancelados);
    const restituido = r2(x.recebido[i] * ritmo.restituidos);
    const salvados = r2(x.recuperado[i] * ritmo.salvados);
    return {
      taxa: taxas[g],
      emitido: r2(x.emitido[i] + cancelado + restituido),
      cancelado,
      recebido: r2(x.recebido[i] - antigo + restituido),
      antigo,
      restituido,
      aumento_ppng: r2(x.emitido[i] - x.ganho[i]),
      comissao: x.comissao[i],
      comissao_paga: x.comissao_paga[i],
      cosseguro: 0,
      avisado: x.avisado[i],
      pago: x.pago[i],
      salvados,
      ressarcimentos: r2(x.recuperado[i] - salvados),
    };
  };

  let saldos = abrir(c, ritmo, grupos, antigos, taxas);
  let negativas: Negativas = ZERO;
  let credito: Credito = SEM_CREDITO;
  const saida = meses.map(({ mes }, i) => {
    if (mes.endsWith('-01')) saldos = encerrar(saldos);
    const fatos: FatosDoMes = {
      ibnr: fixos.ibnr[i],
      resseguro: fixos.resseguro[i],
      recuperacao: fixos.recuperacao[i],
      compras: fixos.compras[i],
      despesas: fixos.despesas[i],
      comissao_diferida: fixos.comissao_diferida[i],
      sem: fatosDoGrupo('sem', i),
      com: fatosDoGrupo('com', i),
      fracao_regular,
      pago_com_nota: ritmo.pago_com_nota,
      aplicacoes: resgates[i],
    };
    const x = dereDoMes({ fatos, saldos, ano, negativas, credito_anterior: credito });
    const deixado = { mes, fatos, saldos_iniciais: saldos, negativas_iniciais: negativas, credito_inicial: credito, ...x };
    [saldos, negativas, credito] = [x.saldos, x.negativas, x.apuracao.saldo];
    return deixado;
  });

  const total = (ler: (x: (typeof saida)[number]) => number) => r2(soma(saida.map(ler)));
  return {
    meses: saida,
    taxas,
    total: {
      recebido: total((x) => soma(GRUPOS.map((g) => x.fatos[g].recebido + x.fatos[g].antigo - x.fatos[g].restituido))),
      tributo_sem: total((x) => x.sem.tributo),
      tributo_com: total((x) => x.com.tributo),
      tributo: total((x) => x.apuracao.tributo),
      credito_compras: total((x) => x.apuracao.credito_compras),
      credito_usado: total((x) => x.apuracao.credito_usado),
      a_recolher: total((x) => x.apuracao.a_recolher),
      liquido: total((x) => x.apuracao.liquido),
      hoje: total((x) => x.hoje.tributo),
      saldo_credor: credito.total,
      rendimento,
    },
  };
}
export type DereDoAno = ReturnType<typeof dereDoAno>;
export type MesDaDere = DereDoAno['meses'][number];

/** Saldos do começo, com sinal: devedor é positivo. O prêmio a receber que ainda vai pagar CBS entra líquido dela, e a provisão acompanha. */
function abrir(c: Contas, ritmo: Ritmo, grupos: Record<GrupoDaBase, ContasDoGrupo>, antigos: Record<GrupoDaBase, number>, taxas: Record<GrupoDaBase, number>): Valores {
  const embutido = (g: GrupoDaBase) => r2((grupos[g].a_receber - antigos[g]) * taxas[g]);
  const aplicado = repartir(c.aplicacoes, ritmo.aplicacoes.map((a) => a.parte));
  const saldos: Valores = {
    bancos: c.caixa,
    resseguro_receber: c.creditos_de_resseguro,
    outros_creditos: c.outros_creditos,
    comissao_diferida: c.comissao_diferida,
    imobilizado: c.imobilizado_e_intangivel,
    contas_a_pagar: -c.contas_a_pagar,
    depositos: -c.depositos,
    ppng: -r2(c.ppng - embutido('sem') - embutido('com')),
    ibnr: -c.ibnr,
    outros_debitos: -c.outros_debitos,
    ...Object.fromEntries(ritmo.aplicacoes.map((a, i) => [a.conta, aplicado[i]])),
  };
  for (const g of GRUPOS) {
    const x = grupos[g];
    Object.assign(saldos, {
      [`premios_${g}`]: r2(x.a_receber - antigos[g] - embutido(g)),
      [`antigos_${g}`]: antigos[g],
      [`salvados_${g}`]: x.estoque,
      [`comissoes_${g}`]: -x.comissao_a_pagar,
      [`sinistros_${g}`]: -x.a_pagar,
    });
  }
  saldos.patrimonio = -r2(soma(Object.values(saldos)));
  return Object.fromEntries(Object.entries(saldos).filter(([, v]) => v));
}

/** Em janeiro as contas de resultado recomeçam do zero, e o resultado do ano passa para o patrimônio. */
function encerrar(saldos: Valores): Valores {
  const itens = Object.entries(saldos);
  const resultado = r2(soma(itens.filter(([k]) => k.startsWith('r_')).map(([, v]) => v)));
  const abertos = Object.fromEntries(itens.filter(([k]) => !k.startsWith('r_')));
  return { ...abertos, patrimonio: r2((abertos.patrimonio ?? 0) + resultado) };
}
