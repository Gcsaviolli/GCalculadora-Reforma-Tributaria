import type { Regime } from '../motor/corretor';

export const NOMES_REGIME: Record<Regime, string> = {
  pf: 'Pessoa física',
  simples: 'Simples, tudo no DAS',
  hibrido: 'Simples híbrido, IBS e CBS por fora',
  presumido: 'Lucro presumido',
  real: 'Lucro real',
};
/** O que ainda sai do que fica com o corretor, em cada regime. */
export const ANTES_DE: Record<Regime, string> = {
  pf: 'antes de INSS e IR',
  simples: 'antes dos custos',
  hibrido: 'antes dos custos',
  presumido: 'antes de IR, contribuição social e custos',
  real: 'antes de IR, contribuição social e custos',
};
export const FAIXAS = ['até R$ 180 mil', 'até R$ 360 mil', 'até R$ 720 mil', 'até R$ 1,8 milhão', 'até R$ 3,6 milhões', 'até R$ 4,8 milhões'];
export const noSimples = (r: Regime) => r === 'simples' || r === 'hibrido';
/** Regimes que apuram IBS e CBS pela regra geral e tomam crédito das compras. */
export const tomaCredito = (r: Regime) => r === 'hibrido' || r === 'presumido' || r === 'real';
