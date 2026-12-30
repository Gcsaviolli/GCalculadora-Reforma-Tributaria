import companhiaJson from '@dados/companhia.json';
import dados from '@dados/executivo.json';
import { calcularResseguradora, creditoDeCompras, TIPOS_RESSEGURADORA, type TipoResseguradora } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularCorretor, type Modo, type Regime } from '../motor/corretor';
import { aliquotaCorretagem, aliquotaFinanceira, ALIQUOTAS } from '../motor/regras';
import type { Limites } from './cenario';
import { NOMES_REGIME } from './comissao';
import { CLIENTES_INICIAIS, PREMISSAS, reajusteCom } from './companhia';
import { listaDe } from './contratos';
import { comSinal, pct, reais, taxa } from './formato';
import type { FrenteId } from './rotas';
import { produtosDe, vidaDe } from './vidas';

export interface Decisao {
  id: string;
  /** Some da tela quando o cenário é de resseguradora sem crédito das compras. */
  so_com_credito?: boolean;
  pergunta: string;
  por_que: string;
  /** Nome de um número em NumerosDaFrente, calculado com o cenário da tela. */
  numero: string | null;
  opcoes: { nome: string; efeito: string }[];
  leitura: string;
  quando: string | null;
  marco: string;
  areas: string[];
  regras: string[];
  tela: string;
}
export interface Risco {
  id: string;
  so_com_credito?: boolean;
  risco: string;
  efeito: string;
  resposta: string;
  area: string;
  regras: string[];
}
export interface PerguntaAEquipe { area: string; so_com_credito?: boolean; pergunta: string }
export const EXECUTIVO = dados as unknown as Record<FrenteId, { decisoes: Decisao[]; riscos: Risco[]; perguntas: PerguntaAEquipe[] }>;

/** PIS e Cofins de importação, por real de prêmio cedido ao exterior. */
export const IMPORTACAO_NO_RESSEGURO = ALIQUOTAS.regra_atual.pis_cofins_importacao * ALIQUOTAS.regra_atual.base_do_resseguro_no_exterior;

const CONTAS = companhiaJson.contas;
const cem = (x: number) => Math.round(x * 100);

// ---------- Seguradora

/** O reajuste vai até o IOF de hoje. Nesse ponto, o cliente que não credita paga o mesmo de antes. Em pontos percentuais. */
export const REAJUSTE_MAXIMO = r2(PREMISSAS.iof * 100);
export const SEGURADORA = {
  reajuste: 0,
  pj: cem(CLIENTES_INICIAIS.participacao_pj),
  credita: cem(CLIENTES_INICIAIS.pj_com_credito),
  ano: 2027,
  indenizacao: cem(CLIENTES_INICIAIS.indenizacao_pj),
  comissao: cem(CLIENTES_INICIAIS.comissao_pj),
};
export type CenarioSeguradora = typeof SEGURADORA;
/** Os três tipos de cliente sempre têm algum prêmio, senão não há preço a mostrar. */
export const LIMITES_SEGURADORA: Limites<CenarioSeguradora> = { reajuste: [0, REAJUSTE_MAXIMO], pj: [5, 95], credita: [5, 95], ano: [2027, 2033, 1], indenizacao: [50, 200], comissao: [50, 150] };

export const seguradoraCom = (c: CenarioSeguradora) =>
  reajusteCom({ participacao_pj: c.pj / 100, pj_com_credito: c.credita / 100, indenizacao_pj: c.indenizacao / 100, comissao_pj: c.comissao / 100 }, c.reajuste / 100, c.ano);
export type ResultadoSeguradora = ReturnType<typeof seguradoraCom>;

/** Quanto o cliente paga por R$ 100 de prêmio de hoje, já com tributo e já sem o crédito que recupera. */
export function custoPor100(g: { custo_hoje: number; custo_novo: number }) {
  const premio = g.custo_hoje / (1 + PREMISSAS.iof);
  return { hoje: (g.custo_hoje / premio) * 100, novo: (g.custo_novo / premio) * 100 };
}

