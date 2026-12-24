import { useRef, useState, type ReactNode } from 'react';
import { reais } from '../comum/formato';

export interface Parada {
  quando: string;
  titulo: string;
  /** Total acumulado até aqui, pela regra de hoje e pela nova. */
  hoje: number;
  nova: number;
  conteudo: ReactNode;
}

function Acumulado({ p, teto, texto }: { p: Parada; teto: number; texto: string }) {
  const barra = (nome: string, v: number, classe?: string) => (
    <span className="acumulado-linha">
      <span>{nome}</span>
      <i aria-hidden="true"><i className={classe} style={{ width: `${(Math.max(0, v) / teto) * 100}%` }} /></i>
      <b>{reais(v)}</b>
    </span>
  );
  return (
    <div className="acumulado">
      <b>{texto}, até aqui</b>
      {barra('Hoje', p.hoje)}
      {barra('Nova', p.nova, 'nova')}
    </div>
  );
}

/** A vida do contrato, uma etapa por vez. A última parada é o resultado. */
export function Percurso({ paradas, resultado, texto }: { paradas: Parada[]; resultado: ReactNode; texto: string }) {
  const [atual, setAtual] = useState(0);
  const [tudo, setTudo] = useState(false);
  const topo = useRef<HTMLDivElement>(null);
  const fim = paradas.length;
  const teto = Math.max(1, ...paradas.flatMap((p) => [p.hoje, p.nova]));
  const irPara = (i: number) => {
    setAtual(i);
    const el = topo.current;
    if (!el) return;
    // A etapa nova começa no alto. Só rola se o começo tiver ficado para trás.
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView();
    const botao = el.querySelectorAll<HTMLElement>('.paradas button')[i];
    const trilho = botao?.parentElement?.parentElement;
    if (botao && trilho) trilho.scrollLeft = botao.offsetLeft - trilho.offsetLeft - (trilho.clientWidth - botao.offsetWidth) / 2;
  };
  const parada = (p: Parada, i: number) => (
    <section className="parada" key={i} aria-label={`Etapa ${i + 1}: ${p.titulo}`}>
      <p className="quando">{p.quando}</p>
      <h3>{p.titulo}</h3>
      {p.conteudo}
      <Acumulado p={p} teto={teto} texto={texto} />
    </section>
  );
  return (
    <div className="percurso" ref={topo}>
      <div className="percurso-topo">
        <h3>Etapa por etapa</h3>
        <button type="button" className="elo ver-tudo" aria-pressed={tudo} onClick={() => setTudo(!tudo)}>{tudo ? 'Ver uma por vez' : 'Ver todas de uma vez'}</button>
      </div>
      {!tudo && (
        <ol className="paradas">
          {[...paradas.map((p) => [p.titulo, p.quando]), ['Resultado', 'A vida inteira']].map(([titulo, quando], i) => (
            <li key={i}><button type="button" className={i < atual ? 'passada' : undefined} aria-current={i === atual ? 'step' : undefined} onClick={() => irPara(i)}><b>{titulo}</b><small>{quando}</small></button></li>
          ))}
        </ol>
      )}
      <div aria-live={tudo ? undefined : 'polite'}>{tudo ? paradas.map(parada) : atual < fim && parada(paradas[atual], atual)}</div>
      {(tudo || atual === fim) && <section className="parada" aria-label="Resultado">{resultado}</section>}
      {!tudo && (
        <div className="passar">
          <button type="button" className="claro" disabled={atual === 0} onClick={() => irPara(atual - 1)}>Anterior</button>
          <span className="apoio">{atual < fim ? `Etapa ${atual + 1} de ${fim}` : 'Fim do contrato'}</span>
          <button type="button" disabled={atual === fim} onClick={() => irPara(atual + 1)}>{atual === fim - 1 ? 'Ver o resultado' : 'Próxima'}</button>
        </div>
      )}
    </div>
  );
}
