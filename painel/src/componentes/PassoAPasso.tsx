import { escrever, REGRAS, type Passo } from '../comum/passos';
import { BaseLegal } from './Regras';

/** A conta aberta em passos, com os números da tela, o motivo e a fonte de cada um. */
export function PassoAPasso({ passos }: { passos: Passo[] }) {
  return (
    <div className="duas passo-a-passo">
      {REGRAS.map(([regra, nome]) => {
        const lista = passos.filter((p) => p.regra === regra);
        if (!lista.length) return null;
        return (
          <div key={regra}>
            <h3>{nome}</h3>
            <ol>
              {lista.map((p) => (
                <li key={p.titulo}>
                  <b>{p.titulo}</b>
                  <p>{p.explica}</p>
                  <div className="formula">
                    {p.termos.map((t, i) => (
                      <span key={t.nome + i}>
                        {(i > 0 || t.sinal === '−') && <i>{t.sinal}</i>}
                        <b>{escrever(t.valor, t.formato)}</b>
                        <small>{t.nome}</small>
                      </span>
                    ))}
                    <span className="igual"><i>=</i><b>{escrever(p.resultado, p.formato)}</b><small>{p.piso && p.resultado === 0 ? 'negativo conta como zero' : 'resultado'}</small></span>
                  </div>
                  <BaseLegal regras={[p.fundamento]} />
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
