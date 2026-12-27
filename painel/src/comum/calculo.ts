import companhiaJson from '@dados/companhia.json';
import { calcularSeguradora, TIPOS_RESSEGURADORA, type calcularResseguradora, type EntradaResseguradora, type EntradaSeguradora } from '../motor/apuracao';
import { r2, type Lancamento } from '../motor/base';
import type { ResultadoCorretor } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../motor/regras';
import { ANTES_DE, FAIXAS, noSimples } from './comissao';
import { CLIENTES_INICIAIS, companhiaCom, PREMISSAS } from './companhia';
import { demonstrar, type ContaDoPlano } from './contabil';
import { RESSEGURADORA, resseguradoraCom } from './executivo';
import { reais, taxa } from './formato';
import { baseDeHoje } from './passos';

/** Uma linha da conta do mês. O valor fica em número, para servir à tela e à planilha. */
export interface LinhaDoMes {
  nome: string;
  valor: number;
  nota?: string;
  total?: boolean;
}
export type Contas = readonly [hoje: LinhaDoMes[], nova: LinhaDoMes[]];
type Plano = Record<string, ContaDoPlano>;

const aoMilhar = (ano: number) => Math.round(ano / 12 / 1000) * 1000;

/** Um mês médio da GCS Seguradora: o ano dividido por 12, arredondado ao milhar. */
export function mesDaCompanhia(): Required<EntradaSeguradora> {
  const { contas } = companhiaJson;
  const { carteira } = companhiaCom(CLIENTES_INICIAIS);
  const [pf, sem, com] = carteira.grupos;
  return {
    premios: aoMilhar(pf.premio + sem.premio + com.premio),
    sinistros_sem_credito: aoMilhar(pf.sinistro + sem.sinistro),
    sinistros_com_credito: aoMilhar(com.sinistro),
    salvados: aoMilhar(pf.salvados + sem.salvados),
    comissoes: aoMilhar(contas.comissoes),
    restituicoes: 0,
    cosseguro_cedido: 0,
    resseguro_cedido: aoMilhar(contas.resseguro_cedido),
    recuperacao_resseguro: aoMilhar(contas.recuperacao_resseguro + com.salvados),
    rendimento_reservas: aoMilhar(pf.rendimento + sem.rendimento + com.rendimento),
    fracao_sem_credito: 1 - CLIENTES_INICIAIS.participacao_pj * CLIENTES_INICIAIS.pj_com_credito,
    base_negativa_anterior: 0,
    compras_pagas: aoMilhar(contas.servicos_de_terceiros + contas.instalacoes + contas.publicidade),
    fracao_regular: PREMISSAS.fracao_regular,
    iof: PREMISSAS.iof,
    ano: 2027,
  };
}

/** O mês da GCS Resseguradora que abre a tela de Impacto. */
export function mesDaGcsResseguradora(): Required<EntradaResseguradora> {
  const { premios_aceitos, retrocessao, sinistros, compras, tipo } = resseguradoraCom(RESSEGURADORA);
  return { premios_aceitos, retrocessao, sinistros, comissoes: 0, compras_pagas: compras, fracao_regular: RESSEGURADORA.regulares / 100, tipo };
}

/** O que sobra no mês antes de pessoal, outras despesas e IR. Hoje o crédito não existe, e PIS e Cofins são despesa. */
export function sobraDoMes(lancamentos: Lancamento[], plano: Plano, credito: number, pisCofins: number) {
  const nova = demonstrar(lancamentos, plano).lucro;
  return { hoje: r2(nova - credito - pisCofins), nova };
}

const semZeros = (linhas: (LinhaDoMes | false)[]) => linhas.filter((l): l is LinhaDoMes => l !== false && (l.total || l.valor !== 0));