/** Quem toma crédito, na carteira de exemplo e com o prêmio de hoje. Serve também à conversa da corretora com o cliente. */
const EMPRESA_QUE_CREDITA = custoPor100(seguradoraCom(SEGURADORA).companhia.carteira.grupos[2]);

export interface MotivoDoTributo {
  nome: string;
  nota: string;
  valor: number;
}
/**
 * Do PIS e da Cofins de hoje ao IBS e à CBS do ano, um motivo por vez. A soma dos motivos é a diferença do ano.
 * Cada um usa a alíquota nova já contida no que entra: 10,85 em cada 110,85 em 2027.
 */
export function motivosDoTributo(c: CenarioSeguradora, r: ResultadoSeguradora): MotivoDoTributo[] {
  const semReajuste = c.reajuste ? seguradoraCom({ ...c, reajuste: 0 }) : r;
  const { apuracao: a, carteira } = semReajuste.companhia;
  const { total } = aliquotaFinanceira(c.ano);
  const contida = total / (1 + total);
  const { pis_cofins_companhia } = ALIQUOTAS.regra_atual;
  const [pf, sem, com] = carteira.grupos;
  const ganhos = CONTAS.premios_emitidos - CONTAS.aumento_ppng;
  const cedido = CONTAS.resseguro_cedido - CONTAS.recuperacao_resseguro;
  const [indenizacoes, deQuemCredita] = [[pf, sem, com], [com]].map((l) => l.reduce((s, g) => s + g.sinistro - g.salvados, 0));
  const rendimento = pf.rendimento + sem.rendimento;
  const base = ganhos - cedido - indenizacoes;
  const motivos: MotivoDoTributo[] = [
    { nome: 'A alíquota é maior', nota: `De ${taxa(pis_cofins_companhia)} para ${taxa(contida)} sobre ${compacto(base)}. São ${taxa(total)} já dentro do prêmio`, valor: (contida - pis_cofins_companhia) * base },
    { nome: 'O prêmio conta quando entra', nota: `Entraram ${compacto(a.recebido - ganhos)} que ainda não são prêmio ganho`, valor: contida * (a.recebido - ganhos) },
    { nome: 'A indenização de quem credita não reduz', nota: `${compacto(deQuemCredita)} por ano, já sem salvados`, valor: contida * deQuemCredita },
    { nome: 'O rendimento das reservas entra', nota: `${compacto(rendimento)}, a parte de quem não credita`, valor: contida * rendimento },
    { nome: 'O resseguro cedido não reduz', nota: `${compacto(cedido)}, já sem o que a resseguradora devolveu`, valor: contida * cedido },
    { nome: 'A comissão passa a reduzir', nota: `${compacto(CONTAS.comissoes)}, com a nota do corretor`, valor: -contida * CONTAS.comissoes },
    { nome: 'As compras dão crédito', nota: 'Serviços, instalações e publicidade', valor: -a.credito_usado },
    ...(c.reajuste ? [{ nome: 'O prêmio reajustado paga mais', nota: `Reajuste de ${taxa(c.reajuste / 100)}, já sem a comissão sobre ele`, valor: r.companhia.apuracao.a_recolher - a.a_recolher }] : []),
  ].map((m) => ({ ...m, valor: r2(m.valor) }));
  // Cada mês arredonda a própria base. Os centavos vão para a alíquota, e um resto maior vem de mês com base negativa.
  const resto = r2(r.companhia.apuracao.a_recolher - a.pis_cofins_hoje - motivos.reduce((s, m) => s + m.valor, 0));
  if (Math.abs(resto) < 1000) motivos[0].valor = r2(motivos[0].valor + resto);
  else motivos.push({ nome: 'O mês negativo passa a descontar', nota: 'Vira base negativa e reduz os meses seguintes. Para hoje, não foi localizada regra igual', valor: resto });
  return motivos;
}

/**
 * Os contratos de exemplo pelo IOF que o cliente deixa de pagar. É o espaço que o preço ganha em março.
 * O tributo da companhia vem por R$ 100 de prêmio, para comparar contratos de tamanhos diferentes.
 */
