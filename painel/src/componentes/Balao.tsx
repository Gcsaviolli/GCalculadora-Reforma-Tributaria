import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Fonte } from '../comum/catalogos';
import { marcarTermos, type Termo } from '../comum/termos';
import type { Abrir } from '../comum/rotas';
import { semQuebra } from '../comum/tipografia';
import { Normas } from './Normas';

export interface Explicacao {
  titulo: string;
  paragrafos: string[];
  normas?: string[];
  fontes?: Fonte[];
  links?: Fonte[];
  /** Várias explicações no mesmo balão, uma embaixo da outra. */
  partes?: Explicacao[];
}
const EVENTO = 'gcalculadora-explicar';

/** Abre o balão ao lado do botão tocado. */
export const explicar = (e: MouseEvent<HTMLElement>, x: Explicacao) => {
  dispatchEvent(new CustomEvent(EVENTO, { detail: { ...x, onde: e.currentTarget.getBoundingClientRect() } }));
};

function Corpo({ x, abrir }: { x: Explicacao; abrir: Abrir }) {
  return (
    <>
      {x.paragrafos.map((p) => <p key={p}>{p}</p>)}
      {!!x.normas?.length && <p className="apoio">Norma: <Normas ids={x.normas} abrir={abrir} /></p>}
      {!!x.fontes?.length && <p className="apoio">Fonte: {x.fontes.map((f) => <a key={f.url + f.nome} href={f.url} target="_blank" rel="noreferrer">{f.nome}</a>)}</p>}
      {x.links?.map((l) => <p key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.nome}</a></p>)}
    </>
  );
}

/** Um balão só para a página inteira. Esc, um toque fora ou o botão de voltar fecham. */
export function Balao({ abrir }: { abrir: Abrir }) {
  const [x, setX] = useState<Explicacao & { onde: DOMRect }>();
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mostrar = (e: Event) => setX((e as CustomEvent).detail);
    const aoVoltar = () => caixa.current?.matches(':popover-open') && caixa.current.hidePopover();
    addEventListener(EVENTO, mostrar);
    addEventListener('popstate', aoVoltar);
    return () => {
      removeEventListener(EVENTO, mostrar);
      removeEventListener('popstate', aoVoltar);
    };
  }, []);
  useEffect(() => {
    const el = caixa.current;
    if (!x || !el) return;
    el.showPopover();
    const { width, height } = el.getBoundingClientRect();
    el.style.left = `${Math.max(12, Math.min(x.onde.left, document.documentElement.clientWidth - width - 12))}px`;
    const embaixo = x.onde.bottom + 8;
    el.style.top = `${embaixo + height < innerHeight ? embaixo : Math.max(12, x.onde.top - height - 8)}px`;
    el.focus({ preventScroll: true });
  }, [x]);
  const fechar = () => caixa.current?.hidePopover();
  const sair: Abrir = (d) => {
    fechar();
    abrir(d);
  };
  return (
    <div className="balao" popover="auto" ref={caixa} role="dialog" aria-label={x?.titulo ?? 'Explicação'} tabIndex={-1}>
      {x && (
        <>
          <b>{x.titulo}</b>
          <Corpo x={x} abrir={sair} />
          {x.partes?.map((p) => <div key={p.titulo} className="parte"><b>{p.titulo}</b><Corpo x={p} abrir={sair} /></div>)}
          <button type="button" onClick={fechar}>Fechar</button>
        </>
      )}
    </div>
  );
}

const PONTUACAO = /^[,.:?!)]+/;
const explicarTermo = (t: Termo): Explicacao => ({ titulo: t.nome, paragrafos: [t.texto], normas: t.normas });

/** Texto em que as palavras do setor podem ser tocadas para ver o que querem dizer. */
export function Texto({ children }: { children: string }) {
  const partes = marcarTermos(semQuebra(children));
  return (
    <>
      {partes.map((p, i) => {
        // A vírgula depois da palavra fica presa a ela, para não começar a linha seguinte.
        if (typeof p === 'string') return i ? p.replace(PONTUACAO, '') : p;
        const seguinte = partes[i + 1];
        return (
          <span key={i} className="nao-quebra">
            <button type="button" className="palavra" onClick={(e) => explicar(e, explicarTermo(p.termo))}>{p.escrito}</button>
            {typeof seguinte === 'string' && PONTUACAO.exec(seguinte)?.[0]}
          </span>
        );
      })}
    </>
  );
}
