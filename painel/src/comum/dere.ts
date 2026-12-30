import regra from '@regras/dere.json';
import { creditoDeCompras, fecharBase } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { CONTAS_DA_DERE, dereDoMes, GRUPOS, rendimentoApurado, valorApurado, type ContaDaDere, type FatosDoGrupo, type FatosDoMes, type GrupoDaBase, type LinhaDoBalancete, type MesDaDere } from '../motor/dere';
import { CLIENTES_INICIAIS, dereCom, RITMO } from './companhia';
import type { ContaDoPlano } from './contabil';
import type { Limites } from './cenario';

export { CONTAS_DA_DERE, type ContaDaDere, type GrupoDaBase, type LinhaDoBalancete, type MesDaDere };

/** O que o código de tributação faz com o valor da conta. */
export type Efeito = 'soma' | 'reduz' | 'transicao' | 'aplicacao' | 'classifica' | 'fora';
export interface CodigoDeTributacao {
  nome: string;
  efeito: Efeito;
  dispositivo: string | null;
  regra: string | null;
}
export const CODIGOS = regra.codigos as unknown as Record<string, CodigoDeTributacao>;
export const VERSAO_DO_MANUAL = regra.versao_do_manual;
export const EVENTOS = regra.eventos;
/** Código da base na DeRE e quem está nela. */
export const BASES: Record<GrupoDaBase, { codigo: string; nome: string; debito: string }> = {
  sem: { codigo: '3020', nome: regra.bases['3020'].nome, debito: regra.bases['3020'].debito },
  com: { codigo: '3010', nome: regra.bases['3010'].nome, debito: regra.bases['3010'].debito },
};
export const CONTA = Object.fromEntries(CONTAS_DA_DERE.map((c) => [c.id, c])) as Record<string, ContaDaDere>;
/** O mesmo plano, no formato do livro diário. */
export const PLANO_DA_DERE = Object.fromEntries(CONTAS_DA_DERE.map((c) => [c.id, { codigo: c.codigo, nome: c.grupo ? `${c.nome}, ${c.grupo === 'sem' ? 'quem não credita' : 'quem credita'}` : c.nome, tipo: c.tipo }])) as Record<string, ContaDoPlano>;
export const formaBase = (codTrib: string) => ['soma', 'reduz', 'transicao', 'aplicacao'].includes(CODIGOS[codTrib].efeito);

const noMes = (mes: string, opcoes: Intl.DateTimeFormatOptions) => new Date(`${mes}-01T12:00:00Z`).toLocaleDateString('pt-BR', { ...opcoes, timeZone: 'UTC' });
const comMaiuscula = (s: string) => s.replace(/^./, (l) => l.toUpperCase());
export const MESES = RITMO.meses.map(({ mes, fato }) => {
  const nome = noMes(mes, { month: 'long', year: 'numeric' });
  return { mes, fato, nome, titulo: comMaiuscula(nome), curto: noMes(mes, { month: 'short' }).replace('.', '') };
});
export const mesDe = (id?: string) => MESES.find((m) => m.mes === id) ?? MESES[0];
/** Dia do mês seguinte, como nos prazos da DeRE: 15/04/2027. */
export function diaDoMesSeguinte(mes: string, dia: number): string {
  const [ano, m] = mes.split('-').map(Number);
  const [a, s] = m === 12 ? [ano + 1, 1] : [ano, m + 1];
  return `${String(dia).padStart(2, '0')}/${String(s).padStart(2, '0')}/${a}`;
}

/** Hipóteses da tela do mês, em porcentagem do exemplo. "credita" é a parte do prêmio que vem de quem toma crédito. */
const CREDITA = Math.round(CLIENTES_INICIAIS.participacao_pj * CLIENTES_INICIAIS.pj_com_credito * 100);
export const CENARIO_DO_MES = { ganho: 100, recebido: 100, pago: 100, comissao: 100, credita: CREDITA };
export type CenarioDoMes = typeof CENARIO_DO_MES;
const DOBRO = [0, 200, 1] as const;
export const LIMITES_DO_MES: Limites<CenarioDoMes> = { ganho: DOBRO, recebido: DOBRO, pago: DOBRO, comissao: DOBRO, credita: [0, 80, 1] };

/** A empresa que não toma crédito continua com a mesma parte do prêmio. Quem muda de lado é a pessoa física. */
function clientesCom(credita: number) {
  const semCredito = CLIENTES_INICIAIS.participacao_pj * (1 - CLIENTES_INICIAIS.pj_com_credito);
  if (credita === CREDITA) return CLIENTES_INICIAIS;
  const participacao_pj = r2(semCredito + credita / 100);
  return { ...CLIENTES_INICIAIS, participacao_pj, pj_com_credito: credita / 100 / participacao_pj };
}

