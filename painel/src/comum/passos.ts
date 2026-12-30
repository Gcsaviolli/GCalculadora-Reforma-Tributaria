import { ANTES_DE } from './comissao';
import { reais } from './formato';
import { calcularResseguradora, calcularSeguradora, TIPOS_RESSEGURADORA, type BaseFechada, type EntradaResseguradora } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularCorretor, simplesNacional, type MesDaCorretagem } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, fracaoIss, ibsForaDoDas } from '../motor/regras';
import type { MesDaCompanhia } from './vidas';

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
  /** Resultado negativo conta como zero. */
  piso?: boolean;
  /** Centavos que o arredondamento de cada parte pode somar. Sem ele, um centavo. */
  folga?: number;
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

/** Soma o valor com o sinal dele, para a conta nunca mostrar "menos um valor negativo". */
const comSinalDe = (valor: number, nome: string, seNegativo = nome) => (valor < 0 ? menos(-valor, seNegativo) : mais(valor, nome));

/** Uma das duas bases da DeRE: o que entrou menos o que a lei deixa deduzir, sem o tributo que veio dentro. */
function passosDaBase(b: BaseFechada, o: { titulo: string; explica: string; entra: Termo[]; reduz: Termo[]; ano: number }): Passo[] {
  const divisor = por(1 + aliquotaFinanceira(o.ano).total, '1 mais a alíquota');
  const [entrou, reduziu] = [r2(b.receitas + b.aplicacoes), b.deducoes];
  const passos: Passo[] = [
    { regra: 'nova', titulo: o.titulo, explica: o.explica, termos: semZeros(o.entra), resultado: entrou, fundamento: 'da-competencia-ao-caixa' },
    { regra: 'nova', titulo: 'Some o que a lei deixa deduzir', explica: 'Só reduz a base o que foi pago no mês, com nota ou recibo. Aviso de sinistro, provisão e despesa administrativa ficam fora.', termos: semZeros(o.reduz), resultado: reduziu, fundamento: 'sinistro-conforme-segurado' },
    {
      regra: 'nova',
      titulo: 'Tire o tributo que veio dentro',
      explica: b.base_cbs < 0
        ? 'As deduções passaram do que entrou. A base negativa não vira crédito nem desconta a outra base. Ela espera os meses seguintes, por até cinco anos.'
        : 'O cliente pagou o prêmio com IBS e CBS dentro. Dividir por 1 mais a alíquota separa a base do tributo.',
      termos: semZeros([mais(entrou, 'entrou'), menos(reduziu, 'deduções'), divisor]),
      resultado: b.base_cbs,
      fundamento: 'base-e-a-margem',
    },
  ];
  if (b.usada_cbs > 0) passos.push({ regra: 'nova', titulo: 'Abata a base negativa que sobrou', explica: 'O que passou da receita em meses anteriores reduz a base deste mês.', termos: [mais(b.base_cbs, 'base do mês'), menos(b.usada_cbs, 'base negativa anterior')], resultado: b.apurada_cbs, fundamento: 'base-negativa' });
  return passos;
}

