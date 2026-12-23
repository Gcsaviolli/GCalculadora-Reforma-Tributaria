import { diario, lancamento, r2, tributo, type Lancamento, type Partida } from './base';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, fracaoIss, seis } from './regras';

export const REGIMES = ['pf', 'simples', 'hibrido', 'presumido', 'real'] as const;
export type Regime = (typeof REGIMES)[number];
export type Modo = 'fora' | 'dentro';
const FRACAO_ESTORNO = 0.02;

export interface ResultadoSimples {
  faixa: number;
  aliquota_efetiva: number;
  aliquota_iss: number;
  aliquota_ibs_cbs: number;
  iss_fora: boolean;
}

/** Anexo III. Devolve null acima do teto do Simples. */
export function simplesNacional({ receita_anual, ano }: { receita_anual: number; ano: number }): ResultadoSimples | null {
  const regra = ALIQUOTAS.simples_anexo_iii;
  const indice = regra.faixas.findIndex((f) => receita_anual <= f.teto);
  if (indice < 0 || receita_anual <= 0) return null;
  const f = regra.faixas[indice];
  const nominal = ano < 2027 ? f.aliquota_2026 : f.aliquota_2027;
  const efetiva = (nominal * receita_anual - f.deducao) / receita_anual;
  const issCheio = efetiva * f.iss;
  const iss = Math.min(issCheio, regra.teto_iss);
  // O ISS acima de 5% é repartido entre os tributos federais, na proporção de cada um.
  const excesso = issCheio - iss;
  const novo = ano < 2027 ? 0 : efetiva * (f.cbs + f.ibs) + (excesso * f.cbs) / (1 - f.iss - f.ibs);
  return { faixa: indice + 1, aliquota_efetiva: efetiva, aliquota_iss: iss, aliquota_ibs_cbs: novo, iss_fora: indice === regra.faixas.length - 1 };
}

export interface EntradaCorretor {
  comissao: number;
  regime?: Regime;
  ano?: number;
  aliquota_iss?: number;
  modo?: Modo;
  credito_compras?: number;
  credito_pis_cofins?: number;
}

export interface ResultadoCorretor {
  regime: Regime;
  ano: number;
  modo: Modo;
  valor: number;
  destaque: number;
  cbs: number | null;
  ibs: number | null;
  total_pago: number;
  iss: number;
  guia: number;
  credito_usado: number;
  recolhe: number;
  liquido: number;
  credito_cliente: number;
  carga: number;
  faixa: number | null;
  aliquota_efetiva: number;
  iss_da_base: number;
  nano: boolean;
  duvida: boolean;
  lancamentos: Lancamento[];
}

/** Divide o tributo em CBS e IBS só quando a divisão está na norma. */
function separar(valor: number, ano: number): [number | null, number | null] {
  const a = aliquotaFinanceira(ano);
  if (a.ibs === null) return [null, null];
  const ibs = r2((valor * a.ibs) / aliquotaCorretagem(ano));
  return [r2(valor - ibs), ibs];
}