/** O prêmio emitido não muda. O que deixa de ser ganho fica na provisão. */
export const ganhoDe = (x: FatosDoGrupo) => r2(x.emitido - x.cancelado - x.restituido - x.aumento_ppng);
function ajustar(x: FatosDoGrupo, c: CenarioDoMes): FatosDoGrupo {
  const parte = (v: number, k: keyof CenarioDoMes) => r2((v * c[k]) / 100);
  return {
    ...x,
    aumento_ppng: r2(x.emitido - x.cancelado - x.restituido - parte(ganhoDe(x), 'ganho')),
    recebido: parte(x.recebido, 'recebido'),
    antigo: parte(x.antigo, 'recebido'),
    pago: parte(x.pago, 'pago'),
    comissao_paga: parte(x.comissao_paga, 'comissao'),
  };
}

/** O mês do exemplo com as hipóteses da tela. Saldos, base negativa e crédito vêm do mês anterior do exemplo. */
export function mesCom(mes: string, c: CenarioDoMes = CENARIO_DO_MES): MesDaDere {
  const m = dereCom(clientesCom(c.credita)).meses.find((x) => x.mes === mes)!;
  if (Object.entries(c).every(([k, v]) => k === 'credita' || v === 100)) return m;
  const fatos: FatosDoMes = { ...m.fatos, sem: ajustar(m.fatos.sem, c), com: ajustar(m.fatos.com, c) };
  return { ...m, fatos, ...dereDoMes({ fatos, saldos: m.saldos_iniciais, negativas: m.negativas_iniciais, credito_anterior: m.credito_inicial }) };
}

export const dosDois = (f: FatosDoMes, k: Exclude<keyof FatosDoGrupo, 'taxa'>) => r2(f.sem[k] + f.com[k]);

/** Um fato do mês nas duas regras. null é o que não entra na conta. */
export interface FatoNasDuas {
  nome: string;
  nota?: string;
  hoje: number | null;
  nova: number | null;
}
/** Do lado de hoje somam a base de PIS e Cofins. Do lado novo somam a margem das duas bases, antes de tirar o tributo de dentro. */
export function fatosNasDuas(m: MesDaDere): FatoNasDuas[] {
  const { sem, com, recuperacao } = m.fatos;
  const ambos = (k: Exclude<keyof FatosDoGrupo, 'taxa'>) => dosDois(m.fatos, k);
  return [
    { nome: 'Prêmio emitido', nota: 'Sem o cancelado e o devolvido', hoje: m.hoje.emitidos, nova: null },
    { nome: 'Parte que vai para a provisão', nota: 'O risco que ainda vai correr', hoje: -m.hoje.aumento_ppng, nova: null },
    { nome: 'Prêmio recebido', nota: 'Com o tributo dentro', hoje: null, nova: r2(ambos('recebido') + ambos('antigo')) },
    { nome: 'Prêmio devolvido', hoje: null, nova: -ambos('restituido') },
    { nome: 'Comissão paga', hoje: null, nova: -ambos('comissao_paga') },
    { nome: 'Sinistro pago a quem não credita', hoje: -sem.pago, nova: -sem.pago },
    { nome: 'Sinistro pago a quem credita', hoje: -com.pago, nova: null },
    { nome: 'Salvado e ressarcimento', nota: 'Na regra nova, só os de quem não credita', hoje: r2(ambos('salvados') + ambos('ressarcimentos')), nova: r2(sem.salvados + sem.ressarcimentos) },
    { nome: 'Parte do resseguro no sinistro', hoje: recuperacao, nova: null },
    { nome: 'Prêmio cedido em resseguro', hoje: -m.hoje.cedidos, nova: null },
    { nome: 'Rendimento das reservas', nota: 'O que foi recebido ou resgatado', hoje: null, nova: m.sem.aplicacoes },
  ];
}

export interface LinhaDaBase {
  codTrib: string;
  nome: string;
  dispositivo: string | null;
  valor: number;
  efeito: Efeito;
}
/** As contas da base, já somadas por código. O que reduz vem negativo. */
export function linhasDaBase(m: MesDaDere, g: GrupoDaBase): LinhaDaBase[] {
  const doGrupo = new Set(CONTAS_DA_DERE.filter((c) => c.grupo === g).map((c) => c.codTrib));
  return Object.entries(CODIGOS)
    .filter(([codTrib, c]) => doGrupo.has(codTrib) && ['soma', 'transicao', 'reduz'].includes(c.efeito) && m.codigos[codTrib])
    .map(([codTrib, { nome, dispositivo, efeito }]) => ({ codTrib, nome, dispositivo, efeito, valor: efeito === 'reduz' ? -m.codigos[codTrib] : m.codigos[codTrib] }));
}

