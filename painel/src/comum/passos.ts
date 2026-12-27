import { ANTES_DE } from './comissao';
import { reais } from './formato';
import { calcularResseguradora, calcularSeguradora, TIPOS_RESSEGURADORA, type EntradaResseguradora, type EntradaSeguradora } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularCorretor, simplesNacional, type MesDaCorretagem } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, fracaoIss } from '../motor/regras';

/** Uma parcela da conta. A conta é lida da esquerda para a direita, sem precedência. */
export interface Termo {
  sinal: '+' | '−' | '×' | '÷';
  valor: number;
  nome: string;
  formato?: 'reais' | 'pct' | 'num';
}

/** Um passo da conta, com os números da pessoa no lugar das letras. */
export interface Passo {
  regra: 'nova' | 'hoje';
  titulo: string;
  explica: string;
  termos: Termo[];
  resultado: number;
  formato?: 'reais' | 'pct';
  /** Resultado negativo vira zero. O saldo abate meses seguintes. */
  piso?: boolean;
  /** Identificador em regras/fundamentos.json, onde estão a fonte e o grau dela. */
  fundamento: string;
}

export const REGRAS = [
  ['nova', 'Pela regra nova'],
  ['hoje', 'Pela regra de hoje'],
] as const;

/** Reais com centavos, percentual com até quatro casas ou número puro, no formato brasileiro. */
export function escrever(valor: number, formato: Termo['formato'] = 'reais'): string {
  if (formato === 'pct') return `${(valor * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`;
  return formato === 'num' ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 6 }) : reais(valor);
}

const mais = (valor: number, nome: string): Termo => ({ sinal: '+', valor, nome });
const menos = (valor: number, nome: string): Termo => ({ sinal: '−', valor, nome });
const vezes = (valor: number, nome: string, formato: 'pct' | 'num' = 'pct'): Termo => ({ sinal: '×', valor, nome, formato });
const por = (valor: number, nome: string): Termo => ({ sinal: '÷', valor, nome, formato: 'num' });

/** Refaz a conta só com os termos mostrados na tela. O teste compara com o resultado do motor. */
export function avaliar({ termos, piso }: Pick<Passo, 'termos' | 'piso'>): number {
  const total = termos.reduce((s, t) => (t.sinal === '+' ? s + t.valor : t.sinal === '−' ? s - t.valor : t.sinal === '×' ? s * t.valor : s / t.valor), 0);
  return piso ? Math.max(0, total) : total;
}

/** Última parcela da soma que vem antes de multiplicar ou dividir. Até ela, a conta escrita precisa de parênteses. */
export function fimDosParenteses(termos: Termo[]): number {
  const deSomar = (t: Termo) => t.sinal === '+' || t.sinal === '−';
  return termos.findIndex((_, i) => i > 0 && i < termos.length - 1 && !deSomar(termos[i + 1]) && termos.slice(1, i + 1).some(deSomar));
}

/** Parcela zerada só polui a conta. A primeira fica, para a conta nunca começar vazia. */
const semZeros = (termos: Termo[]) => {
  const cheios = termos.filter((t) => t.sinal === '×' || t.sinal === '÷' || t.valor !== 0);
  return cheios.length ? cheios : termos.slice(0, 1);
};

interface Margem {
  receitas: number;
  deducoes: number;
  base: number;
  tributo: number;
  credito_compras: number;
  credito_usado: number;
  a_recolher: number;
}

