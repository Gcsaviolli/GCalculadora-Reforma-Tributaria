import { extremos, type Motivo } from '../comum/ajustes';
import { comSinal, reais } from '../comum/formato';
import { r2 } from '../motor/base';
import { Texto } from './Balao';

const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);

/** Cascata do tributo de hoje até o novo. Cada barra começa onde a anterior terminou. */
export function PorQueMuda({ hoje, nova, motivos, semEfeito }: { hoje: number; nova: number; motivos: Motivo[]; semEfeito: string[] }) {
  let corrente = hoje;
  const barras = motivos.map((m) => {
    const de = corrente;
    corrente = r2(corrente + m.valor);
    return { ...m, de, ate: corrente };
  });
  const pontos = [0, hoje, nova, ...barras.flatMap((b) => [b.de, b.ate])];
  const min = Math.min(...pontos);
  const faixa = Math.max(...pontos) - min || 1;
  const lugar = (a: number, b: number) => ({ left: `${((Math.min(a, b) - min) / faixa) * 100}%`, width: `${(Math.abs(a - b) / faixa) * 100}%` });
  const { reduz, aumenta } = extremos(motivos);
  const diferenca = r2(nova - hoje);
  return (
    <div className="por-que">
      <h3>Por que o valor muda</h3>
      <p>
        {Math.abs(diferenca) < 0.005 ? 'O tributo fica igual.' : `O contrato paga ${reais(Math.abs(diferenca))} a ${diferenca > 0 ? 'mais' : 'menos'} na regra nova.`}
        {reduz && ` O que mais reduz: ${minuscula(reduz.nome)}.`}
        {aumenta && ` O que mais aumenta: ${minuscula(aumenta.nome)}.`}
      </p>
      <ol className="degraus">
        <li className="ponta"><span><b>Tributo hoje</b></span><span className="regua" aria-hidden="true"><i style={lugar(0, hoje)} /></span><b>{reais(hoje)}</b></li>
        {barras.map((b) => (
          <li key={b.nome} className={b.valor > 0 ? 'sobe' : 'desce'}>
            <span>{b.nome}<small>{b.porque}</small></span>
            <span className="regua" aria-hidden="true"><i style={lugar(b.de, b.ate)} /></span>
            <b>{comSinal(b.valor)}</b>
          </li>
        ))}
        <li className="ponta"><span><b>Tributo na regra nova</b></span><span className="regua" aria-hidden="true"><i style={lugar(0, nova)} /></span><b>{reais(nova)}</b></li>
      </ol>
      {semEfeito.length > 0 && <p className="apoio">Sem efeito na regra nova: <Texto>{`${semEfeito.map((s) => minuscula(s)).join(', ')}.`}</Texto></p>}
    </div>
  );
}
