import { diario, lancamento, r2, tributo, type Lancamento, type Partida } from './base';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaDoServico, aliquotaFinanceira, fracaoIss, ibsForaDoDas, type Servico } from './regras';

export const REGIMES = ['pf', 'simples', 'hibrido', 'presumido', 'real'] as const;
export type Regime = (typeof REGIMES)[number];
export type Modo = 'fora' | 'dentro';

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
  /** Parte da comissão que voltou para a companhia no mês. */
  estorno?: number;
  /** Troca a alíquota de quem não vive de corretagem. Só vale fora do Simples e até 2027. */
  servico?: Servico;
}
/** O mês da corretagem com todos os campos, para as telas que explicam a conta passo a passo. */
export type MesDaCorretagem = Required<Omit<EntradaCorretor, 'servico'>>;

export interface ResultadoCorretor {
  regime: Regime;
  ano: number;
  modo: Modo;
  /** Comissão que ficou, sem o tributo. */
  valor: number;
  estorno: number;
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
  lancamentos: Lancamento[];
}

/** Divide o tributo em CBS e IBS só quando a divisão está na norma. */
function separar(valor: number, total: number, doIbs: number | null): [number | null, number | null] {
  if (doIbs === null) return [null, null];
  const ibs = r2(2 * r2((valor * doIbs) / 2 / total));
  return [r2(valor - ibs), ibs];
}

/** Um mês de comissão, já sem o estorno. ano=2026 representa a regra atual, que vale até fevereiro de 2027. */
export function calcularCorretor({ comissao: dasNotas, regime = 'simples', ano = 2027, aliquota_iss = 0.05, modo = 'fora', credito_compras = 0, credito_pis_cofins = 0, estorno = 0, servico = 'corretagem' }: EntradaCorretor): ResultadoCorretor | null {
  if (dasNotas <= 0 || aliquota_iss < 0 || aliquota_iss > 0.05) throw new Error('Comissão deve ser positiva e ISS deve ficar entre 0 e 5%');
  if (!(estorno >= 0 && estorno < dasNotas)) throw new Error('O estorno não pode ser negativo nem chegar à comissão do mês');
  const comissao = r2(dasNotas - estorno);
  const atual = ano < 2027;
  const noSimples = regime === 'simples' || regime === 'hibrido';
  if (servico !== 'corretagem' && (noSimples || ano > 2027)) throw new Error('Fora da corretagem, a conta só existe fora do Simples e até 2027');
  const [aliq, doIbs] = aliquotaDoServico(servico, Math.max(ano, 2027));
  const receita = 12 * comissao;

  let faixa: number | null = null;
  let efetiva = 0;
  let issFora = aliquota_iss * fracaoIss(ano);
  let issDaBase = issFora;
  let guia = 0;
  let creditoDas = 0;
  let destaca: boolean;

  if (noSimples) {
    const s = simplesNacional({ receita_anual: receita, ano });
    if (!s) return null;
    faixa = s.faixa;
    efetiva = s.aliquota_efetiva;
    issFora = s.iss_fora ? issFora : 0;
    issDaBase = issFora + s.aliquota_iss;
    guia = efetiva;
    if (!atual && regime === 'hibrido') guia = efetiva - s.aliquota_ibs_cbs;
    else if (!atual) {
      const ibsExtra = s.iss_fora ? ibsForaDoDas(ano) * (1 - issFora) : 0;
      guia = efetiva + ibsExtra;
      creditoDas = s.aliquota_ibs_cbs + ibsExtra;
    }
    destaca = !atual && regime === 'hibrido';
  } else if (regime === 'pf') {
    // A dispensa por receita baixa só vale para ocupação da lista do MEI, e a corretagem não está nela.
    destaca = !atual;
  } else {
    const r = ALIQUOTAS.regra_atual;
    if (atual) guia = (regime === 'real' ? r.pis_cofins_real : r.pis_cofins_presumido) * (1 - issFora);
    destaca = !atual;
  }

  const fator = destaca ? aliq * (1 - issDaBase) : 0;
  /** Comissão e tributo. Por dentro, o tributo sai do próprio total. */
  const abrir = (total: number): [number, number] => {
    if (!destaca || modo !== 'dentro') return [r2(total), r2(total * fator)];
    const semTributo = r2(total / (1 + fator));
    return [semTributo, r2(total - semTributo)];
  };
  const [valor, destaque] = abrir(comissao);
  const [devolvido, tributoDevolvido] = abrir(estorno);
  const iss = r2(valor * issFora);
  let guiaValor = r2(valor * guia);
  if (atual && regime === 'real') guiaValor = r2(Math.max(0, guiaValor - credito_pis_cofins));
  const usado = destaca ? r2(Math.min(destaque, credito_compras)) : 0;
  const recolhe = r2(destaque - usado);
  const [cbs, ibs] = destaca ? separar(destaque, aliq, doIbs) : [0, 0];

  const saida: ResultadoCorretor = {
    regime,
    ano,
    modo,
    valor,
    estorno: devolvido,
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
    lancamentos: [],
  };
  if (regime !== 'pf') saida.lancamentos = diarioCorretor(saida, tributoDevolvido, credito_pis_cofins !== 0);
  return saida;
}