export const ESPACO_POR_PRODUTO = listaDe('seguradora')
  .map(({ p, hoje, nova }) => ({ id: p.id, nome: p.nome, credita: p.perfil !== 'sem_credito', iof: p.iof ?? 0, hoje, nova }))
  .sort((a, b) => b.iof - a.iof);
/** Abaixo disso, o fim do IOF quase não aparece no preço. */
const semEspaco = ESPACO_POR_PRODUTO.filter((p) => p.iof < 0.01);

const ISS_DE_REFERENCIA = 0.05;

// ---------- Resseguradora

export const TIPOS = Object.entries(TIPOS_RESSEGURADORA).map(([id, t]) => [id as TipoResseguradora, t.nome] as const);
/** Um mês da GCS Resseguradora, em valores redondos escolhidos pela plataforma. Prêmio e compras em milhares de reais. */
export const RESSEGURADORA = { premio: 10_000, retrocessao: 20, sinistro: 50, compras: 500, regulares: 80, tipo: 0 };
export type CenarioResseguradora = typeof RESSEGURADORA;
export const LIMITES_RESSEGURADORA: Limites<CenarioResseguradora> = { premio: [1000, 50_000], retrocessao: [0, 90], sinistro: [0, 150], compras: [0, 5000], regulares: [0, 100], tipo: [0, TIPOS.length - 1, 1] };

export function resseguradoraCom(c: CenarioResseguradora) {
  const premios_aceitos = c.premio * 1000;
  const retrocessao = (premios_aceitos * c.retrocessao) / 100;
  const sinistros = ((premios_aceitos - retrocessao) * c.sinistro) / 100;
  return { premios_aceitos, retrocessao, sinistros, compras: c.compras * 1000, tipo: TIPOS[c.tipo][0], ...calcularResseguradora({ premios_aceitos, retrocessao, sinistros, compras_pagas: c.compras * 1000, fracao_regular: c.regulares / 100, tipo: TIPOS[c.tipo][0] }) };
}

/** Os contratos de resseguro de exemplo: o que pagavam, a parte paga por quem cede e o crédito que passam a ter. */
export const CONTRATOS_DE_RESSEGURO = produtosDe('resseguradora').map((p) => {
  const v = vidaDe('resseguradora', p);
  return { id: p.id, nome: p.nome, quem: p.quem, hoje: v.hoje, importacao: v.importacao, credito: v.credito };
});

// ---------- Corretora

export const REGIMES_DA_CORRETORA = (['simples', 'hibrido', 'presumido', 'real'] as const).map((r) => [r, NOMES_REGIME[r]] as const);
/** Um mês da GCS Corretora. "dentro" vale 1 quando a companhia mantém o total pago. */
export const CORRETORA = { comissao: 50_000, regime: 0, iss: 5, dentro: 0, compras: 0 };
export type CenarioCorretora = typeof CORRETORA;
export const LIMITES_CORRETORA: Limites<CenarioCorretora> = { comissao: [5000, 400_000], regime: [0, 3, 1], iss: [2, 5], dentro: [0, 1, 1], compras: [0, 50_000] };

export const regimeDe = (c: CenarioCorretora): Regime => REGIMES_DA_CORRETORA[c.regime][0];
const modoDe = (c: CenarioCorretora): Modo => (c.dentro ? 'dentro' : 'fora');
export const mesDaCorretora = (c: CenarioCorretora, regime: Regime, ano: number, modo = modoDe(c)) =>
  calcularCorretor({ comissao: c.comissao, regime, ano, aliquota_iss: c.iss / 100, modo, credito_compras: ano < 2027 || regime === 'simples' ? 0 : creditoDeCompras({ compras_pagas: c.compras, fracao_regular: 1 }).total });
