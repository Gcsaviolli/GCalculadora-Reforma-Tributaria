// Espelho de motor/vida.py. ferramentas/conferir_paridade.py confere os dois.
// O arquivo regras/movimentos.json diz o que cada movimento faz na base. Hoje o prêmio conta aos poucos, conforme o risco corre. Na regra
// nova ele conta inteiro quando é recebido. O tributo de uma etapa pode ser negativo: a lei apura pelo total do mês da companhia, e a dedução
// abate o de outros contratos.
import movimentosJson from '@regras/movimentos.json';
import { creditoDeCompras, importacaoNoResseguro, TIPOS_RESSEGURADORA, type TipoResseguradora } from './apuracao';
import { diario, lancamento, r2, soma, tributoComSinal, type Lancamento, type Partida } from './base';
import { calcularCorretor, type Modo, type Regime } from './corretor';
import { ALIQUOTAS, aliquotaFinanceira } from './regras';

export type Frente = 'seguradora' | 'resseguradora';
export interface RegraMovimento {
  nome: string;
  nova: number | Record<string, number>;
  hoje: number;
  /** Prêmio que entra ou sai. É sobre ele que o segurado paga IOF hoje. */
  entrada: number;
  /** Valor que acompanha o preço do seguro, como a comissão. */
  preco: number;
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
  /** Meses que correram desde a etapa anterior e os que faltavam. Dois números iguais fecham a vigência depois dos movimentos da etapa. */
  corrido?: [correram: number, faltavam: number];
}
export interface MovimentoCalculado {
  classe: string;
  valor: number;
  /** O que entra na conta nova, ainda com o tributo dentro. */
  margem: number;
  base: number;
  novo: number;
  credito: number;
  base_hoje: number;
  /** PIS e Cofins de quem assume o risco. */
  hoje: number;
  /** Pago pelo segurado. */
  iof: number;
  /** PIS e Cofins de importação, pagos por quem cede o risco ao exterior. */
  importacao: number;
}
export interface EtapaCalculada {
  ano: number;
  aliquota: number;
  movimentos: MovimentoCalculado[];
  entrada: number;
  margem: number;
  base: number;
  novo: number;
  credito: number;
  hoje: number;
  estimado: number;
  acumulado_novo: number;
  acumulado_hoje: number;
  lancamentos: Lancamento[];
}

const somar = <K extends string>(itens: Record<K, number>[], campo: K) => r2(soma(itens.map((x) => x[campo])));

/** Lançamento em que o valor negativo troca de lado. */
function registrar(evento: string, base: string, debito: Partida[], credito: Partida[]): Lancamento {
  if (soma(debito.map(([, v]) => v)) >= 0) return lancamento(evento, base, debito, credito);
  const inverter = (lado: Partida[]) => lado.map(([c, v]): Partida => [c, -v]);
  return lancamento(evento, base, inverter(credito), inverter(debito));
}

export interface EntradaVida {
  frente: Frente;
  perfil: string;
  etapas: EntradaEtapa[];
  iof?: number;
  /** Parte do prêmio que a companhia espera ver na base. Separa, no recebimento, o tributo da receita. */
  margem_estimada?: number;
}

/**
 * Soma, etapa por etapa, o que a companhia paga pelo contrato na regra de hoje e na regra nova.
 * O IOF é do segurado e o PIS e a Cofins de importação são da cedente. Ficam fora do tributo da companhia.
 */
