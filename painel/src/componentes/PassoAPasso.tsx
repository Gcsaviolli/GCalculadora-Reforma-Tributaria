import { fundamento } from '../comum/catalogos';
import { escrever, REGRAS, type Passo } from '../comum/passos';
import { Fontes, Selo } from './ui';

/** A conta aberta em passos, com os números da tela, o motivo e a fonte de cada um. */
export function PassoAPasso({ passos, aberto = false }: { passos: Passo[]; aberto?: boolean }) {
  const conteudo = REGRAS.map(([regra, nome]) => {
    const lista = passos.filter((p) => p.regra === regra);
    if (!lista.length) return null;
    return (
      <div key={regra} className="passos-lado">
        <h3>{nome}</h3>
        <ol className="passos">
          {lista.map((p, i) => (
            <li key={p.titulo} className={i === lista.length - 1 ? 'chegada' : undefined}>
              <b>{p.titulo}</b>
              <p>{p.explica}</p>
              <div className="conta">
                {p.termos.map((t, j) => (
                  <span className="termo" key={t.nome + j}>
                    {(j > 0 || t.sinal === '−') && <i>{t.sinal}</i>}
                    <span><b>{escrever(t.valor, t.formato)}</b><small>{t.nome}</small></span>
                  </span>
                ))}
                <span className="termo igual"><i>=</i><span><b>{escrever(p.resultado, p.formato)}</b><small>{p.piso && p.resultado === 0 ? 'negativo conta como zero' : 'resultado'}</small></span></span>
              </div>
              <p className="apoio"><Selo grau={p.grau} /><Fontes fontes={fundamento(p.fundamento).fontes} /></p>
            </li>
          ))}
        </ol>
      </div>
    );
  });
  if (aberto) return <div className="passo-a-passo">{conteudo}</div>;
  return (
    <details className="guia passo-a-passo">
      <summary>Ver a conta, passo a passo, com estes números</summary>
      {conteudo}
    </details>
  );
}