/** Da receita ao recolhimento. */
function passosDaMargem(x: Margem, o: { ano: number; receitas: Termo[]; deducoes: Termo[]; anterior?: number; compras: number; regulares: number; artigo: string; fundamento: string; explicaReceita: string; explicaDeducao: string }): Passo[] {
  const geral = ALIQUOTAS.aliquota_geral.total;
  const passos: Passo[] = [
    { regra: 'nova', titulo: 'Some o que entra na base', explica: o.explicaReceita, termos: semZeros(o.receitas), resultado: x.receitas, fundamento: o.fundamento },
    { regra: 'nova', titulo: 'Some o que a lei deixa deduzir', explica: o.explicaDeducao, termos: semZeros(o.deducoes), resultado: x.deducoes, fundamento: o.fundamento },
    {
      regra: 'nova',
      titulo: 'Tire as deduções e chegue à margem',
      explica: `É sobre a margem que IBS e CBS incidem, conforme o ${o.artigo} da LC 214. Despesa administrativa não entra na conta.`,
      termos: semZeros([mais(x.receitas, 'entra na base'), menos(x.deducoes, 'deduções'), menos(o.anterior ?? 0, 'base negativa anterior')]),
      resultado: x.base,
      piso: true,
      fundamento: o.fundamento,
    },
    {
      regra: 'nova',
      titulo: 'Aplique a alíquota do ano',
      explica: `A soma de IBS e CBS de ${o.ano} está no art. 233 da LC 214. O tributo é cobrado por fora: ele se soma ao preço e não entra na receita.`,
      termos: [mais(x.base, 'margem'), vezes(aliquotaFinanceira(o.ano).total, `alíquota de ${o.ano}`)],
      resultado: x.tributo,
      fundamento: 'aliquota-do-seguro',
    },
  ];
  if (x.credito_compras > 0)
    passos.push(
      {
        regra: 'nova',
        titulo: 'Separe o crédito das compras',
        explica: 'O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.',
        termos: [mais(o.compras, 'compras pagas'), vezes(o.regulares, 'fornecedores regulares'), vezes(geral, 'alíquota geral'), por(1 + geral, '1 mais a alíquota geral')],
        resultado: x.credito_compras,
        fundamento: 'aliquota-geral',
      },
      {
        regra: 'nova',
        titulo: 'Abata o crédito e recolha a diferença',
        explica: 'Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.',
        termos: [mais(x.tributo, 'tributo do mês'), menos(x.credito_usado, 'crédito usado')],
        resultado: x.a_recolher,
        fundamento: 'cbs-so-abate-cbs',
      },
    );
  return passos;
}

const PIS_COFINS = ALIQUOTAS.regra_atual.pis_cofins_companhia;

const sinistroRetidoDe = (e: Required<EntradaSeguradora>) => r2(Math.max(0, e.sinistros_sem_credito + e.sinistros_com_credito - e.salvados - e.recuperacao_resseguro));
/** Base de PIS e Cofins da companhia: o prêmio que ficou, menos o sinistro que ela pagou por conta própria. */
export const baseDeHoje = (e: Required<EntradaSeguradora>) => Math.max(0, r2(e.premios - e.restituicoes - e.cosseguro_cedido - e.resseguro_cedido - sinistroRetidoDe(e)));