export function calcularVida({ frente, perfil, etapas, iof = 0, margem_estimada = 1 }: EntradaVida) {
  const regra = MOVIMENTOS[frente];
  if (!regra) throw new Error(`Frente desconhecida: ${frente}`);
  if (!(perfil in regra.perfis)) throw new Error(`Perfil desconhecido: ${perfil}`);
  const resseguro = frente === 'resseguradora' ? TIPOS_RESSEGURADORA[perfil as TipoResseguradora] : null;
  const pisCofins = resseguro ? resseguro.pis_cofins : ALIQUOTAS.regra_atual.pis_cofins_companhia;
  const tomaCredito = resseguro ? resseguro.credito_no_pais : true;
  let [aGanhar, provisao, acumulado_novo, acumulado_hoje, pesoDoPreco] = [0, 0, 0, 0, 0];
  const saida: EtapaCalculada[] = etapas.map((etapa) => {
    const aliquota = resseguro ? 0 : aliquotaFinanceira(etapa.ano).total;
    const [correram, faltavam] = etapa.corrido ?? [0, 1];
    if (!(correram >= 0 && correram <= faltavam)) throw new Error('Os meses que correram não podem passar dos que faltavam');
    const itens = [...etapa.movimentos];
    if (correram) itens.splice(correram < faltavam ? 0 : itens.length, 0, ['vigencia', correram / faltavam]);
    const movimentos: MovimentoCalculado[] = [];
    const lancs: Lancamento[] = [];
    let [entrada, estimado] = [0, 0];
    for (const [classe, bruto] of itens) {
      const m = regra.movimentos[classe];
      let valor = bruto;
      if (classe === 'vigencia') {
        valor = r2(aGanhar * bruto);
        const liberado = r2(provisao * bruto);
        [aGanhar, provisao] = [r2(aGanhar - valor), r2(provisao - liberado)];
        if (!valor) continue;
        lancs.push(registrar(m.nome, 'O risco correu, e o prêmio guardado vira resultado.', [['ppng', liberado]], [['variacao_ppng', liberado]]));
      }
      const credito = m.compra && tomaCredito ? creditoDeCompras({ compras_pagas: valor, fracao_regular: 1 }).total : 0;
      const margem = r2(valor * (typeof m.nova === 'number' ? m.nova : m.nova[perfil]));
      const base_hoje = r2(valor * m.hoje);
      const doCliente = r2(valor * m.entrada);
      const base = r2(margem / (1 + aliquota));
      movimentos.push({ classe, valor: r2(valor), margem, base, novo: tributoComSinal(base, aliquota), credito, base_hoje, hoje: tributoComSinal(base_hoje, pisCofins), iof: tributoComSinal(doCliente, iof), importacao: resseguro?.cedente_importa ? importacaoNoResseguro(doCliente) : 0 });
      pesoDoPreco += (valor * m.preco) / (1 + aliquota);
      if (m.entrada) {
        // O prêmio entra líquido do tributo estimado, que fica no passivo, e vai inteiro para a provisão.
        const parte = tributoComSinal(r2((doCliente * margem_estimada) / (1 + aliquota)), aliquota);
        const liquido = r2(doCliente - parte);
        [entrada, estimado, aGanhar, provisao] = [r2(entrada + doCliente), r2(estimado + parte), r2(aGanhar + doCliente), r2(provisao + liquido)];
        lancs.push(registrar(m.nome, parte ? 'O tributo que está dentro do prêmio vai para o passivo, por estimativa.' : '', [['bancos', doCliente]], [['premios', liquido], ['estimado', parte]]));
        lancs.push(registrar('Provisão de prêmios não ganhos', 'O dinheiro entrou, mas o risco ainda vai correr.', [['variacao_ppng', liquido]], [['ppng', liquido]]));
      } else if (classe !== 'vigencia') {
        lancs.push(lancamento(m.nome, credito ? 'O tributo da nota vira direito.' : '', [[m.debito, r2(valor - credito)], ['recuperar', credito]], [[m.credito, valor]]));
      }
    }
    const [novo, credito, hoje] = [somar(movimentos, 'novo'), somar(movimentos, 'credito'), somar(movimentos, 'hoje')];
    lancs.push(registrar('Aferição da etapa', 'O valor apurado sai da conta estimada e vai para a conta a recolher.', [['estimado', novo]], [['recolher', novo]]));
    acumulado_novo = r2(acumulado_novo + novo - credito);
    acumulado_hoje = r2(acumulado_hoje + hoje);
    return { ano: etapa.ano, aliquota, movimentos, entrada, margem: somar(movimentos, 'margem'), base: somar(movimentos, 'base'), novo, credito, hoje, estimado, acumulado_novo, acumulado_hoje, lancamentos: diario(lancs) };
  });
  const todos = saida.flatMap((e) => e.movimentos);
  const [entradas, estimado, novo] = [somar(saida, 'entrada'), somar(saida, 'estimado'), somar(saida, 'novo')];
  const [doIof, importacao] = [somar(todos, 'iof'), somar(todos, 'importacao')];
  const diferenca = r2(acumulado_novo - acumulado_hoje);
  return {
    etapas: saida,
    hoje: acumulado_hoje,
    margem: somar(saida, 'margem'),
    base: somar(saida, 'base'),
    novo,
    credito: somar(saida, 'credito'),
    liquido: acumulado_novo,
    diferenca,
    estimado,
    ajuste_da_estimativa: r2(estimado - novo),
    entradas,
    iof: doIof,
    importacao,
    cliente_hoje: r2(entradas + doIof + importacao),
    cliente_novo: entradas,
    credito_do_cliente: perfil === 'com_credito' ? Math.max(0, novo) : 0,
    /** O reajuste do prêmio que devolve a companhia ao que ela tem hoje. A comissão acompanha o prêmio. */
    reajuste_neutro: pesoDoPreco > 0 ? diferenca / pesoDoPreco : null,
  };
}
export type Vida = ReturnType<typeof calcularVida>;

export interface EntradaVidaCorretor {
  etapas: { ano: number; movimentos: number[] }[];
  regime?: Regime;
  receita_mensal?: number;
  aliquota_iss?: number;
  modo?: Modo;
}

/**
 * A comissão de um contrato, da venda ao encerramento. As alíquotas saem do mês inteiro do corretor.
 * Em "fora" a companhia soma o tributo à comissão. Em "dentro" ela paga o mesmo total, e o tributo sai da comissão.
 */
export function calcularVidaCorretor({ etapas, regime = 'simples', receita_mensal = 50000, aliquota_iss = 0.05, modo = 'fora' }: EntradaVidaCorretor) {
  const doMes = (ano: number) => calcularCorretor({ comissao: receita_mensal, regime, ano, aliquota_iss, modo });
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
    const pago = modo === 'dentro' ? comissao : r2(comissao + destaque);
    const fica_hoje = r2(comissao - hoje);
    const fica_novo = r2(pago - novo);
    acumulado_hoje = r2(acumulado_hoje + fica_hoje);
    acumulado_novo = r2(acumulado_novo + fica_novo);
    saida.push({ ano: etapa.ano, comissao, hoje, novo, destaque, pago, fica_hoje, fica_novo, acumulado_hoje, acumulado_novo, credito_cliente: r2(parte * mes.credito_cliente) });
  }
  return {
    etapas: saida,
    comissao: somar(saida, 'comissao'),
    hoje: somar(saida, 'hoje'),
    novo: somar(saida, 'novo'),
    destaque: somar(saida, 'destaque'),
    pago: somar(saida, 'pago'),
    credito_cliente: somar(saida, 'credito_cliente'),
    fica_hoje: acumulado_hoje,
    fica_novo: acumulado_novo,
    diferenca: r2(acumulado_novo - acumulado_hoje),
  };
}
export type VidaCorretor = NonNullable<ReturnType<typeof calcularVidaCorretor>>;
