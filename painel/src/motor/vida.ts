// Espelho de motor/vida.py. ferramentas/conferir_paridade.py confere os dois.
import movimentosJson from '@regras/movimentos.json';
import { creditoDeCompras, TIPOS_RESSEGURADORA, type TipoResseguradora } from './apuracao';
import { diario, lancamento, r2, tributo, type Lancamento, type Partida } from './base';
import { calcularCorretor, type Regime } from './corretor';
import { ALIQUOTAS, aliquotaFinanceira } from './regras';

export type Frente = 'seguradora' | 'resseguradora' | 'previdencia';
export interface RegraMovimento {
  nome: string;
  nova: number | Record<string, number>;
  hoje: number;
  iof: number;
  entrada: number;
  compra: boolean;
  debito: string;
  credito: string;
  porque: string | Record<string, string>;
  /** Regra nova e regra de hoje, em regras/fundamentos.json. */
  regra: string;
  regra_hoje?: string;
}
export const MOVIMENTOS = movimentosJson as unknown as Record<Frente, { perfis: Record<string, string>; movimentos: Record<string, RegraMovimento> }>;

export interface EntradaEtapa {
  ano: number;
  movimentos: [classe: string, valor: number][];
}
export interface MovimentoCalculado {
  classe: string;
  valor: number;
  base: number;
  novo: number;
  credito: number;
  base_hoje: number;
  pis_cofins: number;
  iof: number;
}
export interface EtapaCalculada {
  ano: number;
  aliquota: number;
  movimentos: MovimentoCalculado[];
  entrada: number;
  base: number;
  novo: number;
  credito: number;
  hoje: number;
  cobrado: number;
  acumulado_novo: number;
  acumulado_hoje: number;
  lancamentos: Lancamento[];
}

/** Tributo com arredondamento simétrico para valores que reduzem a base. */
function comSinal(valor: number, aliquota: number): number {
  const t = tributo(Math.abs(valor), aliquota);
  return valor < 0 && t ? -t : t;
}

const somar = <K extends string>(itens: Record<K, number>[], campo: K) => r2(itens.reduce((s, x) => s + x[campo], 0));

/** O cliente paga uma estimativa. A apuração transfere o valor efetivo para a conta a recolher. */
function registrarTributo(novo: number, cobrado: number, estimado: boolean): Lancamento[] {
  if (!estimado) return [lancamento('IBS e CBS da etapa', 'Somado ao preço. Fica no passivo, fora da receita.', [['bancos', novo]], [['recolher', novo]])];
  const par = (debito: string, credito: string, v: number): [Partida[], Partida[]] => [[[debito, v]], [[credito, v]]];
  return [
    lancamento('IBS e CBS cobrados do cliente', 'Estimativa somada ao prêmio. Fica no passivo.', ...(cobrado > 0 ? par('bancos', 'estimado', cobrado) : par('estimado', 'bancos', -cobrado))),
    lancamento('Apuração da etapa', 'O efetivo aumenta ou diminui o valor a recolher.', ...(novo > 0 ? par('estimado', 'recolher', novo) : par('recolher', 'estimado', -novo))),
  ];
}

export interface EntradaVida {
  frente: Frente;
  perfil: string;
  etapas: EntradaEtapa[];
  iof?: number;
  margem_estimada?: number | null;
}

