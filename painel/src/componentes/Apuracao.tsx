import type { ReactNode } from 'react';
import { aliquotaFinanceira } from '../motor/regras';
import type { Apuracao } from '../motor/apuracao';
import { comSinal, menos, num, reais } from '../comum/formato';
import { Destaques, Linha } from './ui';

export interface Parcela {
  nome: string;
  valor: number;
  nota?: string;
}

const visiveis = (p: Parcela[]) => p.filter((x) => x.valor !== 0);

/** Da receita ao valor a recolher, com o que soma, o que deduz e o crédito das compras. */
export function BlocoApuracao({ a, ano, soma, deduz, nota }: { a: Apuracao; ano: number; soma: Parcela[]; deduz: Parcela[]; nota?: ReactNode }) {
  const dividido = a.cbs !== null && a.ibs !== null;
  return (
    <div>
      <h3>Regra nova, {ano}</h3>
      <dl>
        {visiveis(soma).map((p) => <Linha key={p.nome} nome={p.nome} valor={reais(p.valor)} nota={p.nota} graus={['norma']} />)}
        {visiveis(deduz).map((p) => <Linha key={p.nome} nome={p.nome} valor={menos(p.valor)} nota={p.nota} graus={['norma']} />)}
        <Linha nome="Margem tributada" valor={reais(a.base)} nota={a.margem < 0 ? `negativa em ${reais(-a.margem)}, que abate meses seguintes` : ''} total />
        <Linha nome={`IBS e CBS, ${num(aliquotaFinanceira(ano).total * 100, 2)}%`} valor={reais(a.tributo)} graus={['norma']} nota={dividido ? `CBS de ${reais(a.cbs!)} e IBS de ${reais(a.ibs!)}` : 'a norma localizada não traz a divisão entre CBS e IBS neste ano'} />
        <Linha nome="Crédito das compras usado" valor={menos(a.credito_usado)} graus={['estimativa']} nota={`de ${reais(a.credito_compras)} disponíveis`} />
        <Linha nome="A recolher" valor={reais(a.a_recolher)} total />
        {a.saldo_credor > 0 && <Linha nome="Saldo credor para os meses seguintes" valor={reais(a.saldo_credor)} />}
      </dl>
      {nota}
    </div>
  );
}

export function Comparacao({ antes, depois, diferenca, textoDepois }: { antes: number; depois: number; diferenca: number; textoDepois: string }) {
  return (
    <Destaques
      itens={[
        { valor: reais(antes), texto: 'de tributo no mês, pela regra atual' },
        { valor: reais(depois), texto: textoDepois },
        { valor: Math.abs(diferenca) < 0.005 ? 'Sem mudança' : comSinal(diferenca), texto: 'de diferença no mês' },
      ]}
    />
  );
}
