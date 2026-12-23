import dados from '@regras/aliquotas.json';

export const ALIQUOTAS = dados;
export const ANOS = [2027, 2028, 2029, 2030, 2031, 2032, 2033] as const;

export interface AliquotaAno {
  total: number;
  reducao_iss: number;
  cbs: number | null;
  ibs: number | null;
}

/** Soma, redução da corretagem e, quando a norma traz, a divisão entre CBS e IBS. */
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

export const fracaoIss = (ano: number) => (dados.iss_transicao.fracao as Record<string, number>)[ano];
