import dados from '@dados/companhia.json';
import ritmo from '@dados/dere.json';
import { calcularCompanhia, calcularReajuste, type GrupoId } from '../motor/companhia';
import { dereDoAno, type FatoresDeCliente, type Ritmo } from '../motor/dere';

export const { aviso: AVISO_COMPANHIA, clientes: CLIENTES_INICIAIS } = dados;
export const VENDAS_DO_ANO = dados.contas.premios_emitidos;
export const AVISO_RITMO = ritmo.aviso;
/** Como o ano da companhia se divide em meses. A parte do rendimento que cobre provisões sai das aplicações daqui. */
export const RITMO = ritmo as unknown as Ritmo;
const { iof, ir_efetivo, fracao_regular } = dados.premissas;
export const PREMISSAS = { iof, ir_efetivo, fracao_regular };

type Clientes = Required<FatoresDeCliente>;
const daCompanhia = (clientes: Clientes) => ({ contas: dados.contas, ritmo: RITMO, ...clientes });

/** Guarda as últimas contas. Um ano são doze balancetes, e a mesma tela pede a mesma companhia várias vezes. */
function lembrar<A extends unknown[], R>(conta: (...a: A) => R, maximo = 32) {
  const feitas = new Map<string, R>();
  return (...a: A): R => {
    const chave = JSON.stringify(a);
    if (!feitas.has(chave)) feitas.set(chave, conta(...a));
    if (feitas.size > maximo) feitas.delete(feitas.keys().next().value!);
    return feitas.get(chave)!;
  };
}

/** A GCS Seguradora em doze meses, nas duas regras, com os fatores de cliente escolhidos na tela. */
export const companhiaCom = lembrar((clientes: Clientes, ano?: number) => calcularCompanhia({ ...daCompanhia(clientes), ...PREMISSAS, ano }));

/** A mesma companhia com outro preço na regra nova. reajuste de 0,03 sobe o prêmio em 3%. */
export const reajusteCom = lembrar((clientes: Clientes, reajuste: number, ano?: number) => calcularReajuste({ ...daCompanhia(clientes), ...PREMISSAS, ano, reajuste }));

/** As doze DeREs, de março de 2027 a fevereiro de 2028. Parte do primeiro mês já pagou PIS e Cofins e só paga IBS. */
export const dereCom = lembrar((clientes: Clientes) => dereDoAno({ ...daCompanhia(clientes), fracao_regular, transicao: true }));

export const NOMES_GRUPO: Record<GrupoId, [nome: string, nota: string]> = {
  pf: ['Pessoa física', 'Não toma crédito. A indenização reduz a base.'],
  pj_sem_credito: ['PJ sem crédito', 'Simples no DAS, MEI, condomínio, entidade imune.'],
  pj_com_credito: ['PJ com crédito', 'Lucro real, presumido ou Simples híbrido.'],
};

export const LINHAS_DRE = [
  ['premios_ganhos', 'Prêmios ganhos'],
  ['sinistros', 'Sinistros, menos salvados'],
  ['comissoes', 'Comissões'],
  ['resseguro', 'Resultado com resseguro'],
  ['outras_operacionais', 'Outras despesas operacionais'],
  ['pessoal', 'Pessoal'],
  ['compras', 'Serviços, instalações e publicidade'],
  ['diversas', 'Despesas diversas'],
  ['tributos', 'Despesas com tributos'],
  ['financeiro', 'Resultado financeiro'],
  ['antes_do_ir', 'Resultado antes do IR'],
  ['participacoes', 'Participações'],
  ['ir', 'IR e contribuição social'],
  ['lucro', 'Lucro líquido'],
] as const;

export const LINHAS_ATIVO = [
  ['caixa', 'Caixa e bancos'],
  ['aplicacoes', 'Aplicações'],
  ['premios_a_receber', 'Prêmios a receber'],
  ['creditos_de_resseguro', 'Créditos com resseguradoras'],
  ['tributo_a_compensar', 'IBS e CBS a compensar'],
  ['outros_creditos', 'Outros créditos'],
  ['salvados_em_estoque', 'Salvados à venda'],
  ['comissao_diferida', 'Comissão diferida'],
  ['imobilizado_e_intangivel', 'Imobilizado e intangível'],
] as const;

export const LINHAS_PASSIVO = [
  ['contas_a_pagar', 'Contas a pagar'],
  ['tributos_a_recolher', 'Tributos a recolher'],
  ['debitos_operacionais', 'Débitos com corretoras e resseguradoras'],
  ['depositos', 'Depósitos de terceiros'],
  ['ppng', 'Prêmios não ganhos (PPNG)'],
  ['sinistros_a_pagar', 'Sinistros a pagar'],
  ['ibnr', 'Sinistros ocorridos e não avisados'],
  ['outros_debitos', 'Outros débitos'],
  ['patrimonio', 'Patrimônio líquido'],
] as const;