export function passosDaSeguradora(e: Required<EntradaSeguradora>): Passo[] {
  const x = calcularSeguradora(e);
  const sinistroRetido = sinistroRetidoDe(e);
  const baseHoje = baseDeHoje(e);
  return [
    ...passosDaMargem(x, {
      ano: e.ano,
      receitas: [mais(e.premios, 'prêmios recebidos'), mais(x.rendimento_tributavel, 'rendimento das reservas')],
      deducoes: [mais(x.sinistro_dedutivel, 'sinistros dedutíveis'), mais(e.comissoes, 'comissões'), mais(e.restituicoes, 'prêmios devolvidos'), mais(e.cosseguro_cedido, 'cosseguro cedido')],
      anterior: e.base_negativa_anterior,
      compras: e.compras_pagas,
      regulares: e.fracao_regular,
      artigo: 'art. 223',
      fundamento: 'base-e-a-margem',
      explicaReceita: 'Entram os prêmios recebidos no mês e a parte do rendimento das reservas ligada a quem não toma crédito.',
      explicaDeducao: 'O sinistro só deduz quando o segurado não toma crédito, e já sem salvados. A comissão precisa de nota do corretor.',
    }),
    {
      regra: 'hoje',
      titulo: 'Calcule o IOF',
      explica: 'O IOF incide sobre o prêmio inteiro, sem dedução. Em 1º de março ele acaba para seguros.',
      termos: semZeros([mais(e.premios, 'prêmios recebidos'), menos(e.restituicoes, 'prêmios devolvidos'), vezes(e.iof, 'alíquota do ramo')]),
      resultado: x.iof_hoje,
      piso: true,
      fundamento: 'iof-de-hoje',
    },
    {
      regra: 'hoje',
      titulo: 'Ache a base de PIS e Cofins',
      explica: 'É o prêmio que ficou com a companhia menos o sinistro que ela pagou por conta própria. A comissão não deduz, pela leitura da Receita.',
      termos: semZeros([mais(e.premios, 'prêmios recebidos'), menos(e.restituicoes, 'prêmios devolvidos'), menos(e.cosseguro_cedido, 'cosseguro cedido'), menos(e.resseguro_cedido, 'resseguro cedido'), menos(sinistroRetido, 'sinistro retido')]),
      resultado: baseHoje,
      piso: true,
      fundamento: 'pis-cofins-de-hoje',
    },
    { regra: 'hoje', titulo: 'Aplique PIS e Cofins', explica: 'São 0,65% de PIS e 4% de Cofins.', termos: [mais(baseHoje, 'base de hoje'), vezes(PIS_COFINS, 'PIS e Cofins')], resultado: x.pis_cofins_hoje, fundamento: 'pis-cofins-de-hoje' },
    { regra: 'hoje', titulo: 'Some os dois', explica: 'É o tributo do mês pela regra que vale até fevereiro de 2027.', termos: [mais(x.iof_hoje, 'IOF'), mais(x.pis_cofins_hoje, 'PIS e Cofins')], resultado: x.hoje, fundamento: 'iof-de-hoje' },
  ];
}

export function passosDaResseguradora(e: Required<EntradaResseguradora>): Passo[] {
  const x = calcularResseguradora(e);
  const cfg = TIPOS_RESSEGURADORA[e.tipo];
  const geral = ALIQUOTAS.aliquota_geral.total;
  const base = Math.max(0, r2(x.premio_retido - e.sinistros));
  const passos: Passo[] = [
    { regra: 'nova', titulo: 'Aplique a alíquota zero', explica: 'Resseguro e retrocessão ficam sujeitos a IBS e CBS com alíquota zero, inclusive quando o prêmio vai ao exterior.', termos: [mais(e.premios_aceitos, 'prêmio aceito'), vezes(0, 'alíquota zero')], resultado: 0, fundamento: 'resseguro-aliquota-zero' },
  ];
  if (cfg.credito_no_pais)
    passos.push({ regra: 'nova', titulo: 'Separe o crédito das compras', explica: 'Alíquota zero não é isenção: o crédito continua. O valor pago já traz o tributo dentro, e por isso a conta divide por 1,105.', termos: [mais(e.compras_pagas, 'compras pagas'), vezes(e.fracao_regular, 'fornecedores regulares'), vezes(geral, 'alíquota geral'), por(1 + geral, '1 mais a alíquota geral')], resultado: x.credito_compras, fundamento: 'resseguro-mantem-credito' });
  if (cfg.cedente_importa) {
    const { base_do_resseguro_no_exterior, pis_cofins_importacao } = ALIQUOTAS.regra_atual;
    passos.push({ regra: 'hoje', titulo: 'Veja quem paga hoje', explica: 'Neste tipo a resseguradora não paga PIS e Cofins no Brasil. Quem cede paga na importação, sobre uma parte do prêmio.', termos: [mais(e.premios_aceitos, 'prêmio aceito'), vezes(base_do_resseguro_no_exterior, 'parte tributada'), vezes(pis_cofins_importacao, 'PIS e Cofins de importação')], resultado: x.importacao_hoje, fundamento: 'resseguro-ao-exterior-hoje' });
    return passos;
  }
  passos.push(
    { regra: 'hoje', titulo: 'Ache o que ficou com a resseguradora', explica: 'É o prêmio aceito menos o que foi repassado em retrocessão.', termos: semZeros([mais(e.premios_aceitos, 'prêmio aceito'), menos(e.retrocessao, 'retrocessão')]), resultado: x.premio_retido, piso: true, fundamento: 'pis-cofins-supervisionadas' },
    { regra: 'hoje', titulo: 'Tire os sinistros e aplique PIS e Cofins', explica: 'A comissão à cedente não deduz nesta leitura.', termos: [mais(base, 'retido menos sinistros'), vezes(cfg.pis_cofins, 'PIS e Cofins')], resultado: x.hoje, fundamento: 'intermediacao-hoje' },
  );
  return passos;
}

