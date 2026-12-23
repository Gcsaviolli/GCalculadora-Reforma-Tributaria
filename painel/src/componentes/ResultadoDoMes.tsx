import contas from '@regras/contas.json';
import type { Lancamento } from '../motor/base';
import { demonstrar } from '../comum/contabil';
import { num, reais } from '../comum/formato';
import { Diario } from './graficos';
import { Linha } from './ui';

const PLANO = contas.demais_verticais;
const conta = (k: string) => PLANO[k as keyof typeof PLANO];

function Grupo({ titulo, itens, rotuloTotal, total }: { titulo: string; itens: { nome: string; valor: number }[]; rotuloTotal: string; total: number }) {
  return (
    <div>
      <h3>{titulo}</h3>
      <dl>
        {itens.map((x) => <Linha key={x.nome} nome={x.nome} valor={reais(x.valor)} />)}
        <Linha nome={rotuloTotal} valor={reais(total)} total />
      </dl>
    </div>
  );
}

/** Lançamentos do mês e, a partir deles, o resultado e o que mudou no balanço. */
export function ResultadoDoMes({ itens }: { itens: Lancamento[] }) {
  const d = demonstrar(itens, PLANO);
  return (
    <>
      <Diario itens={itens} conta={conta} formato={(x) => num(x, 2)} />
      <div className="lado secao">
        <Grupo titulo="Resultado do mês" itens={d.resultado} rotuloTotal="Resultado, antes de IR e contribuição social" total={d.lucro} />
        <div>
          <Grupo titulo="O que mudou no ativo" itens={d.ativo} rotuloTotal="Variação do ativo" total={d.totalAtivo} />
          <div style={{ marginTop: 28 }}>
            <Grupo titulo="O que mudou no passivo e no patrimônio" itens={[...d.passivo, { nome: 'Resultado do mês', valor: d.lucro }]} rotuloTotal="Variação do passivo e do patrimônio" total={d.totalPassivo} />
          </div>
        </div>
      </div>
      <p className="apoio">Resultado e balanço saem dos lançamentos acima. IBS e CBS não aparecem no resultado, porque não são receita nem despesa.</p>
    </>
  );
}
