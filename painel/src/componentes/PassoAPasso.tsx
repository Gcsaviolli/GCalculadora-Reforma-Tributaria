import { escrever, fimDosParenteses, REGRAS, type Passo } from '../comum/passos';
import { BaseLegal } from './Regras';

/** Os números do passo, com o nome de cada um embaixo. */
function Formula({ termos, resultado, formato, piso }: Passo) {
  const fim = fimDosParenteses(termos);
  return (
    <div className="formula">
      {termos.map((t, i) => (
        <span key={t.nome + i}>
          {(i > 0 || t.sinal === '−') && <i>{t.sinal}</i>}
          <b>{fim > 0 && i === 0 && '('}{escrever(t.valor, t.formato)}{i === fim && ')'}</b>
          <small>{t.nome}</small>
        </span>
      ))}
      <span className="igual"><i>=</i><b>{escrever(resultado, formato)}</b><small>{piso && resultado === 0 ? 'negativo conta como zero' : 'resultado'}</small></span>
    </div>
  );
}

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
                  <Formula {...p} />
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
