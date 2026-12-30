// Espelho de motor/base.py. ferramentas/conferir_paridade.py confere os dois.
// Regra de ArredondamentoUtils.java, da Receita (licença MIT): metade exata vai para o par.

export type Partida = [conta: string, valor: number];

export interface Lancamento {
  evento: string;
  base: string;
  debitos: Partida[];
  creditos: Partida[];
}

/** O número por extenso. Abaixo de um milionésimo o JavaScript escreve em potência de dez. */
function porExtenso(valor: number): string {
  const [digitos, potencia] = valor.toString().split('e-');
  return potencia ? `0.${'0'.repeat(Number(potencia) - 1)}${digitos.replace('.', '')}` : digitos;
}

/** Converte para inteiro com `casas` decimais a partir do texto do número, sem erro binário. */
function escalar(valor: number, casas: number): bigint {
  if (!Number.isFinite(valor)) throw new Error('Valor inválido');
  const [inteiro, decimal = ''] = porExtenso(Math.abs(valor)).split('.');
  const sobra = decimal.slice(casas);
  let n = BigInt(inteiro + decimal.slice(0, casas).padEnd(casas, '0'));
  if (sobra) {
    const metade = '5'.padEnd(sobra.length, '0');
    if (sobra > metade || (sobra === metade && n % 2n === 1n)) n += 1n;
  }
  return valor < 0 ? -n : n;
}

/** Arredonda para o número de casas pedido, com metade exata para o par. */
export function arredondar(valor: number, casas: number): number {
  const escala = 10 ** casas;
  const n = valor * escala;
  // Longe da metade exata, a conta direta dá o mesmo resultado e é bem mais rápida.
  if (Math.abs(n) < 1e11 && Math.abs((Math.abs(n) % 1) - 0.5) > 1e-4) return Math.round(n) / escala + 0;
  return Number(escalar(valor, casas)) / escala;
}

/** Arredonda para centavos. */
export const r2 = (valor: number) => arredondar(valor, 2);

/** Valor em centavos vezes alíquota com até seis casas, em aritmética exata. */
export function tributo(valor: number, aliquota: number): number {
  const n = escalar(valor, 2) * escalar(aliquota, 6);
  const d = 1_000_000n;
  let q = n / d;
  const dobro = (n % d) * 2n;
  if (dobro > d || (dobro === d && q % 2n === 1n)) q += 1n;
  return Number(q) / 100;
}

export const soma = (lista: number[]) => lista.reduce((s, x) => s + x, 0);

/** Tributo com arredondamento simétrico para valores que reduzem a base. */
export function tributoComSinal(valor: number, aliquota: number): number {
  const t = tributo(Math.abs(valor), aliquota);
  return valor < 0 && t ? -t : t;
}

/** Divide o total pelos pesos. Os centavos que sobram ficam na maior parte. */
export function repartir(total: number, pesos: number[]): number[] {
  const todos = soma(pesos);
  if (todos <= 0) throw new Error('Os pesos precisam somar mais que zero');
  const partes = pesos.map((p) => r2((total * p) / todos));
  const maior = pesos.indexOf(Math.max(...pesos));
  partes[maior] = r2(total - soma(partes.filter((_, i) => i !== maior)));
  return partes;
}

/** Monta um lançamento e descarta linhas sem valor. */
export function lancamento(evento: string, base: string, debitos: Partida[], creditos: Partida[]): Lancamento {
  const limpar = (lado: Partida[]) => lado.map(([c, v]): Partida => [c, r2(v)]).filter(([, v]) => v !== 0);
  return { evento, base, debitos: limpar(debitos), creditos: limpar(creditos) };
}

/** Retira do diário os eventos que ficaram sem nenhuma linha. */
export const diario = (itens: Lancamento[]) => itens.filter((x) => x.debitos.length || x.creditos.length);