export function corretoraCom(c: CenarioCorretora) {
  const regime = regimeDe(c);
  // O híbrido só existe a partir de 2027. Hoje a mesma empresa paga tudo no DAS.
  const hoje = mesDaCorretora(c, regime === 'hibrido' ? 'simples' : regime, 2026);
  return { regime, hoje, nova: mesDaCorretora(c, regime, 2027) };
}

// ---------- Os números das decisões

export interface NumeroDaDecisao {
  valor: string;
  nome: string;
}
const compacto = (x: number) => (Math.abs(x) >= 1e6 ? `${reais(x / 1e6, 1)}\u00a0mi` : Math.abs(x) >= 10_000 ? `${reais(x / 1000, 0)}\u00a0mil` : reais(x, x && Math.abs(x) < 100 ? 2 : 0));

export function numerosDaSeguradora(c: CenarioSeguradora, x: ResultadoSeguradora): Record<string, NumeroDaDecisao> {
  const [, , comCredito] = x.companhia.carteira.grupos;
  const tributo = CONTAS.comissoes * aliquotaCorretagem(c.ano) * (1 - ISS_DE_REFERENCIA);
  return {
    ...(x.reajuste_neutro !== null && { reajuste_neutro: { valor: pct(x.reajuste_neutro), nome: 'de reajuste no prêmio devolve o lucro de hoje' } }),
    produtos_sem_espaco: { valor: `${semEspaco.length} de ${ESPACO_POR_PRODUTO.length}`, nome: 'contratos de exemplo pagam menos de 1% de IOF, e o reajuste aparece inteiro no preço' },
    indenizacao_sem_deducao: { valor: compacto(comCredito.sinistro - comCredito.salvados), nome: 'de indenização por ano a empresas que creditam, já sem salvados. Ela não reduz a base' },
    tributo_das_comissoes: { valor: compacto(tributo), nome: 'por ano, se a companhia somar o tributo a todas as comissões' },
    perda_na_cessao: { valor: compacto(Math.max(0, CONTAS.resseguro_cedido - CONTAS.recuperacao_resseguro) * ALIQUOTAS.regra_atual.pis_cofins_companhia), nome: 'por ano, que a cessão deixa de reduzir em PIS e Cofins' },
    premios_a_receber: { valor: compacto(CONTAS.premios_a_receber), nome: 'em parcelas a receber no começo do ano' },
    tributo_por_mes: { valor: compacto(x.companhia.apuracao.a_recolher / 12), nome: 'de IBS e CBS por mês, em média' },
  };
}
export function numerosDaResseguradora(c: CenarioResseguradora): Record<string, NumeroDaDecisao> {
  const x = resseguradoraCom(c);
  return {
    tributo_do_mes_hoje: x.importacao_hoje ? { valor: compacto(x.importacao_hoje), nome: 'de PIS e Cofins de importação por mês, que quem cede deixa de pagar' } : { valor: compacto(x.hoje), nome: 'de PIS e Cofins por mês, que acabam em março' },
    credito_do_mes: { valor: compacto(x.saldo_credor), nome: 'de saldo a receber por mês' },
    credito_por_mil: { valor: reais(creditoDeCompras({ compras_pagas: 1000, fracao_regular: 1 }).total), nome: 'de crédito em cada R$ 1.000 de nota do regime regular' },
  };
}
export function numerosDaCorretora(c: CenarioCorretora): Record<string, NumeroDaDecisao> {
  const [das, hibrido] = [mesDaCorretora(c, 'simples', 2027), mesDaCorretora(c, 'hibrido', 2027)];
  const regime = regimeDe(c);
  const fora = mesDaCorretora(c, regime === 'simples' ? 'hibrido' : regime, 2027, 'fora');
  return {
    ...(das && hibrido && { diferenca_do_hibrido: { valor: comSinal(hibrido.liquido - das.liquido, compacto), nome: `por mês no híbrido, com o tributo ${c.dentro ? 'dentro do total de hoje' : 'somado à comissão'}` } }),
    ...(fora && { tributo_da_comissao: { valor: compacto(fora.destaque), nome: 'por mês de IBS e CBS sobre a comissão, fora do DAS' } }),
    custo_da_pj: { valor: reais(EMPRESA_QUE_CREDITA.novo), nome: `por R$ 100 de prêmio, para a empresa que credita, se a companhia mantiver o preço. Hoje são ${reais(EMPRESA_QUE_CREDITA.hoje)}` },
  };
}

