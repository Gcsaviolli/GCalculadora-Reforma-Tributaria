import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { buscar, carregarCidades, type Achado } from '../comum/busca';
import { escreverEndereco, type Abrir } from '../comum/rotas';
import { Icone } from './Icone';

const encurtar = (s: string) => (s.length > 110 ? `${s.slice(0, s.lastIndexOf(' ', 110))}…` : s);

/** Busca em toda a página: telas, áreas, perguntas, contratos, normas e palavras do setor. */
export function Busca({ fechar, abrir }: { fechar: () => void; abrir: Abrir }) {
  const caixa = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState('');
  const [marcado, setMarcado] = useState(0);
  const achados = buscar(texto);
  const [, comCidades] = useState(false);
  useEffect(() => {
    caixa.current?.showModal();
    void carregarCidades().then(() => comCidades(true));
  }, []);
  const ir = (a: Achado) => {
    fechar();
    abrir(a.tela);
  };
  const teclar = (e: KeyboardEvent) => {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (passo && achados.length) {
      e.preventDefault();
      const novo = (marcado + passo + achados.length) % achados.length;
      setMarcado(novo);
      document.getElementById(`achado-${novo}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && achados[marcado]) {
      e.preventDefault();
      ir(achados[marcado]);
    }
  };
  return (
    <dialog className="busca" ref={caixa} aria-label="Buscar na página" onClose={fechar} onClick={(e) => e.target === caixa.current && fechar()}>
      <form method="dialog" role="search" onSubmit={(e) => e.preventDefault()}>
        <Icone nome="busca" />
        <input
          type="search" autoFocus value={texto} placeholder="Contrato, área, cidade, norma ou dúvida" aria-label="O que você procura"
          role="combobox" aria-expanded="true" aria-controls="achados" aria-activedescendant={achados.length ? `achado-${marcado}` : undefined}
          onChange={(e) => { setTexto(e.target.value); setMarcado(0); }} onKeyDown={teclar}
        />
        <button type="button" className="icone" onClick={fechar} aria-label="Fechar a busca"><Icone nome="fechar" /></button>
      </form>
      <ul id="achados" role="listbox" aria-label="Resultados">
        {achados.map((a, i) => (
          <li key={`${a.tipo}-${a.titulo}-${i}`} role="presentation">
            <a id={`achado-${i}`} role="option" aria-selected={i === marcado} href={escreverEndereco(a.tela)} tabIndex={-1} onClick={(e) => { e.preventDefault(); ir(a); }}>
              <span><b>{a.titulo}</b><small>{encurtar(a.texto)}</small></span>
              <small className="tipo">{a.tipo}</small>
            </a>
          </li>
        ))}
      </ul>
      {!achados.length && <p className="vazio">Nada com essas palavras. Procure pelo assunto, como crédito, nota ou automóvel.</p>}
      <p className="so-leitor" role="status">{texto && `${achados.length} resultados`}</p>
    </dialog>
  );
}