/** O mês do corretor, nos dois lados da virada. */
export function passosDoCorretor(e: MesDaCorretagem): Passo[] {
  const lado = (ano: number): Passo[] => {
    const x = calcularCorretor({ ...e, ano });
    if (!x) return [];
    const regra = ano < 2027 ? 'hoje' : 'nova';
    const passos: Passo[] = [];
    const comissao = r2(e.comissao - e.estorno);
    if (e.estorno) passos.push({ regra, titulo: 'Tire a comissão devolvida', explica: 'O tributo acompanha a comissão que ficou.', termos: [mais(e.comissao, 'comissão das notas'), menos(e.estorno, 'comissão devolvida')], resultado: comissao, fundamento: 'estorno-de-comissao' });
    const s = e.regime === 'simples' || e.regime === 'hibrido' ? simplesNacional({ receita_anual: 12 * comissao, ano }) : null;
    const issFora = r2(1e6 * (s && !s.iss_fora ? 0 : e.aliquota_iss * fracaoIss(ano))) / 1e6;
    if (x.destaque > 0) {
      const aliquota = aliquotaCorretagem(ano);
      const semIss = 1 - x.iss_da_base;
      if (e.modo === 'fora')
        passos.push({ regra, titulo: 'Calcule o IBS e a CBS da nota', explica: 'A corretagem segue a alíquota do seguro, com dois pontos a menos em 2027 e 2028 porque ainda paga ISS. O ISS sai da base.', termos: [mais(comissao, 'comissão'), vezes(semIss, 'parte sem o ISS'), vezes(aliquota, 'alíquota da corretagem')], resultado: x.destaque, fundamento: 'aliquota-da-corretagem' });
      else
        passos.push(
          { regra, titulo: 'Separe a comissão do tributo', explica: 'O total pago não muda. Para achar a comissão, divida o total por 1 mais a alíquota efetiva.', termos: [mais(comissao, 'total pago'), por(1 + aliquota * semIss, '1 mais a alíquota efetiva')], resultado: x.valor, fundamento: 'somado-ou-contido' },
          { regra, titulo: 'O que sobra é o IBS e a CBS', explica: 'O tributo está dentro do valor que a companhia já pagava.', termos: [mais(comissao, 'total pago'), menos(x.valor, 'comissão sem o tributo')], resultado: x.destaque, fundamento: 'somado-ou-contido' },
        );
    }
    if (s) {
      const faixa = ALIQUOTAS.simples_anexo_iii.faixas[s.faixa - 1];
      const nominal = ano < 2027 ? faixa.aliquota_2026 : faixa.aliquota_2027;
      const receita = r2(12 * comissao);
      passos.push({ regra, titulo: 'Ache a alíquota efetiva do Simples', explica: `A receita de doze meses fica na faixa ${s.faixa} do Anexo III. A parcela a deduzir evita o salto entre faixas.`, termos: semZeros([mais(receita, 'receita de 12 meses'), vezes(nominal, 'alíquota da faixa'), menos(faixa.deducao, 'parcela a deduzir'), { ...por(receita, 'receita de 12 meses'), formato: 'reais' }]), resultado: s.aliquota_efetiva, formato: 'pct', fundamento: 'simples-aliquota' });
      const doDas = ano >= 2027 && e.regime === 'hibrido' ? s.aliquota_efetiva - s.aliquota_ibs_cbs : s.aliquota_efetiva;
      const extra = ano >= 2027 && e.regime === 'simples' && s.iss_fora ? ALIQUOTAS.simples_anexo_iii.ibs_fora_sexta_faixa * (1 - issFora) : 0;
      if (doDas !== s.aliquota_efetiva) passos.push({ regra, titulo: 'Tire IBS e CBS da guia', explica: 'No híbrido, os dois saem do DAS e são pagos pela regra geral.', termos: [{ ...mais(s.aliquota_efetiva, 'alíquota efetiva'), formato: 'pct' }, { ...menos(s.aliquota_ibs_cbs, 'fatia de IBS e CBS'), formato: 'pct' }], resultado: doDas, formato: 'pct', fundamento: 'simples-aliquota' });
      passos.push({ regra, titulo: extra ? 'Calcule o DAS e o IBS pago fora dele' : 'Calcule o DAS do mês', explica: extra ? 'Na sexta faixa, o IBS de 0,1% é pago por fora.' : 'A guia única do Simples já reúne os tributos da empresa.', termos: [mais(x.valor, 'comissão'), vezes(doDas + extra, extra ? 'alíquota efetiva mais o IBS' : 'alíquota da guia')], resultado: x.guia, fundamento: 'simples-aliquota' });
      if (ano >= 2027 && e.regime === 'simples') passos.push({ regra, titulo: 'Veja o crédito que vai na nota', explica: 'O segurado do regime regular, identificado na nota, recupera só a fatia de IBS e CBS que está no DAS.', termos: [mais(x.valor, 'comissão'), vezes(s.aliquota_ibs_cbs + extra, 'fatia de IBS e CBS')], resultado: x.credito_cliente, fundamento: 'credito-de-quem-paga-comissao' });
    } else if (ano < 2027 && e.regime !== 'pf') {
      const pc = ALIQUOTAS.regra_atual[`pis_cofins_${e.regime as 'presumido' | 'real'}`];
      const real = e.regime === 'real';
      passos.push({ regra, titulo: 'Calcule PIS e Cofins', explica: 'O STF tirou o ISS da base em outubro de 2026.', termos: semZeros([mais(x.valor, 'comissão'), vezes(1 - issFora, 'parte sem o ISS'), vezes(pc, 'PIS e Cofins'), ...(real ? [menos(e.credito_pis_cofins, 'créditos do mês')] : [])]), resultado: x.guia, piso: true, fundamento: real ? 'pis-cofins-real' : 'pis-cofins-presumido' });
    }
    if (x.iss > 0) passos.push({ regra, titulo: 'Calcule o ISS', explica: ano < 2029 ? 'Continua igual até 2028. Cai aos poucos a partir de 2029 e acaba em 2033.' : 'O ISS cai a partir de 2029 e acaba em 2033.', termos: [mais(x.valor, 'comissão'), vezes(issFora, 'alíquota do município')], resultado: x.iss, fundamento: 'iss-fora-da-base' });
    passos.push({
      regra,
      titulo: 'Veja quanto fica com você',
      explica: `${x.destaque ? (e.modo === 'fora' ? 'O IBS e a CBS somados à nota só passam pela conta do corretor. ' : 'O IBS e a CBS já saíram do total no começo da conta. ') : ''}${x.credito_usado ? 'O crédito usado devolve o tributo que já foi pago ao fornecedor. ' : ''}É o que sobra ${ANTES_DE[e.regime]}.`,
      termos: semZeros([mais(x.valor, 'comissão'), menos(x.iss, 'ISS'), menos(x.guia, s ? 'DAS' : 'PIS e Cofins'), mais(x.credito_usado, 'crédito usado')]),
      resultado: x.liquido,
      fundamento: s ? 'simples-aliquota' : regra === 'nova' ? 'somado-ou-contido' : { pf: 'pessoa-fisica-hoje', presumido: 'pis-cofins-presumido', real: 'pis-cofins-real' }[e.regime as 'pf' | 'presumido' | 'real'],
    });
    return passos;
  };
  return [...lado(Math.max(2027, e.ano)), ...lado(2026)];
}
