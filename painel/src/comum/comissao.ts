import { calcularCorretor, type Modo, type Regime, type ResultadoCorretor } from '../motor/corretor';

export const NOMES_REGIME: Record<Regime, string> = {
  pf: 'Pessoa física',
  simples: 'Simples, tudo no DAS',
  hibrido: 'Simples híbrido, IBS e CBS por fora',
  presumido: 'Lucro presumido',
  real: 'Lucro real',
};
export const FAIXAS = ['até R$ 180 mil', 'até R$ 360 mil', 'até R$ 720 mil', 'até R$ 1,8 milhão', 'até R$ 3,6 milhões', 'até R$ 4,8 milhões'];
export const noSimples = (r: Regime) => r === 'simples' || r === 'hibrido';
/** Regimes que apuram IBS e CBS pela regra geral e tomam crédito das compras. */
export const tomaCredito = (r: Regime) => r === 'hibrido' || r === 'presumido' || r === 'real';

export interface Cenario {
  regime: Regime;
  comissao: number;
  iss: number;
  modo: Modo;
  creditoCompras: number;
  creditoPisCofins: number;
  hoje: ResultadoCorretor;
  novo: ResultadoCorretor;
  /** Mesmo mês de 2027 com o tributo na outra posição: somado ou dentro da comissão. */
  outroModo: ResultadoCorretor;
}

export function calcularMes(c: Pick<Cenario, 'regime' | 'comissao' | 'iss' | 'modo' | 'creditoCompras' | 'creditoPisCofins'>, ano: number, modo = c.modo, regime = c.regime) {
  return calcularCorretor({
    comissao: c.comissao,
    regime,
    ano,
    aliquota_iss: c.iss,
    modo,
    credito_compras: c.creditoCompras,
    credito_pis_cofins: c.creditoPisCofins,
  });
}

export function montarCenario(entrada: Pick<Cenario, 'regime' | 'comissao' | 'iss' | 'modo' | 'creditoCompras' | 'creditoPisCofins'>): Cenario | { erro: string } {
  if (!(entrada.comissao > 0)) return { erro: 'Digite a comissão do mês.' };
  const c = {
    ...entrada,
    creditoCompras: tomaCredito(entrada.regime) ? entrada.creditoCompras : 0,
    creditoPisCofins: entrada.regime === 'real' ? entrada.creditoPisCofins : 0,
  };
  const hoje = calcularMes(c, 2026);
  if (!hoje) return { erro: 'Acima de R$ 4,8 milhões por ano não cabe no Simples. Escolha outro regime ou diminua a comissão.' };
  return { ...c, hoje, novo: calcularMes(c, 2027)!, outroModo: calcularMes(c, 2027, c.modo === 'fora' ? 'dentro' : 'fora')! };
}
