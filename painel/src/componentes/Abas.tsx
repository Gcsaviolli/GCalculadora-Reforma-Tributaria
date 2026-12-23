import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { abasDe, visaoDe, type VisaoId } from '../comum/rotas';

/** Setas, Home e End trocam de aba, como pede o padrão ARIA. */
export function aoTeclar(e: KeyboardEvent, ids: readonly string[], atual: string, prefixo: string, ir: (id: string) => void) {
  const i = ids.indexOf(atual);
  const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
  if (destino === undefined) return;
  e.preventDefault();
  const id = ids[(destino + ids.length) % ids.length];
  ir(id);
  document.getElementById(`t-${prefixo}${id}`)?.focus();
}

/** Abas de uma visão. Cada uma é montada na primeira visita e continua montada, para não perder o que foi digitado. */
export function Abas({ visao, ativa, ir, conteudo }: { visao: VisaoId; ativa: string; ir: (id: string) => void; conteudo: Record<string, ReactNode> }) {
  const [vistas, setVistas] = useState<string[]>([ativa]);
  const barra = useRef<HTMLElement>(null);
  const abas = abasDe(visao);
  const prefixo = `${visao}-`;
  if (!vistas.includes(ativa)) setVistas([...vistas, ativa]);
  useEffect(() => {
    // Só a barra rola, e só para o lado. scrollIntoView moveria a página inteira.
    const botao = document.getElementById(`t-${prefixo}${ativa}`);
    const trilho = botao?.parentElement;
    if (botao && trilho) trilho.scrollLeft = botao.offsetLeft - trilho.offsetLeft - (trilho.clientWidth - botao.offsetWidth) / 2;
  }, [ativa, prefixo]);
  const abrir = (id: string) => {
    ir(id);
    const topo = (barra.current?.previousElementSibling?.getBoundingClientRect().bottom ?? 0) + scrollY;
    if (scrollY > topo) scrollTo(0, topo);
  };
  return (
    <>
      <nav className="abas" ref={barra}>
        <div className="miolo" role="tablist" aria-label={`Seções: ${visaoDe(visao)!.nome}`} onKeyDown={(e) => aoTeclar(e, abas.map(([id]) => id), ativa, prefixo, abrir)}>
          {abas.map(([id, nome]) => (
            <button key={id} type="button" role="tab" id={`t-${prefixo}${id}`} aria-controls={`p-${prefixo}${id}`} aria-selected={id === ativa} tabIndex={id === ativa ? 0 : -1} onClick={() => abrir(id)}>
              {nome}
            </button>
          ))}
        </div>
      </nav>
      {abas.map(([id]) => (
        <section key={id} className="faixa" id={`p-${prefixo}${id}`} role="tabpanel" aria-labelledby={`t-${prefixo}${id}`} hidden={id !== ativa}>
          <div className="miolo">{vistas.includes(id) && conteudo[id]}</div>
        </section>
      ))}
    </>
  );
}