/** Um mês de comissão. ano=2026 representa a regra atual, que vale até fevereiro de 2027. */
export function calcularCorretor({ comissao, regime = 'simples', ano = 2027, aliquota_iss = 0.05, modo = 'fora', credito_compras = 0, credito_pis_cofins = 0 }: EntradaCorretor): ResultadoCorretor | null {
  if (comissao <= 0 || aliquota_iss < 0 || aliquota_iss > 0.05) throw new Error('Comissão deve ser positiva e ISS deve ficar entre 0 e 5%');
  const atual = ano < 2027;
  const aliq = atual ? 0 : aliquotaCorretagem(ano);
  const receita = 12 * comissao;

  let faixa: number | null = null;
  let efetiva = 0;
  let issFora = aliquota_iss * fracaoIss(ano);
  let issDaBase = issFora;
  let guia = 0;
  let creditoDas = 0;
  let nano = false;
  let duvida = false;
  let destaca: boolean;

  if (regime === 'simples' || regime === 'hibrido') {
    const s = simplesNacional({ receita_anual: receita, ano });
    if (!s) return null;
    faixa = s.faixa;
    efetiva = s.aliquota_efetiva;
    issFora = s.iss_fora ? issFora : 0;
    issDaBase = issFora + s.aliquota_iss;
    guia = efetiva;
    if (!atual && regime === 'hibrido') guia = efetiva - s.aliquota_ibs_cbs;
    else if (!atual) {
      const ibsExtra = s.iss_fora ? ALIQUOTAS.simples_anexo_iii.ibs_fora_sexta_faixa * (1 - issFora) : 0;
      guia = efetiva + ibsExtra;
      creditoDas = s.aliquota_ibs_cbs + ibsExtra;
    }
    destaca = !atual && regime === 'hibrido';
  } else if (regime === 'pf') {
    const pf = ALIQUOTAS.pessoa_fisica;
    nano = !atual && receita < pf.limite_condicionado;
    duvida = nano && receita >= pf.limite_certo;
    destaca = !atual && !nano;
  } else {
    const r = ALIQUOTAS.regra_atual;
    if (atual) guia = (regime === 'real' ? r.pis_cofins_real : r.pis_cofins_presumido) * (1 - issFora);
    destaca = !atual;
  }

  const fator = destaca ? aliq * (1 - issDaBase) : 0;
  const dentro = destaca && modo === 'dentro';
  const valor = r2(dentro ? comissao / (1 + fator) : comissao);
  const destaque = r2(dentro ? comissao - valor : comissao * fator);
  const iss = r2(valor * issFora);
  let guiaValor = r2(valor * guia);
  if (atual && regime === 'real') guiaValor = r2(Math.max(0, guiaValor - credito_pis_cofins));
  const usado = destaca ? r2(Math.min(destaque, credito_compras)) : 0;
  const recolhe = r2(destaque - usado);
  const [cbs, ibs] = destaca ? separar(destaque, ano) : [0, 0];

  const saida: ResultadoCorretor = {
    regime,
    ano,
    modo,
    valor,
    destaque,
    cbs,
    ibs,
    total_pago: r2(valor + destaque),
    iss,
    guia: guiaValor,
    credito_usado: usado,
    recolhe,
    // O crédito das compras já foi pago ao fornecedor. Usá-lo devolve esse dinheiro ao corretor.
    liquido: r2(valor - iss - guiaValor + usado),
    credito_cliente: destaca ? destaque : r2(valor * creditoDas),
    carga: r2(iss + guiaValor + recolhe),
    faixa,
    aliquota_efetiva: efetiva,
    iss_da_base: issDaBase,
    nano,
    duvida,
    lancamentos: [],
  };
  if (regime !== 'pf') saida.lancamentos = diarioCorretor(saida, credito_pis_cofins);
  return saida;
}

/** Mês da corretora, com 2% das apólices canceladas como exemplo. */
function diarioCorretor(x: ResultadoCorretor, creditoPisCofins: number): Lancamento[] {
  const atual = x.ano < 2027;
  const noSimples = x.regime === 'simples' || x.regime === 'hibrido';
  const { valor, destaque, iss } = x;
  const fracaoIbs = x.ibs === null || !destaque ? 0 : x.ibs / destaque;
  const partir = (v: number) => {
    const ibs = r2(v * fracaoIbs);
    return [ibs, r2(v - ibs)];
  };
  const [ibs, cbs] = partir(destaque);
  const est = r2(valor * FRACAO_ESTORNO);
  const estTrib = r2(destaque * FRACAO_ESTORNO);
  const [estIbs, estCbs] = partir(estTrib);
  const guia = r2(x.guia * (1 - FRACAO_ESTORNO));
  const issMes = r2(iss * (1 - FRACAO_ESTORNO));
  const credito = r2(Math.min(x.credito_usado, destaque - estTrib));
  const [credIbs, credCbs] = partir(credito);
  const aReceber = r2(valor + destaque);
  const recebido = r2(aReceber - est - estTrib);
  const pagarIbs = r2(ibs - estIbs - credIbs);
  const pagarCbs = r2(cbs - estCbs - credCbs);

  const nota = destaque
    ? 'Tributo destacado vai para o passivo e não é receita.'
    : noSimples && !atual
      ? 'No DAS, a receita fica pelo valor total, com IBS e CBS dentro.'
      : 'Receita pelo valor da nota.';
  const [contaDeducao, contaGuia] = noSimples ? ['ds', 'sn'] : ['dp', 'pc'];
  const eventoGuia = noSimples ? (x.regime === 'hibrido' && !atual ? 'DAS dos demais tributos' : 'DAS do mês') : 'PIS e Cofins do mês';
  const baseGuia = creditoPisCofins && !noSimples ? 'Já sem os estornos e líquido de créditos.' : 'Já sem os estornos.';
  const creditos: Partida[] = [['ri', credIbs], ['rc', credCbs]];
  return diario([
    lancamento('Notas de comissão emitidas', nota, [['cr', aReceber]], [['sv', valor], ['ib', ibs], ['cb', cbs]]),
    lancamento('Estorno de comissão', 'Exemplo: 2% das apólices canceladas. Reduz também o tributo destacado.', [['dv', est], ['ib', estIbs], ['cb', estCbs]], [['cr', r2(est + estTrib)]]),
    lancamento(eventoGuia, baseGuia, [[contaDeducao, guia]], [[contaGuia, guia]]),
    lancamento('ISS do mês', 'Continua até 2032.', [['di', issMes]], [['mu', issMes]]),
    lancamento('Recebimento das companhias', 'Líquido dos estornos.', [['cx', recebido]], [['cr', recebido]]),
    lancamento('Crédito nas compras', 'Tributo destacado pelo fornecedor, separado da despesa.', creditos, [['fo', credito]]),
    lancamento('Compensação', 'Crédito abate o débito.', [['ib', credIbs], ['cb', credCbs]], creditos),
    lancamento('Pagamento dos tributos', 'No mês seguinte.', [[contaGuia, guia], ['mu', issMes], ['ib', pagarIbs], ['cb', pagarCbs]], [['cx', r2(guia + issMes + pagarIbs + pagarCbs)]]),
  ]);
}

