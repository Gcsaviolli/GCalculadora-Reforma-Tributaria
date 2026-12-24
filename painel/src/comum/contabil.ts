import { r2, type Lancamento } from '../motor/base';

export interface ContaDoPlano {
  codigo: string;
  nome: string;
  tipo: string;
}

/** Débitos menos créditos da conta. Receita e passivo saem negativos. */
export function saldoDe(itens: Lancamento[], chave: string): number {
  const soma = (lado: 'debitos' | 'creditos') => itens.flatMap((x) => x[lado]).reduce((s, [k, v]) => (k === chave ? s + v : s), 0);
  return r2(soma('debitos') - soma('creditos'));
}

/** Resultado e variação do balanço do período, tirados dos próprios lançamentos. */
export function demonstrar(itens: Lancamento[], plano: Record<string, ContaDoPlano>) {
  const saldos = Object.entries(plano)
    .map(([chave, c]) => ({ nome: c.nome, tipo: c.tipo, saldo: saldoDe(itens, chave) }))
    .filter((x) => x.saldo !== 0);
  const grupo = (tipo: string, sentido: 1 | -1) => saldos.filter((x) => x.tipo === tipo).map((x) => ({ nome: x.nome, valor: sentido * x.saldo }));
  const somar = (g: { valor: number }[]) => r2(g.reduce((s, x) => s + x.valor, 0));
  const resultado = grupo('resultado', -1);
  const ativo = grupo('ativo', 1);
  const passivo = grupo('passivo', -1);
  return { resultado, ativo, passivo, lucro: somar(resultado), totalAtivo: somar(ativo), totalPassivo: r2(somar(passivo) + somar(resultado)) };
}
