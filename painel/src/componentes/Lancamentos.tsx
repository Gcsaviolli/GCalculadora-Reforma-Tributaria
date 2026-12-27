import type { Lancamento } from '../motor/base';
import { demonstrar, type ContaDoPlano } from '../comum/contabil';
import { num, reais } from '../comum/formato';
import { Conta } from './dados';

const LADOS = [['debitos', 'D', 'Débito'], ['creditos', 'C', 'Crédito']] as const;
type Plano = Record<string, ContaDoPlano>;

/** Lançamentos como no livro diário: o débito primeiro, o crédito recuado. */
export function Lancamentos({ itens, plano }: { itens: Lancamento[]; plano: Plano }) {
  return (
    <ol className="diario">
      {itens.map((x, i) => (
        <li key={i}>
          <p><b>{x.evento}</b>{x.base && <small>{x.base}</small>}</p>
          <ul>
            {LADOS.flatMap(([lado, letra, nome]) =>
              x[lado].map(([chave, valor], j) => (
                <li key={lado + j} className={lado}>
                  <span className="lado-da-conta"><span aria-hidden="true">{letra}</span><span className="so-leitor">{nome}</span></span>
                  <span>{plano[chave].nome}<small>{plano[chave].codigo || 'sem código no elenco'}</small></span>
                  <b>{num(valor, 2)}</b>
                </li>
              )),
            )}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** O que os lançamentos do mês fazem no resultado e no balanço. */
export function ResultadoDoMes({ itens, plano }: { itens: Lancamento[]; plano: Plano }) {
  const d = demonstrar(itens, plano);
  const linhas = (grupo: { nome: string; valor: number }[], nome: string, total: number) => [...grupo.map((x) => ({ nome: x.nome, valor: reais(x.valor) })), { nome, valor: reais(total), total: true }];
  return (
    <div className="duas">
      <div>
        <h3>Resultado do mês</h3>
        <Conta linhas={linhas(d.resultado, 'Antes de pessoal, outras despesas e IR', d.lucro)} />
      </div>
      <div className="pilha">
        <div><h3>O que mudou no ativo</h3><Conta linhas={linhas(d.ativo, 'Variação do ativo', d.totalAtivo)} /></div>
        <div><h3>No passivo e no patrimônio</h3><Conta linhas={linhas([...d.passivo, { nome: 'Resultado do mês', valor: d.lucro }], 'Variação do passivo', d.totalPassivo)} /></div>
      </div>
    </div>
  );
}
