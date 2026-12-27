import { useId, type CSSProperties, type ReactNode } from 'react';
import { guardado, guardar } from '../comum/guardar';
import { useState } from 'react';

/** Controle deslizante com o valor escrito grande ao lado. "marca" aponta um valor que importa, como o ponto de equilíbrio. */
export function Controle({ rotulo, dica, valor, mudar, min = 0, max, passo = 1, formato, marca }: { rotulo: string; dica?: ReactNode; valor: number; mudar: (v: number) => void; min?: number; max: number; passo?: number; formato: (v: number) => string; marca?: { valor: number; nome: string } }) {
  const id = useId();
  const onde = (v: number) => (Math.min(max, Math.max(min, v)) - min) / (max - min);
  return (
    <div className="controle">
      <label htmlFor={id}>{rotulo}</label>
      <output htmlFor={id}>{formato(valor)}</output>
      <div className="trilha-controle" style={{ '--p': `${onde(valor) * 100}%`, ...(marca && { '--em': onde(marca.valor) }) } as CSSProperties}>
        <input id={id} type="range" min={min} max={max} step={passo} value={valor} aria-valuetext={formato(valor)} aria-describedby={dica ? `${id}-d` : undefined} onChange={(e) => mudar(Number(e.target.value))} />
        {marca && <span className="marca-do-controle" aria-hidden="true">{marca.nome}</span>}
      </div>
      {dica && <small id={`${id}-d`}>{dica}</small>}
    </div>
  );
}

/** Uma escolha entre poucas, sempre à vista. */
export function Escolher<T extends string | number>({ titulo, valor, opcoes, mudar, className }: { titulo: string; valor: T; opcoes: readonly (readonly [T, string])[]; mudar: (v: T) => void; className?: string }) {
  const id = useId();
  return (
    <fieldset className={className ? `escolher ${className}` : 'escolher'}>
      <legend>{titulo}</legend>
      <div className="segmento">
        {opcoes.map(([v, nome]) => (
          <label key={v}>
            <input type="radio" name={id} checked={v === valor} onChange={() => mudar(v)} />
            <span>{nome}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Lista de itens marcados, guardada só neste aparelho. */
export function useMarcados(chave: string) {
  const [marcados, setMarcados] = useState<string[]>(() => (guardado(chave) ?? '').split('|').filter(Boolean));
  const gravar = (novo: string[]) => {
    setMarcados(novo);
    guardar(chave, novo.join('|'));
  };
  return {
    marcados,
    marcar: (id: string) => gravar(marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id]),
    limpar: () => gravar([]),
  };
}
