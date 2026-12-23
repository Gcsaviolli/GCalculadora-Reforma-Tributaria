import { reais } from '../../comum/formato';

export interface Destino {
  nome: string;
  valor: number;
  tom: string;
}

const ALTURA = 300;
const VAO = 14;
const RESPIRO = 44;

/** Do que o segurado paga até quem fica com cada parte. A altura de cada faixa acompanha o valor. */
export function Caminho({ titulo, pago, destinos, escala, nota }: { titulo: string; pago: number; destinos: Destino[]; escala: number; nota?: string }) {
  const visiveis = destinos.filter((d) => d.valor > 0.005);
  const altura = (v: number) => (v / escala) * (ALTURA - VAO * (destinos.length - 1));
  let origem = 0;
  let chegada = 0;
  let rotulo = 0;
  const faixas = visiveis.map((d) => {
    const h = altura(d.valor);
    const f = { ...d, h, de: origem, ate: chegada, rotulo: Math.max(rotulo, chegada + h / 2 - RESPIRO / 2) };
    origem += h;
    chegada += h + VAO;
    rotulo = f.rotulo + RESPIRO;
    return f;
  });
  const total = Math.max(ALTURA, rotulo);
  return (
    <figure className="caminho">
      <figcaption><b>{titulo}</b><span>O segurado paga {reais(pago)}</span></figcaption>
      <div className="caminho-quadro" style={{ height: total }}>
        <svg viewBox={`0 0 100 ${total}`} preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width="5" height={origem} fill="var(--texto)" />
          {faixas.map((f) => (
            <path key={f.nome} d={`M5 ${f.de} C 50 ${f.de}, 50 ${f.ate}, 95 ${f.ate} V ${f.ate + f.h} C 50 ${f.ate + f.h}, 50 ${f.de + f.h}, 5 ${f.de + f.h} Z`} fill={f.tom} opacity="0.42" />
          ))}
          {faixas.map((f) => <rect key={f.nome} x="95" y={f.ate} width="5" height={Math.max(f.h, 1.5)} fill={f.tom} />)}
        </svg>
        <ul>
          {faixas.map((f) => <li key={f.nome} style={{ top: f.rotulo }}><b>{reais(f.valor)}</b><span>{f.nome}</span></li>)}
        </ul>
      </div>
      {nota && <p className="apoio">{nota}</p>}
    </figure>
  );
}