// ---------- A mesma leitura para qualquer frente

type Valores = Record<string, number>;
export const CENARIOS = {
  seguradora: [SEGURADORA, LIMITES_SEGURADORA],
  resseguradora: [RESSEGURADORA, LIMITES_RESSEGURADORA],
  corretora: [CORRETORA, LIMITES_CORRETORA],
} as unknown as Record<FrenteId, readonly [padrao: Valores, limites: Limites<Valores>]>;

/** Decisões, riscos e perguntas que valem para o cenário escolhido. */
export function pautaDe(frente: FrenteId, valores: Valores) {
  const semCredito = frente === 'resseguradora' && !TIPOS_RESSEGURADORA[TIPOS[(valores as CenarioResseguradora).tipo][0]].credito_no_pais;
  const vale = (x: { so_com_credito?: boolean }) => !(semCredito && x.so_com_credito);
  const { decisoes, riscos, perguntas } = EXECUTIVO[frente];
  return { decisoes: decisoes.filter(vale), riscos: riscos.filter(vale), perguntas: perguntas.filter(vale) };
}

export function numerosDe(frente: FrenteId, valores: Valores): Record<string, NumeroDaDecisao> {
  if (frente === 'corretora') return numerosDaCorretora(valores as CenarioCorretora);
  if (frente === 'resseguradora') return numerosDaResseguradora(valores as CenarioResseguradora);
  return numerosDaSeguradora(valores as CenarioSeguradora, seguradoraCom(valores as CenarioSeguradora));
}

export interface Folha {
  titulo: string;
  /** Nome, hoje e regra nova, já escritos. */
  numeros: [nome: string, hoje: string, nova: string][];
  frases: string[];
  hipoteses: string[];
}
const verbo = (antes: number, depois: number) => (Math.abs(depois - antes) < 0.005 ? 'fica em' : depois < antes ? 'cai para' : 'sobe para');

