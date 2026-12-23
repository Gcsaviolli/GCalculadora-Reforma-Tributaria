import { aliquotaFinanceira } from './regras';
import { ramoNovo } from './companhia';

export type Leitura = 'acima' | 'cheio' | 'alto' | 'baixo' | 'dentro';

/** Compara a base embutida em uma proposta com a margem do ramo em todos os cenários. */
export function conferirProposta({ premio, tributo, cenarios, ano, credito }: { premio: number; tributo: number; cenarios: { base: number[] } & Record<string, number[]>; ano: number; credito: boolean }) {
  const aliquota = aliquotaFinanceira(ano).total;
  const base = (indices: number[]) => ramoNovo({ indices, ano, credito }).base;
  const bases = Object.values(cenarios).map(base);
  const [minima, maxima] = [Math.min(...bases), Math.max(...bases)];
  const media = base(cenarios.base);
  const implicita = tributo / aliquota / premio;
  let leitura: Leitura = 'dentro';
  if (implicita > 1.02) leitura = 'acima';
  else if (implicita >= 0.97) leitura = 'cheio';
  else if (implicita > maxima * 1.1) leitura = 'alto';
  else if (implicita < minima * 0.9) leitura = 'baixo';
  const esperado = premio * media * aliquota;
  return { aliquota, implicita, media, minima, maxima, esperado, diferenca: tributo - esperado, leitura };
}
