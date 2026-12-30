import dados from '@regras/aliquotas.json';

export const ALIQUOTAS = dados;
export const ANOS = [2027, 2028, 2029, 2030, 2031, 2032, 2033] as const;
export const SERVICOS = ['corretagem', 'comum', 'com_conselho'] as const;
export type Servico = (typeof SERVICOS)[number];

export interface AliquotaAno {
  total: number;
  reducao_iss: number;
  cbs: number | null;
  ibs: number | null;
  cbs_com_iss: number | null;
  ibs_com_iss: number | null;
}

/** Soma, redução da corretagem e a divisão entre CBS e IBS, sem ISS e com ISS. A divisão só existe até 2028. */
export function aliquotaFinanceira(ano: number): AliquotaAno {
  const a = (dados.regime_financeiro.cronograma as Record<string, AliquotaAno>)[ano];
  if (!a) throw new Error(`Ano ${ano} fora do cronograma de regras/aliquotas.json`);
  return a;
}

export const seis = (x: number) => Math.round(x * 1e6) / 1e6;

/** Art. 233, § 10: a alíquota cai enquanto a corretagem também paga ISS. */
export function aliquotaCorretagem(ano: number): number {
  const a = aliquotaFinanceira(ano);
  return seis(a.total - a.reducao_iss);
}

/** Soma de IBS e CBS e a parte do IBS. Outro serviço paga a geral, com 30% a menos na profissão com conselho. */
export function aliquotaDoServico(servico: Servico, ano: number): [total: number, ibs: number | null] {
  if (servico === 'corretagem') return [aliquotaCorretagem(ano), aliquotaFinanceira(ano).ibs_com_iss];
  const { total, ibs } = dados.aliquota_geral;
  const fator = servico === 'com_conselho' ? 1 - dados.profissao_com_conselho.reducao : 1;
  return [seis(total * fator), seis(ibs * fator)];
}

/** IBS da corretagem pago fora do Simples, na sexta faixa. Sem divisão publicada, a conta repete a última. */
export const ibsForaDoDas = (ano: number) => aliquotaFinanceira(Math.min(ano, 2028)).ibs_com_iss!;

export const fracaoIss = (ano: number) => (dados.iss_transicao.fracao as Record<string, number>)[ano];