/** O que vai na folha da reunião. Só números do cenário e frases que valem para qualquer valor dele. */
export function folhaDe(frente: FrenteId, valores: Valores): Folha {
  if (frente === 'seguradora') {
    const c = valores as CenarioSeguradora;
    const r = seguradoraCom(c);
    const { hoje, nova, apuracao: a, carteira } = r.companhia;
    const [pf, , credita] = carteira.grupos.map(custoPor100);
    const neutro = r.reajuste_neutro === null ? '' : ` Um reajuste de ${pct(r.reajuste_neutro)} devolve o lucro de hoje.`;
    return {
      titulo: `O tributo da companhia ${verbo(a.pis_cofins_hoje, a.a_recolher)} ${compacto(a.a_recolher)} por ano`,
      numeros: [
        ['Tributo da companhia no ano', compacto(a.pis_cofins_hoje), compacto(a.a_recolher)],
        ['Lucro do ano', compacto(hoje.dre.lucro), compacto(nova.dre.lucro)],
        ['Preço para quem não credita, por R$ 100 de prêmio', reais(pf.hoje), reais(pf.novo)],
        ['Caixa gerado no ano', compacto(hoje.caixa_do_ano), compacto(nova.caixa_do_ano)],
      ],
      frases: [
        `PIS e Cofins contam o prêmio aos poucos, conforme o risco corre. IBS e CBS contam o prêmio inteiro quando o dinheiro entra, com ${taxa(aliquotaFinanceira(c.ano).total)} no lugar de ${taxa(ALIQUOTAS.regra_atual.pis_cofins_companhia)}.`,
        c.reajuste ? `Neste cenário o prêmio sobe ${taxa(c.reajuste / 100)}.${neutro}` : `Neste cenário o prêmio não muda.${neutro}`,
        `O IOF era do cliente e acaba. A empresa que credita passa a pagar ${reais(credita.novo)} por R$ 100 de prêmio de hoje. Com IOF, são ${reais(credita.hoje)}.`,
        `${semEspaco.length} dos ${ESPACO_POR_PRODUTO.length} contratos de exemplo pagam menos de 1% de IOF. Neles, o reajuste aparece inteiro no preço.`,
      ],
      hipoteses: [`Ano de ${c.ano}, com doze meses na regra nova e as mesmas vendas.`, `${c.pj}% do prêmio vem de empresas, e ${c.credita}% dele de empresas que creditam.`, 'O tributo da comissão não está somado.'],
    };
  }
  if (frente === 'resseguradora') {
    const c = valores as CenarioResseguradora;
    const x = resseguradoraCom(c);
    return {
      titulo: x.saldo_credor ? `As compras devolvem ${compacto(x.saldo_credor)} por mês` : 'O contrato fica sem tributo, e as compras não dão crédito',
      numeros: [
        x.importacao_hoje ? ['PIS e Cofins de importação, pagos por quem cede', compacto(x.importacao_hoje), compacto(0)] : ['Tributo do mês sobre o contrato', compacto(x.hoje), compacto(0)],
        ['Saldo de crédito a receber no mês', compacto(0), compacto(x.saldo_credor)],
      ],
      frases: [
        'Resseguro e retrocessão têm alíquota zero. PIS e Cofins acabam em março.',
        `A companhia que cede deixa de reduzir a própria base com o prêmio cedido e tende a pedir desconto.${x.importacao_hoje ? ' O que ela economiza na importação diminui esse pedido.' : ''}`,
        x.saldo_credor ? 'O crédito volta em dinheiro. O primeiro pedido pode levar até 180 dias.' : 'A conta só dá crédito das compras à resseguradora local, porque não foi localizada orientação para as outras.',
      ],
      hipoteses: [`Resseguradora ${TIPOS[c.tipo][1].replace(/^./, (l) => l.toLowerCase())}.`, `Mês com ${compacto(x.premios_aceitos)} de prêmio aceito, ${c.retrocessao}% de retrocessão e sinistro de ${c.sinistro}% do prêmio retido.`, `Compras de ${compacto(x.compras)}, com ${c.regulares}% de fornecedores do regime regular.`],
    };
  }
  const c = valores as CenarioCorretora;
  const { regime, hoje, nova } = corretoraCom(c);
  if (!hoje || !nova) return { titulo: 'Essa receita não cabe no Simples', numeros: [], frases: ['O teto é de R$ 4,8 milhões por ano. Mude a comissão ou o regime em Impacto.'], hipoteses: [] };
  return {
    titulo: `A comissão líquida do mês ${verbo(hoje.liquido, nova.liquido)} ${reais(nova.liquido, 0)}`,
    numeros: [
      ['Fica na corretora, antes de IR e custos', reais(hoje.liquido, 0), reais(nova.liquido, 0)],
      ['A companhia paga pela nota', reais(hoje.total_pago, 0), reais(nova.total_pago, 0)],
      ['O cliente empresa credita', reais(0, 0), reais(nova.credito_cliente, 0)],
    ],
    frases: [
      'Fora do DAS, a corretagem paga 8,85% de IBS e CBS em 2027, porque ainda convive com o ISS.',
      regime === 'simples'
        ? 'No Simples com tudo no DAS, a nota não leva tributo somado, e a companhia paga o mesmo total.'
        : c.dentro ? 'Neste cenário, a companhia mantém o total pago, e o tributo sai da comissão.' : 'Neste cenário, a companhia soma o tributo à comissão.',
      'O crédito da comissão é do cliente empresa do regime regular, desde que ele apareça na nota.',
    ],
    hipoteses: [`Regime: ${NOMES_REGIME[regime]}. Comissão de ${reais(c.comissao, 0)} por mês.`, `ISS de ${pct(c.iss / 100)} fora do Simples. Compras com nota: ${reais(c.compras, 0)}.`],
  };
}