/** Soma, etapa por etapa, o que o contrato paga pela regra de hoje e pela regra nova. */
export function calcularVida({ frente, perfil, etapas, iof = 0, margem_estimada = null }: EntradaVida) {
  const regra = MOVIMENTOS[frente];
  if (!regra) throw new Error(`Frente desconhecida: ${frente}`);
  if (!(perfil in regra.perfis)) throw new Error(`Perfil desconhecido: ${perfil}`);
  const resseguro = frente === 'resseguradora' ? TIPOS_RESSEGURADORA[perfil as TipoResseguradora] : null;
  const pisCofins = resseguro ? resseguro.pis_cofins : ALIQUOTAS.regra_atual.pis_cofins_companhia;
  const tomaCredito = resseguro ? resseguro.credito_no_pais : true;
  let acumulado_novo = 0;
  let acumulado_hoje = 0;
  const saida: EtapaCalculada[] = etapas.map((etapa) => {
    const aliquota = resseguro ? 0 : aliquotaFinanceira(etapa.ano).total;
    let entrada = 0;
    const lancs: Lancamento[] = [];
    const movimentos = etapa.movimentos.map(([classe, valor]): MovimentoCalculado => {
      const m = regra.movimentos[classe];
      const sinal = typeof m.nova === 'number' ? m.nova : m.nova[perfil];
      const credito = m.compra && tomaCredito ? creditoDeCompras({ compras_pagas: valor, fracao_regular: 1 }).total : 0;
      const base = r2(valor * sinal);
      const base_hoje = r2(valor * m.hoje);
      entrada = r2(entrada + valor * m.entrada);
      lancs.push(lancamento(m.nome, credito ? 'O tributo da nota vira direito.' : '', [[m.debito, r2(valor - credito)], ['recuperar', credito]], [[m.credito, valor]]));
      return { classe, valor: r2(valor), base, novo: comSinal(base, aliquota), credito, base_hoje, pis_cofins: comSinal(base_hoje, pisCofins), iof: comSinal(r2(valor * m.iof), iof) };
    });
    const novo = somar(movimentos, 'novo');
    const credito = somar(movimentos, 'credito');
    const hoje = r2(somar(movimentos, 'pis_cofins') + somar(movimentos, 'iof'));
    const cobrado = margem_estimada === null ? novo : comSinal(r2(entrada * margem_estimada), aliquota);
    acumulado_novo = r2(acumulado_novo + novo - credito);
    acumulado_hoje = r2(acumulado_hoje + hoje);
    return { ano: etapa.ano, aliquota, movimentos, entrada, base: somar(movimentos, 'base'), novo, credito, hoje, cobrado, acumulado_novo, acumulado_hoje, lancamentos: diario([...lancs, ...registrarTributo(novo, cobrado, margem_estimada !== null)]) };
  });
  const todos = saida.flatMap((e) => e.movimentos);
  const entradas = somar(saida, 'entrada');
  const cobrado = somar(saida, 'cobrado');
  const iofTotal = somar(todos, 'iof');
  const novo = somar(saida, 'novo');
  return {
    etapas: saida,
    iof: iofTotal,
    pis_cofins: somar(todos, 'pis_cofins'),
    hoje: acumulado_hoje,
    base: somar(saida, 'base'),
    novo,
    credito: somar(saida, 'credito'),
    liquido: acumulado_novo,
    diferenca: r2(acumulado_novo - acumulado_hoje),
    entradas,
    cobrado,
    ajuste_da_estimativa: r2(cobrado - novo),
    cliente_hoje: r2(entradas + iofTotal),
    cliente_novo: r2(entradas + cobrado),
    credito_do_cliente: perfil === 'com_credito' ? cobrado : 0,
  };
}
export type Vida = ReturnType<typeof calcularVida>;

export interface EntradaVidaCorretor {
  etapas: { ano: number; movimentos: number[] }[];
  regime?: Regime;
  receita_mensal?: number;
  aliquota_iss?: number;
}

/** A comissão de um contrato, da venda ao encerramento. As alíquotas saem do mês inteiro do corretor. */
export function calcularVidaCorretor({ etapas, regime = 'simples', receita_mensal = 50000, aliquota_iss = 0.05 }: EntradaVidaCorretor) {
  const doMes = (ano: number) => calcularCorretor({ comissao: receita_mensal, regime, ano, aliquota_iss });
  const atual = doMes(2026);
  if (!atual) return null;
  let acumulado_hoje = 0;
  let acumulado_novo = 0;
  const saida = [];
  for (const etapa of etapas) {
    const mes = doMes(etapa.ano);
    if (!mes) return null;
    const comissao = r2(etapa.movimentos.reduce((s, v) => s + v, 0));
    const parte = comissao / receita_mensal;
    const hoje = r2(parte * atual.carga);
    const novo = r2(parte * mes.carga);
    const destaque = r2(parte * mes.destaque);
    const fica_hoje = r2(comissao - hoje);
    const fica_novo = r2(comissao + destaque - novo);
    acumulado_hoje = r2(acumulado_hoje + fica_hoje);
    acumulado_novo = r2(acumulado_novo + fica_novo);
    saida.push({ ano: etapa.ano, comissao, hoje, novo, destaque, fica_hoje, fica_novo, acumulado_hoje, acumulado_novo, credito_cliente: r2(parte * mes.credito_cliente) });
  }
  return {
    etapas: saida,
    comissao: somar(saida, 'comissao'),
    hoje: somar(saida, 'hoje'),
    novo: somar(saida, 'novo'),
    destaque: somar(saida, 'destaque'),
    credito_cliente: somar(saida, 'credito_cliente'),
    fica_hoje: acumulado_hoje,
    fica_novo: acumulado_novo,
    diferenca: r2(acumulado_novo - acumulado_hoje),
  };
}
export type VidaCorretor = NonNullable<ReturnType<typeof calcularVidaCorretor>>;