/** Total do ano, somado mês a mês. */
export const somarMeses = (ler: (m: MesDaDere) => number, meses: readonly MesDaDere[]) => r2(meses.reduce((s, m) => s + ler(m), 0));
export const baseApurada = (m: MesDaDere) => r2(GRUPOS.reduce((s, g) => s + m[g].apurada_cbs, 0));

export interface LinhaDaApuracao {
  nome: string;
  sem: number;
  com: number;
  credito: number;
  a_pagar: number;
  total?: boolean;
}
/** Débito das duas bases contra o crédito das compras, tributo por tributo. O crédito usado é o que havia menos o que sobrou. */
export function apuracaoPorTributo(m: MesDaDere): LinhaDaApuracao[] {
  const { compras: compras_pagas, fracao_regular } = m.fatos;
  const doMes = creditoDeCompras({ compras_pagas, fracao_regular });
  const linha = (nome: string, ler: (g: GrupoDaBase) => number, k: 'cbs' | 'ibs'): LinhaDaApuracao => {
    const [sem, com] = GRUPOS.map(ler);
    const credito = r2(doMes[k] + m.credito_inicial[k] - m.apuracao.saldo[k]);
    return { nome, sem, com, credito, a_pagar: r2(sem + com - credito) };
  };
  const linhas = [linha('CBS', (g) => m[g].cbs!, 'cbs'), linha('IBS', (g) => r2(m[g].ibs_estadual! + m[g].ibs_municipal!), 'ibs')];
  const somar = (k: 'sem' | 'com' | 'credito' | 'a_pagar') => r2(linhas.reduce((s, l) => s + l[k], 0));
  return [...linhas, { nome: 'Total', sem: somar('sem'), com: somar('com'), credito: somar('credito'), a_pagar: somar('a_pagar'), total: true }];
}

/** Exemplos resolvidos no próprio manual, refeitos aqui com o motor da página. */
const doManual = fecharBase({ receitas: 560_000, deducoes: 0 });
export const EXEMPLOS_DO_MANUAL: { nome: string; onde: string; conta: string; manual: number; aqui: number; diferenca?: string }[] = [
  { nome: 'Prêmio a receber, no balancete', onde: 'D-1101, exemplo 2', conta: '600.000 de baixas, menos 50.000 cancelados, mais 10.000 lançados do outro lado', manual: 560_000, aqui: valorApurado({ lado: 'C', debito: 500_000, credito: 600_000, ajuste_debito: 10_000, ajuste_credito: 50_000 }) },
  { nome: 'Base sem o tributo de dentro', onde: 'Segregação de dedução comum, passo 3. Exemplo de previdência, com a mesma alíquota', conta: '560.000 ÷ 1,1085', manual: 505_187.19, aqui: doManual.base_cbs },
  { nome: 'CBS e IBS dessa base', onde: 'Segregação de dedução comum, passo 4', conta: '54.287,42 de CBS, 262,70 para o estado e 262,70 para o município', manual: 54_812.8, aqui: doManual.tributo, diferenca: 'O manual é anterior ao Ato Conjunto 29 e divide de outro jeito: 10,75% de CBS e 0,05% para cada um. Por isso os dois centavos.' },
  { nome: 'Cupom de um CDB', onde: 'D-1106, coeficiente da base', conta: '5.000 × 41 ÷ 52 dias', manual: 3_942.31, aqui: rendimentoApurado({ recebido: 5_000, resgatado: 0, dias_em_cobertura: 41, dias_em_carteira: 52 }) },
  { nome: 'Venda do mesmo CDB', onde: 'D-1106, coeficiente da base', conta: '40.000 × 56 ÷ 105 dias', manual: 21_333.33, aqui: rendimentoApurado({ recebido: 0, resgatado: 40_000, dias_em_cobertura: 56, dias_em_carteira: 105 }) },
  { nome: 'Título que saiu da cobertura', onde: 'D-1106, exemplo 4', conta: '13.200 × 79 ÷ 110 dias', manual: 9_480, aqui: rendimentoApurado({ recebido: 0, resgatado: 13_200, dias_em_cobertura: 79, dias_em_carteira: 110 }) },
];
