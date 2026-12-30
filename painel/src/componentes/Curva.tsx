import { useState, type CSSProperties, type PointerEvent } from 'react';

export interface Serie {
  nome: string;
  /** Nome da cor em base.css, sem os dois traços. */
  cor: string;
  valores: readonly number[];
  /** Onde o nome fica em relação à linha. */
  lado?: 'cima' | 'baixo';
}

/** Linhas na mesma régua. A tabela embaixo do gráfico traz os mesmos números para quem não vê o desenho. */
export function Curva({ titulo, xs, series, marca, formatoX, formatoY, passoX, passoY = 10, nomesNo = 'fim', pontos }: { titulo: string; xs: readonly number[]; series: readonly Serie[]; marca?: { x: number; nome: string } | null; formatoX: (x: number) => string; formatoY: (y: number) => string; passoX: number; passoY?: number; /** Em que ponta da linha o nome é escrito. */ nomesNo?: 'comeco' | 'fim'; /** Marca cada valor. É para série com um valor por ano. */ pontos?: boolean }) {
  const [ponto, setPonto] = useState<number>();
  const todos = series.flatMap((s) => s.valores);
  const piso = Math.floor(Math.min(...todos) / passoY) * passoY;
  const teto = Math.ceil(Math.max(...todos) / passoY) * passoY;
  const [x0, x1] = [xs[0], xs[xs.length - 1]];
  const px = (x: number) => ((x - x0) / (x1 - x0)) * 100;
  const py = (y: number) => 100 - ((y - piso) / (teto - piso)) * 100;
  const riscos = Array.from({ length: Math.round((teto - piso) / passoY) + 1 }, (_, i) => piso + i * passoY);
  const seguir = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const alvo = x0 + Math.min(1, Math.max(0, (e.clientX - left) / width)) * (x1 - x0);
    setPonto(xs.reduce((m, x, i) => (Math.abs(x - alvo) < Math.abs(xs[m] - alvo) ? i : m), 0));
  };
  const onde = (x: number, y: number) => ({ left: `${px(x)}%`, top: `${py(y)}%` });
  return (
    <figure className="curva">
      <figcaption>{titulo}</figcaption>
      <div className="quadro" aria-hidden="true">
        <div className="eixo-y">{riscos.map((y) => <span key={y} style={{ top: `${py(y)}%` }}>{formatoY(y)}</span>)}</div>
        <div className="plano" onPointerMove={seguir} onPointerDown={seguir} onPointerLeave={() => setPonto(undefined)}>
          {riscos.map((y) => <i key={y} className="risco" style={{ top: `${py(y)}%` }} />)}
          {marca && marca.x > x0 && marca.x < x1 && <span className={px(marca.x) > 60 ? 'marca-x da-direita' : 'marca-x'} style={{ left: `${px(marca.x)}%` }}><small>{marca.nome}</small></span>}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {series.map((s) => <polyline key={s.nome} points={s.valores.map((v, i) => `${px(xs[i])},${py(v)}`).join(' ')} style={{ stroke: `var(--${s.cor})` }} />)}
          </svg>
          {pontos && series.flatMap((s) => s.valores.map((v, i) => <i key={s.nome + xs[i]} className="bolinha" style={{ ...onde(xs[i], v), background: `var(--${s.cor})` }} />))}
          {series.map((s) => (
            <span key={s.nome} className={`ponta ${s.lado ?? 'cima'} ${nomesNo}`} style={{ top: `${py(nomesNo === 'fim' ? s.valores[s.valores.length - 1] : s.valores[0])}%`, '--cor': `var(--${s.cor})` } as CSSProperties}>{s.nome}</span>
          ))}
          {ponto !== undefined && (
            <>
              <i className="mira" style={{ left: `${px(xs[ponto])}%` }} />
              {series.map((s) => <i key={s.nome} className="bolinha" style={{ ...onde(xs[ponto], s.valores[ponto]), background: `var(--${s.cor})` }} />)}
              <div className={px(xs[ponto]) > 50 ? 'leitura da-direita' : 'leitura'} style={{ left: `${px(xs[ponto])}%` }}>
                <b>{formatoX(xs[ponto])}</b>
                {series.map((s) => <span key={s.nome}><i style={{ background: `var(--${s.cor})` }} />{s.nome}<b>{formatoY(s.valores[ponto])}</b></span>)}
              </div>
            </>
          )}
        </div>
        <div className="eixo-x">{xs.filter((x) => x === x0 || x % passoX === 0).map((x) => <span key={x} className={x === x0 ? 'primeiro' : x === x1 ? 'ultimo' : undefined} style={{ left: `${px(x)}%` }}>{formatoX(x)}</span>)}</div>
      </div>
    </figure>
  );
}