/** Um mês da companhia: pela regra nova, o que passou pelo caixa. Pela regra de hoje, o prêmio ganho. */
export function passosDaSeguradora(e: MesDaCompanhia): Passo[] {
  const x = calcularSeguradora(e);
  const [sem, com, hoje] = [x.sem_credito, x.com_credito, x.hoje];
  const a = aliquotaFinanceira(e.ano);
  // Comissão, devolução e cosseguro seguem a parte do prêmio de cada cliente.
  const parte = r2(r2(e.comissoes + e.restituicoes + e.cosseguro_cedido) * e.parte_com_credito);
  const nomes = [e.comissoes && 'comissões', e.restituicoes && 'devoluções', e.cosseguro_cedido && 'cosseguro'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1') || 'comissões';
  const temSem = sem.receitas + sem.aplicacoes + sem.deducoes > 0 || !com.receitas;
  const temCom = com.receitas + com.deducoes > 0;
  const bases = semZeros([mais(sem.apurada_cbs, 'base de quem não credita'), mais(com.apurada_cbs, 'base de quem credita')]);
  const passos: Passo[] = [
    ...(temSem
      ? passosDaBase(sem, {
          ano: e.ano,
          titulo: 'Some o que entrou de quem não toma crédito',
          explica: 'Conta o dia em que o dinheiro entra, e não o da apólice. Na DeRE, é a base de código 3020.',
          entra: [mais(r2(sem.receitas - e.salvados), 'prêmios recebidos'), mais(e.salvados, 'salvados vendidos'), mais(sem.aplicacoes, 'rendimento das reservas')],
          reduz: [mais(e.sinistros_sem_credito, 'indenizações pagas'), mais(r2(sem.deducoes - e.sinistros_sem_credito), nomes)],
        })
      : []),
    ...(temCom
      ? passosDaBase(com, {
          ano: e.ano,
          titulo: 'Some o que entrou de quem toma crédito',
          explica: 'É outra base, a de código 3010. Uma não desconta a outra. A indenização não reduz esta, porque o segurado recupera o tributo do prêmio.',
          entra: [mais(com.receitas, 'prêmios recebidos')],
          reduz: [mais(parte, nomes)],
        })
      : []),
  ];
  if (x.cbs === null || x.ibs === null)
    passos.push({ regra: 'nova', titulo: 'Aplique a alíquota do ano', explica: `A soma de IBS e CBS de ${e.ano} está no art. 233 da LC 214. A divisão entre os dois ainda não saiu.`, termos: [...bases, vezes(a.total, `alíquota de ${e.ano}`)], resultado: x.tributo, fundamento: 'aliquota-do-seguro' });
  else
    passos.push(
      { regra: 'nova', titulo: 'Calcule a CBS', explica: `A alíquota da CBS no seguro é de ${escrever(a.cbs!, 'pct')} em ${e.ano}. Vai para a União.`, termos: [...bases, vezes(a.cbs!, 'CBS')], resultado: x.cbs, fundamento: 'aliquota-do-seguro' },
      { regra: 'nova', titulo: 'Calcule o IBS', explica: 'Metade vai para o estado e metade para o município do segurado. Cada metade arredonda os próprios centavos.', termos: [...bases, vezes(a.ibs!, 'IBS')], resultado: x.ibs, folga: 0.02, fundamento: 'divisao-ate-2028' },
    );
  if (x.credito_compras > 0) {
    const geral = ALIQUOTAS.aliquota_geral.total;
    passos.push({
      regra: 'nova',
      titulo: 'Separe o crédito das compras',
      explica: 'O valor pago ao fornecedor já traz o tributo dentro. Por isso a conta multiplica por 10,5% e divide por 1,105. Só vale a parte comprada de fornecedor no regime regular.',
      termos: [mais(e.compras_pagas, 'compras pagas'), vezes(e.fracao_regular, 'fornecedores regulares'), vezes(geral, 'alíquota geral'), por(1 + geral, '1 mais a alíquota geral')],
      resultado: x.credito_compras,
      fundamento: 'aliquota-geral',
    });
  }
  const devido = x.cbs === null || x.ibs === null ? [mais(x.tributo, 'IBS e CBS')] : [mais(x.cbs, 'CBS'), mais(x.ibs, 'IBS')];
  passos.push({
    regra: 'nova',
    titulo: x.credito_compras > 0 ? 'Abata o crédito e recolha a diferença' : 'Some e recolha',
    explica: x.credito_compras > 0 ? 'Crédito de CBS só abate CBS, e crédito de IBS só abate IBS. O que não couber fica como saldo para os meses seguintes.' : 'É o débito que a DeRE confessa no fechamento do mês.',
    termos: semZeros([...devido, menos(x.credito_usado, 'crédito usado')]),
    resultado: x.a_recolher,
    fundamento: x.credito_compras > 0 ? 'cbs-so-abate-cbs' : 'dere-fechar-confessa',
  });
  const ganho = r2(hoje.emitidos - hoje.aumento_ppng);
  passos.push(
    {
      regra: 'hoje',
      titulo: 'Comece pelo prêmio ganho',
      explica: 'Conta a apólice emitida, mesmo sem receber. A parte que foi para a provisão sai da base e volta quando o risco corre.',
      termos: semZeros([mais(e.premios_emitidos, 'prêmios emitidos'), menos(e.restituicoes, 'prêmios devolvidos'), e.aumento_ppng < 0 ? mais(-e.aumento_ppng, 'voltou da provisão') : menos(e.aumento_ppng, 'foi para a provisão')]),
      resultado: ganho,
      fundamento: 'premio-ganho',
    },
    {
      regra: 'hoje',
      titulo: 'Tire o que a lei exclui',
      explica: 'Saem o cosseguro e o resseguro cedidos e a indenização paga, já sem salvados e sem a parte do resseguro. A comissão não reduz, pela leitura da Receita.',
      termos: semZeros([comSinalDe(ganho, 'prêmio ganho'), menos(e.cosseguro_cedido, 'cosseguro cedido'), menos(e.resseguro_cedido, 'resseguro cedido'), comSinalDe(-hoje.indenizacoes, 'salvados acima das indenizações', 'indenizações')]),
      resultado: hoje.base,
      piso: true,
      fundamento: 'pis-cofins-de-hoje',
    },
    { regra: 'hoje', titulo: 'Aplique PIS e Cofins', explica: 'São 0,65% de PIS e 4% de Cofins. O IOF não entra: ele é do segurado e só passa pela companhia.', termos: [mais(hoje.base, 'base de hoje'), vezes(ALIQUOTAS.regra_atual.pis_cofins_companhia, 'PIS e Cofins')], resultado: hoje.tributo, fundamento: 'pis-cofins-de-hoje' },
  );
  return passos;
}

export function passosDaResseguradora(e: Required<EntradaResseguradora>): Passo[] {
  const x = calcularResseguradora(e);
  const cfg = TIPOS_RESSEGURADORA[e.tipo];
  const geral = ALIQUOTAS.aliquota_geral.total;
  const ganho = r2(x.premio_retido - e.aumento_ppng);
  const base = Math.max(0, r2(ganho - e.sinistros));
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
    { regra: 'hoje', titulo: 'Tire a provisão e os sinistros', explica: 'A parte que foi para a provisão só conta quando o risco corre. A comissão à cedente não deduz nesta leitura.', termos: semZeros([mais(x.premio_retido, 'prêmio retido'), e.aumento_ppng < 0 ? mais(-e.aumento_ppng, 'voltou da provisão') : menos(e.aumento_ppng, 'foi para a provisão'), menos(e.sinistros, 'indenizações')]), resultado: base, piso: true, fundamento: 'premio-ganho' },
    { regra: 'hoje', titulo: 'Aplique PIS e Cofins', explica: 'São 0,65% de PIS e 4% de Cofins, como na seguradora.', termos: [mais(base, 'base de hoje'), vezes(cfg.pis_cofins, 'PIS e Cofins')], resultado: x.hoje, fundamento: 'intermediacao-hoje' },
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
      const extra = ano >= 2027 && e.regime === 'simples' && s.iss_fora ? ibsForaDoDas(ano) * (1 - issFora) : 0;
      if (doDas !== s.aliquota_efetiva) passos.push({ regra, titulo: 'Tire IBS e CBS da guia', explica: 'No híbrido, os dois saem do DAS e são pagos pela regra geral.', termos: [{ ...mais(s.aliquota_efetiva, 'alíquota efetiva'), formato: 'pct' }, { ...menos(s.aliquota_ibs_cbs, 'fatia de IBS e CBS'), formato: 'pct' }], resultado: doDas, formato: 'pct', fundamento: 'simples-aliquota' });
      passos.push({ regra, titulo: extra ? 'Calcule o DAS e o IBS pago fora dele' : 'Calcule o DAS do mês', explica: extra ? `Na sexta faixa, o IBS de ${escrever(ibsForaDoDas(ano), 'pct')} é pago fora do DAS.` : 'A guia única do Simples já reúne os tributos da empresa.', termos: [mais(x.valor, 'comissão'), vezes(doDas + extra, extra ? 'alíquota efetiva mais o IBS' : 'alíquota da guia')], resultado: x.guia, fundamento: 'simples-aliquota' });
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
