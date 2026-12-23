import { FAMILIAS, RAMOS } from '../comum/catalogos';
import type { LinhaProduto } from '../comum/exemplos';
import { comSinal, num, reais } from '../comum/formato';
import { Campo, Selo } from './ui';

/** Lista de produtos de seguro, separada por família. */
export function CampoProduto({ rotulo = 'Produto', dica, valor, mudar, extra }: { rotulo?: string; dica: string; valor: string; mudar: (codigo: string) => void; extra?: readonly [valor: string, nome: string] }) {
  return (
    <Campo rotulo={rotulo} dica={dica} largo>
      {(ids) => (
        <select {...ids} value={valor} onChange={(e) => mudar(e.target.value)}>
          {extra && <option value={extra[0]}>{extra[1]}</option>}
          {FAMILIAS.map((f) => (
            <optgroup key={f} label={f}>
              {RAMOS.filter((r) => r.familia === f).map((r) => <option key={r.codigo} value={r.codigo}>{r.nome}</option>)}
            </optgroup>
          ))}
        </select>
      )}
    </Campo>
  );
}

const inteiro = (v: number) => reais(v, 0);

/** Todos os produtos da visão, com a mesma conta. O botão leva o exemplo para as outras abas. */
export function TabelaDeProdutos({ linhas, entrada, escolhido, abrir }: { linhas: LinhaProduto[]; entrada: string; escolhido: string; abrir: (id: string) => void }) {
  return (
    <>
      <p className="selos"><Selo grau="exemplo" /><span className="apoio">Um mês por produto, em reais. Todos os valores foram inventados.</span></p>
      <table className="quadro produtos">
        <thead>
          <tr><th scope="col">Produto</th><th scope="col">{entrada}</th><th scope="col">PIS e Cofins hoje</th><th scope="col">IBS e CBS 2027</th><th scope="col">Crédito das compras</th><th scope="col">Diferença no mês</th><th scope="col">A cada R$&nbsp;1.000</th><th scope="col"><span className="so-leitor">Ação</span></th></tr>
        </thead>
        <tbody>
          {linhas.map((x) => (
            <tr key={x.id} aria-current={x.id === escolhido || undefined}>
              <th scope="row">{x.nome}<small className="apoio">{x.contexto}</small></th>
              <td data-c={entrada}>{inteiro(x.entrada)}</td>
              <td data-c="PIS e Cofins hoje">{inteiro(x.hoje)}</td>
              <td data-c="IBS e CBS 2027">{inteiro(x.tributo)}</td>
              <td data-c="Crédito das compras">{inteiro(x.credito)}</td>
              <td data-c="Diferença no mês">{comSinal(x.diferenca, inteiro)}</td>
              <td data-c="A cada R$ 1.000">{num((x.hoje / x.entrada) * 1000, 2)} para {num((x.tributo / x.entrada) * 1000, 2)}</td>
              <td><button type="button" className="elo" aria-label={`Abrir a conta de ${x.nome}`} onClick={() => abrir(x.id)}>Abrir a conta</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