export function contasDaSeguradora(e: Required<EntradaSeguradora>, x: ReturnType<typeof calcularSeguradora>): Contas {
  const { total } = aliquotaFinanceira(e.ano);
  return [
    [
      { nome: 'IOF', valor: x.iof_hoje, nota: `${taxa(e.iof)} do prêmio${e.restituicoes ? ', menos o que foi devolvido' : ''}, pago pelo cliente` },
      { nome: 'PIS e Cofins', valor: x.pis_cofins_hoje, nota: `${taxa(ALIQUOTAS.regra_atual.pis_cofins_companhia)} sobre ${reais(baseDeHoje(e))}, que é o prêmio retido menos o sinistro retido. A comissão não reduz` },
      { nome: 'A recolher', valor: x.hoje, total: true },
    ],
    semZeros([
      { nome: 'Prêmios recebidos', valor: e.premios },
      { nome: 'Rendimento das reservas', valor: x.rendimento_tributavel, nota: `${taxa(e.fracao_sem_credito)} do rendimento, a parte de quem não toma crédito` },
      { nome: 'Indenizações, menos salvados', valor: -x.sinistro_dedutivel, nota: 'só as pagas a quem não toma crédito' },
      { nome: 'Comissões', valor: -e.comissoes, nota: 'pelo total da nota' },
      { nome: 'Prêmios devolvidos', valor: -e.restituicoes },
      { nome: 'Cosseguro cedido', valor: -e.cosseguro_cedido },
      { nome: 'Base negativa de meses anteriores', valor: -e.base_negativa_anterior },
      { nome: 'Margem tributada', valor: x.base, total: true, nota: x.margem < 0 ? `ficou negativa em ${reais(-x.margem)}, que reduz a base dos próximos cinco anos` : undefined },
      { nome: 'IBS e CBS', valor: x.tributo, nota: `${taxa(total)} da margem${x.cbs !== null && x.tributo ? `: CBS de ${reais(x.cbs)} e IBS de ${reais(x.ibs!)}` : ''}` },
      { nome: 'Crédito das compras', valor: -x.credito_usado, nota: x.saldo_credor ? `de ${reais(x.credito_compras)} no mês` : `tributo contido em ${reais(r2(e.compras_pagas * e.fracao_regular))} de compras` },
      { nome: 'A recolher', valor: x.a_recolher, total: true },
      { nome: 'Crédito que sobra para os próximos meses', valor: x.saldo_credor },
    ]),
  ];
}

export function contasDaResseguradora(e: Required<EntradaResseguradora>, x: ReturnType<typeof calcularResseguradora>): Contas {
  const { credito_no_pais, cedente_importa } = TIPOS_RESSEGURADORA[e.tipo];
  const { pis_cofins_companhia, pis_cofins_importacao, base_do_resseguro_no_exterior } = ALIQUOTAS.regra_atual;
  return [
    cedente_importa
      ? [
          { nome: 'Prêmio aceito', valor: e.premios_aceitos },
          { nome: 'Parte tributada na importação', valor: r2(e.premios_aceitos * base_do_resseguro_no_exterior), nota: `${taxa(base_do_resseguro_no_exterior)} do prêmio` },
          { nome: 'PIS e Cofins de importação', valor: x.importacao_hoje, total: true, nota: `${taxa(pis_cofins_importacao)}, pagos por quem cede. A resseguradora não paga` },
        ]
      : semZeros([
          { nome: 'Prêmio aceito', valor: e.premios_aceitos },
          { nome: 'Retrocessão', valor: -e.retrocessao },
          { nome: 'Indenizações', valor: -e.sinistros },
          { nome: 'PIS e Cofins', valor: x.hoje, total: true, nota: `${taxa(pis_cofins_companhia)} sobre o que resta. A comissão à cedente não reduz` },
        ]),
    [
      { nome: 'IBS e CBS sobre o prêmio', valor: 0, nota: 'alíquota zero' },
      { nome: 'Crédito das compras', valor: x.credito_compras, nota: credito_no_pais ? `tributo contido em ${reais(r2(e.compras_pagas * e.fracao_regular))} de compras` : 'a conta não dá crédito a este tipo' },
      { nome: 'Saldo a favor', valor: x.saldo_credor, total: true },
    ],
  ];
}