export interface EntradaNota {
  comissao: number;
  regime: Regime;
  ano?: number;
  aliquota_iss?: number;
  modo?: Modo;
  iss_da_base?: number | null;
  destaca?: boolean;
}

export interface ResultadoNota {
  valor: number;
  iss: number;
  base: number;
  cbs: number;
  ibs: number;
  total: number;
}

/** Uma nota de comissão, com cada tributo arredondado como no código da Receita. */
export function calcularNota({ comissao, regime, ano = 2027, aliquota_iss = 0.05, modo = 'fora', iss_da_base = null, destaca = true }: EntradaNota): ResultadoNota {
  const a = aliquotaFinanceira(ano);
  if (a.ibs === null) throw new Error('A nota pede CBS e IBS separados, e a divisão só foi localizada até 2028');
  const fracao = iss_da_base === null ? aliquota_iss * fracaoIss(ano) : iss_da_base;
  const dentro = destaca && modo === 'dentro';
  const valor = r2(dentro ? comissao / (1 + aliquotaCorretagem(ano) * (1 - fracao)) : comissao);
  const iss = regime === 'simples' ? 0 : tributo(valor, fracao);
  const base = r2(valor - iss);
  const ibs = destaca ? tributo(base, a.ibs) : 0;
  const cbs = !destaca ? 0 : dentro ? r2(comissao - valor - ibs) : tributo(base, seis(aliquotaCorretagem(ano) - a.ibs));
  return { valor, iss, base, cbs, ibs, total: r2(valor + cbs + ibs) };
}

export interface EntradaEstorno {
  comissao: number;
  meses_de_vigencia: number;
  iss_da_base?: number;
  ano?: number;
}

/** Apólice cancelada antes de doze meses: comissão devolvida e tributo pago a mais até o ajuste. */
export function calcularEstorno({ comissao, meses_de_vigencia, iss_da_base = 0.05, ano = 2027 }: EntradaEstorno) {
  if (!(meses_de_vigencia >= 0 && meses_de_vigencia <= 12)) throw new Error('Os meses de vigência devem ficar entre 0 e 12');
  const aliq = aliquotaCorretagem(ano);
  const destacado = (valor: number) => tributo(r2(valor - tributo(valor, iss_da_base)), aliq);
  const comissao_devolvida = r2((comissao * (12 - meses_de_vigencia)) / 12);
  const tributo_original = destacado(comissao);
  const tributo_restante = destacado(r2(comissao - comissao_devolvida));
  return { comissao_devolvida, tributo_original, tributo_restante, pago_a_mais: r2(tributo_original - tributo_restante) };
}

export interface EntradaMesPessoaFisica {
  comissao: number;
  ano?: number;
  aliquota_iss?: number;
  modo?: Modo;
}

/** Do recebido ao que sobra, com INSS e imposto de renda retidos. A redução do IR segue a Lei 15.270. */
export function calcularMesPessoaFisica({ comissao, ano = 2027, aliquota_iss = 0.05, modo = 'fora' }: EntradaMesPessoaFisica) {
  const x = calcularCorretor({ comissao, regime: 'pf', ano, aliquota_iss, modo })!;
  const regra = ALIQUOTAS.pessoa_fisica.retencoes;
  const inss = r2(Math.min(x.valor, regra.teto_inss) * regra.inss);
  const base = Math.max(0, x.valor - Math.max(inss, regra.desconto_simplificado));
  const faixa = regra.ir.find((f) => f.ate === null || base <= f.ate)!;
  let imposto = Math.max(0, base * faixa.aliquota - faixa.deducao);
  const red = regra.reducao_ir;
  if (x.valor <= red.isento_ate) imposto = 0;
  else if (x.valor <= red.ate) imposto = Math.max(0, imposto - (red.constante - red.fator * x.valor));
  const ir = r2(imposto);
  return { recebido: x.total_pago, iss: x.iss, ibs_cbs: x.recolhe, inss, ir, sobra: r2(x.liquido - inss - ir) };
}
