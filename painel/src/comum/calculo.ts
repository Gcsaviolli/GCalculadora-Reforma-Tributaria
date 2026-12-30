import companhiaJson from '@dados/companhia.json';
import { TIPOS_RESSEGURADORA, type BaseFechada, type calcularResseguradora, type EntradaResseguradora, type MesDaSeguradora } from '../motor/apuracao';
import { r2, type Lancamento } from '../motor/base';
import type { ResultadoCorretor } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../motor/regras';
import { ANTES_DE, FAIXAS, noSimples } from './comissao';
import { CLIENTES_INICIAIS, companhiaCom, PREMISSAS } from './companhia';
import { demonstrar, type ContaDoPlano } from './contabil';
import { RESSEGURADORA, resseguradoraCom } from './executivo';
import { num, reais, taxa } from './formato';
import type { MesDaCompanhia } from './vidas';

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
export function mesDaCompanhia(): MesDaCompanhia {
  const { contas } = companhiaJson;
  const { carteira, apuracao } = companhiaCom(CLIENTES_INICIAIS);
  const [pf, sem, com] = carteira.grupos;
  return {
    premios_recebidos: aoMilhar(apuracao.recebido),
    premios_emitidos: aoMilhar(contas.premios_emitidos),
    aumento_ppng: aoMilhar(contas.aumento_ppng),
    parte_com_credito: r2(CLIENTES_INICIAIS.participacao_pj * CLIENTES_INICIAIS.pj_com_credito),
    sinistros_sem_credito: aoMilhar(pf.sinistro + sem.sinistro),
    sinistros_com_credito: aoMilhar(com.sinistro),
    salvados: aoMilhar(pf.salvados + sem.salvados),
    comissoes: aoMilhar(contas.comissoes),
    restituicoes: 0,
    cosseguro_cedido: 0,
    resseguro_cedido: aoMilhar(contas.resseguro_cedido),
    recuperacao_resseguro: aoMilhar(contas.recuperacao_resseguro + com.salvados),
    rendimento_reservas: aoMilhar(apuracao.rendimento),
    base_negativa_anterior: 0,
    compras_pagas: aoMilhar(contas.servicos_de_terceiros + contas.instalacoes + contas.publicidade),
    fracao_regular: PREMISSAS.fracao_regular,
    ano: 2027,
  };
}

/** O mês da GCS Resseguradora que abre a tela de Impacto. */
export function mesDaGcsResseguradora(): Required<EntradaResseguradora> {
  const { premios_aceitos, retrocessao, sinistros, compras, tipo } = resseguradoraCom(RESSEGURADORA);
  return { premios_aceitos, retrocessao, sinistros, comissoes: 0, compras_pagas: compras, fracao_regular: RESSEGURADORA.regulares / 100, tipo, aumento_ppng: 0 };
}

/** O que sobra no mês antes de pessoal, outras despesas e IR. Hoje o crédito não existe, e PIS e Cofins são despesa. */
export function sobraDoMes(lancamentos: Lancamento[], plano: Plano, credito: number, pisCofins: number) {
  const nova = demonstrar(lancamentos, plano).lucro;
  return { hoje: r2(nova - credito - pisCofins), nova };
}

const semZeros = (linhas: (LinhaDoMes | false)[]) => linhas.filter((l): l is LinhaDoMes => l !== false && (l.total || l.valor !== 0));
const linhaDaProvisao = (aumento: number): LinhaDoMes => ({ nome: aumento < 0 ? 'Parte que voltou da provisão' : 'Parte que foi para a provisão', valor: -aumento, nota: 'só conta quando o risco corre' });

/** Uma das duas bases do mês, do que entrou até o valor sobre o qual a alíquota incide. */
function linhasDaBase(b: BaseFechada, quem: string, somam: LinhaDoMes[], ano: number): LinhaDoMes[] {
  const divisor = num(1 + aliquotaFinanceira(ano).total, 4);
  return [
    ...somam,
    { nome: 'Tributo que veio dentro', valor: r2(b.base_cbs - b.margem), nota: `${reais(b.margem)} ÷ ${divisor}` },
    { nome: 'Base negativa de meses anteriores', valor: -b.usada_cbs },
    { nome: `Base de ${quem}`, valor: b.base_cbs < 0 ? b.base_cbs : b.apurada_cbs, total: true, nota: b.base_cbs < 0 ? 'negativa. Reduz só esta mesma base, nos meses seguintes, por até cinco anos' : undefined },
  ];
}

export function contasDaSeguradora(e: MesDaCompanhia, x: MesDaSeguradora): Contas {
  const { sem_credito: sem, com_credito: com, hoje } = x;
  const a = aliquotaFinanceira(e.ano);
  const outras = (b: BaseFechada, sinistros: number) => ({ nome: 'Comissões, devoluções e cosseguro', valor: -r2(b.deducoes - sinistros), nota: e.parte_com_credito > 0 && e.parte_com_credito < 1 ? 'a parte destes clientes, pelo total da nota' : 'pelo total da nota' });
  const temSem = sem.receitas || sem.aplicacoes || sem.deducoes;
  const temCom = com.receitas || com.deducoes;
  return [
    semZeros([
      { nome: 'Prêmios emitidos', valor: e.premios_emitidos, nota: 'mesmo sem receber' },
      { nome: 'Prêmios devolvidos', valor: -e.restituicoes },
      linhaDaProvisao(e.aumento_ppng),
      { nome: 'Cosseguro e resseguro cedidos', valor: -hoje.cedidos },
      { nome: 'Indenizações, menos salvados e resseguro', valor: -hoje.indenizacoes, nota: 'de qualquer cliente' },
      { nome: 'Base de PIS e Cofins', valor: hoje.base, total: true, nota: 'a comissão não reduz' },
      { nome: 'A recolher', valor: hoje.tributo, total: true, nota: `${taxa(ALIQUOTAS.regra_atual.pis_cofins_companhia)} da base. O IOF fica fora, porque é do segurado` },
    ]),
    semZeros([
      ...(temSem || !temCom
        ? linhasDaBase(sem, 'quem não toma crédito', [
            { nome: 'Prêmios de quem não toma crédito', valor: r2(sem.receitas - e.salvados), nota: 'o que entrou no banco' },
            { nome: 'Salvados vendidos', valor: e.salvados },
            { nome: 'Rendimento das reservas', valor: sem.aplicacoes, nota: `${taxa(1 - e.parte_com_credito)} do rendimento, a parte destes clientes` },
            { nome: 'Indenizações a quem não toma crédito', valor: -e.sinistros_sem_credito },
            outras(sem, e.sinistros_sem_credito),
          ], e.ano)
        : []),
      ...(temCom
        ? linhasDaBase(com, 'quem toma crédito', [
            { nome: 'Prêmios de quem toma crédito', valor: com.receitas, nota: e.sinistros_com_credito ? `a indenização de ${reais(e.sinistros_com_credito)} não reduz` : 'o que entrou no banco' },
            outras(com, 0),
          ], e.ano)
        : []),
      ...(x.cbs === null || x.ibs === null
        ? [{ nome: 'IBS e CBS', valor: x.tributo, nota: `${taxa(a.total)} das bases. A divisão deste ano ainda não saiu` }]
        : [
            { nome: 'CBS', valor: x.cbs, nota: `${taxa(a.cbs!, 3)} das bases` },
            { nome: 'IBS', valor: x.ibs, nota: `${taxa(a.ibs!, 3)}, metade do estado e metade do município` },
          ]),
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
          linhaDaProvisao(e.aumento_ppng),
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