/** Nome da guia que o corretor paga além de ISS, IBS e CBS. */
function guiaDe(x: ResultadoCorretor): Pick<LinhaDoMes, 'nome' | 'nota'> {
  if (!noSimples(x.regime)) {
    const real = x.regime === 'real';
    return { nome: 'PIS e Cofins', nota: `${taxa(ALIQUOTAS.regra_atual[real ? 'pis_cofins_real' : 'pis_cofins_presumido'])} da comissão sem o ISS${real ? ', menos os créditos' : ''}` };
  }
  const nova = x.ano >= 2027;
  const nome = nova && x.regime === 'hibrido' ? 'DAS sem IBS e CBS' : nova && x.faixa === FAIXAS.length ? 'DAS e o IBS pago fora dele' : 'DAS';
  return { nome, nota: `faixa ${x.faixa}, ${FAIXAS[x.faixa! - 1]}, com alíquota efetiva de ${taxa(x.aliquota_efetiva)}` };
}

/** O mês do corretor, da comissão ao que fica. iss é a alíquota do município, sem a redução que começa em 2029. */
export function linhasDoCorretor(x: ResultadoCorretor, iss: number): LinhaDoMes[] {
  return semZeros([
    { nome: x.destaque && x.modo === 'dentro' ? 'Comissão sem o tributo' : 'Comissão', valor: r2(x.valor + x.estorno) },
    { nome: 'Comissão devolvida', valor: -x.estorno, nota: x.destaque ? 'o tributo da nota volta junto' : undefined },
    x.destaque > 0 && { nome: 'IBS e CBS na nota', valor: x.destaque, nota: `${taxa(aliquotaCorretagem(x.ano))} da comissão sem o ISS${x.cbs !== null ? `: CBS de ${reais(x.cbs)} e IBS de ${reais(x.ibs!)}` : ''}` },
    x.destaque > 0 && { nome: 'A companhia paga', valor: x.total_pago, total: true },
    { nome: 'ISS', valor: -x.iss, nota: `${taxa(iss)} no município${x.ano > 2028 ? `, reduzido em ${x.ano}` : ''}` },
    { ...guiaDe(x), valor: -x.guia },
    { nome: 'IBS e CBS a recolher', valor: -x.recolhe, nota: x.credito_usado ? `o destacado, menos ${reais(x.credito_usado)} de crédito das compras` : 'o que foi destacado na nota' },
    { nome: x.regime === 'pf' ? 'Fica com o corretor' : 'Fica na corretora', valor: x.liquido, total: true, nota: `${x.regime === 'pf' && x.ano < 2027 ? 'pessoa física não paga PIS nem Cofins. ' : ''}${ANTES_DE[x.regime]}` },
  ]);
}

/** O mês inteiro em planilha: valores digitados, as duas contas e os lançamentos. */
export function planilhaDoMes(campos: readonly (readonly [string, number | string])[], [hoje, nova]: Contas, lancamentos: Lancamento[], plano: Plano): (string | number)[][] {
  const linhas = (l: LinhaDoMes[]) => l.map((x) => [x.nome, x.valor, x.nota ?? '']);
  return [
    ['Valores do mês', 'Valor'],
    ...campos.map((c) => [...c]),
    [],
    ['Pela regra de hoje', 'Valor', 'De onde vem'],
    ...linhas(hoje),
    [],
    ['Pela regra nova', 'Valor', 'De onde vem'],
    ...linhas(nova),
    ...(lancamentos.length
      ? [[], ['Lançamento', 'Conta', 'Nome da conta', 'Débito', 'Crédito'], ...lancamentos.flatMap((l) => [...l.debitos.map(([c, v]) => [l.evento, plano[c].codigo, plano[c].nome, v, '']), ...l.creditos.map(([c, v]) => [l.evento, plano[c].codigo, plano[c].nome, '', v])])]
      : []),
  ];
}
