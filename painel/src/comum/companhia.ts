import dados from '@dados/companhia.json';
import { calcularCompanhia, calcularRepasse, type FatoresDeCliente, type GrupoId } from '../motor/companhia';

export const { aviso: AVISO_COMPANHIA, clientes: CLIENTES_INICIAIS, premissas: PREMISSAS } = dados;

/** A GCS Seguradora inteira, com os fatores de cliente escolhidos na tela. */
export const companhiaCom = (fatores: Required<FatoresDeCliente>, ano = 2027) => calcularCompanhia({ contas: dados.contas, ...PREMISSAS, ...fatores, ano });

/** A mesma companhia, com parte do ganho no preço. repasse vai de 0 a 1. */
export const repasseCom = (fatores: Required<FatoresDeCliente>, repasse: number, ano = 2027) => calcularRepasse({ contas: dados.contas, ...PREMISSAS, ...fatores, ano, repasse });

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
