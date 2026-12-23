// Espelho de motor/base.py. ferramentas/conferir_paridade.py confere os dois.
// Regra de ArredondamentoUtils.java, da Receita (licença MIT): metade exata vai para o par.

export type Partida = [conta: string, valor: number];

export interface Lancamento {
  evento: string;
  base: string;
  debitos: Partida[];
  creditos: Partida[];
}

/** Converte para inteiro com `casas` decimais a partir do texto do número, sem erro binário. */
function escalar(valor: number, casas: number): bigint {
  if (!Number.isFinite(valor)) throw new Error('Valor inválido');
  if (Math.abs(valor) < 1e-6) return 0n;
  const [inteiro, decimal = ''] = Math.abs(valor).toString().split('.');
  const sobra = decimal.slice(casas);
  let n = BigInt(inteiro + decimal.slice(0, casas).padEnd(casas, '0'));
  if (sobra) {
    const metade = '5'.padEnd(sobra.length, '0');
    if (sobra > metade || (sobra === metade && n % 2n === 1n)) n += 1n;
  }
  return valor < 0 ? -n : n;
}

export function r2(valor: number): number {
  return Number(escalar(valor, 2)) / 100;
}

/** Valor em centavos vezes alíquota com até seis casas, em aritmética exata. */
export function tributo(valor: number, aliquota: number): number {
  const n = escalar(valor, 2) * escalar(aliquota, 6);
  const d = 1_000_000n;
  let q = n / d;
  const dobro = (n % d) * 2n;
  if (dobro > d || (dobro === d && q % 2n === 1n)) q += 1n;
  return Number(q) / 100;
}

/** Divide em parcelas iguais. Os centavos que sobram vão um a um às primeiras. */
export function dividir(valor: number, partes: number): number[] {
  if (partes < 1) throw new Error('O número de partes deve ser maior que zero');
  const centavos = Number(escalar(valor, 2));
  const base = Math.floor(centavos / partes);
  const sobra = centavos - base * partes;
  return Array.from({ length: partes }, (_, i) => (base + (i < sobra ? 1 : 0)) / 100);
}

export function lancamento(evento: string, base: string, debitos: Partida[], creditos: Partida[]): Lancamento {
  const limpar = (lado: Partida[]) => lado.map(([c, v]): Partida => [c, r2(v)]).filter(([, v]) => v !== 0);
  return { evento, base, debitos: limpar(debitos), creditos: limpar(creditos) };
}

export const diario = (itens: Lancamento[]) => itens.filter((x) => x.debitos.length || x.creditos.length);

export function totais(itens: Lancamento[]): [debito: number, credito: number] {
  const soma = (lado: 'debitos' | 'creditos') => r2(itens.flatMap((x) => x[lado]).reduce((s, [, v]) => s + v, 0));
  return [soma('debitos'), soma('creditos')];
}