/** Mês da corretora. O resultado dos lançamentos é o que a conta do mês diz que fica, antes do crédito das compras. */
function diarioCorretor(x: ResultadoCorretor, tributoDevolvido: number, comCreditoDePis: boolean): Lancamento[] {
  const atual = x.ano < 2027;
  const noSimples = x.regime === 'simples' || x.regime === 'hibrido';
  const { valor, estorno: devolvido, destaque, iss, guia, credito_usado, total_pago: recebido } = x;
  const fracaoIbs = x.ibs === null || !destaque ? 0 : x.ibs / destaque;
  const partir = (v: number) => {
    const ibs = r2(v * fracaoIbs);
    return [ibs, r2(v - ibs)];
  };
  const [ibs, cbs] = partir(destaque);
  const [devIbs, devCbs] = partir(tributoDevolvido);
  const [credIbs, credCbs] = partir(credito_usado);
  const [pagarIbs, pagarCbs] = [r2(ibs - credIbs), r2(cbs - credCbs)];
  const dasNotas = r2(valor + devolvido + destaque + tributoDevolvido);

  const nota = destaque
    ? 'Tributo destacado vai para o passivo e não é receita.'
    : noSimples && !atual
      ? 'No DAS, a receita fica pelo valor total, com IBS e CBS dentro.'
      : 'Receita pelo valor da nota.';
  const [contaDeducao, contaGuia] = noSimples ? ['ds', 'sn'] : ['dp', 'pc'];
  const eventoGuia = noSimples ? (x.regime === 'hibrido' && !atual ? 'DAS dos demais tributos' : 'DAS do mês') : 'PIS e Cofins do mês';
  const baseGuia = comCreditoDePis && !noSimples ? 'Já descontado o crédito do mês.' : 'Sobre a comissão que ficou.';
  const creditos: Partida[] = [['ri', credIbs], ['rc', credCbs]];
  return diario([
    lancamento('Notas de comissão emitidas', nota, [['cr', dasNotas]], [['sv', r2(valor + devolvido)], ['ib', r2(ibs + devIbs)], ['cb', r2(cbs + devCbs)]]),
    lancamento('Estorno de comissão', 'Desconto no extrato. O tributo da nota volta junto.', [['dv', devolvido], ['ib', devIbs], ['cb', devCbs]], [['cr', r2(devolvido + tributoDevolvido)]]),
    lancamento(eventoGuia, baseGuia, [[contaDeducao, guia]], [[contaGuia, guia]]),
    lancamento('ISS do mês', 'Continua até 2032.', [['di', iss]], [['mu', iss]]),
    lancamento('Recebimento das companhias', devolvido ? 'O total das notas, menos o que foi devolvido.' : 'O total das notas.', [['cx', recebido]], [['cr', recebido]]),
    lancamento('Crédito nas compras', 'Tributo destacado pelo fornecedor, separado da despesa.', creditos, [['fo', credito_usado]]),
    lancamento('Compensação', 'Crédito abate o débito.', [['ib', credIbs], ['cb', credCbs]], creditos),
    lancamento('Pagamento dos tributos', 'No mês seguinte.', [[contaGuia, guia], ['mu', iss], ['ib', pagarIbs], ['cb', pagarCbs]], [['cx', r2(guia + iss + pagarIbs + pagarCbs)]]),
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
  ibs_estadual: number;
  ibs_municipal: number;
  total: number;
}

/** Uma nota de comissão, com cada tributo arredondado como no código da Receita. */
export function calcularNota({ comissao, regime, ano = 2027, aliquota_iss = 0.05, modo = 'fora', iss_da_base = null, destaca = true }: EntradaNota): ResultadoNota {
  const a = aliquotaFinanceira(ano);
  if (a.cbs_com_iss === null || a.ibs_com_iss === null) throw new Error('A nota pede CBS e IBS separados, e a divisão só vai até 2028');
  const fracao = iss_da_base === null ? aliquota_iss * fracaoIss(ano) : iss_da_base;
  const dentro = destaca && modo === 'dentro';
  const valor = r2(dentro ? comissao / (1 + aliquotaCorretagem(ano) * (1 - fracao)) : comissao);
  const iss = regime === 'simples' ? 0 : tributo(valor, fracao);
  const base = r2(valor - iss);
  // O IBS do estado e o do município ocupam campos próprios na nota, cada um com o seu arredondamento.
  const metade = destaca ? tributo(base, a.ibs_com_iss / 2) : 0;
  const ibs = r2(2 * metade);
  const cbs = !destaca ? 0 : dentro ? r2(comissao - valor - ibs) : tributo(base, a.cbs_com_iss);
  return { valor, iss, base, cbs, ibs, ibs_estadual: metade, ibs_municipal: metade, total: r2(valor + cbs + ibs) };
}
