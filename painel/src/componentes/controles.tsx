import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { guardado, guardar } from '../comum/guardar';
import { useMemoria } from '../comum/memoria';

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

/** Valor digitado, para quem tem o número certo na mão. Aceita ficar vazio enquanto a pessoa escreve, e vazio vale zero. */
export function Digitar({ rotulo, dica, valor, mudar, max = 1e12, unidade = 'R$' }: { rotulo: string; dica?: ReactNode; valor: number; mudar: (v: number) => void; max?: number; unidade?: 'R$' | '%' }) {
  const id = useId();
  const [texto, setTexto] = useState(String(valor));
  const lido = (t: string) => Math.min(max, Math.max(0, Number(t) || 0));
  // O valor mudou por fora: outro exemplo, voltar ao começo ou o link de alguém.
  if (lido(texto) !== valor) setTexto(String(valor));
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <span className={unidade === '%' ? 'com-unidade no-fim' : 'com-unidade'}>
        <span aria-hidden="true">{unidade}</span>
        <input id={id} type="number" inputMode="decimal" min={0} max={max} step="0.01" value={texto} aria-describedby={dica ? `${id}-d` : undefined} onFocus={(e) => e.target.select()} onBlur={() => setTexto(String(valor))} onChange={(e) => { setTexto(e.target.value); mudar(lido(e.target.value)); }} />
      </span>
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

/** Lista de itens marcados, guardada só neste aparelho e igual em todas as telas. */
export function useMarcados(chave: string) {
  const [marcados, setMarcados] = useMemoria<string[]>(`marcados:${chave}`, (guardado(chave) ?? '').split('|').filter(Boolean));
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

/** Uma resposta por pergunta, guardada só neste aparelho. Tocar de novo na mesma resposta desfaz. */
export function useEscolhas(chave: string) {
  const { marcados, limpar } = useMarcados(chave);
  const [, setMarcados] = useMemoria<string[]>(`marcados:${chave}`, []);
  const escolhas = Object.fromEntries(marcados.map((x) => x.split('='))) as Record<string, string>;
  return {
    escolhas,
    escolher: (pergunta: string, resposta: string) => {
      const { [pergunta]: antes, ...resto } = escolhas;
      const novo = Object.entries(antes === resposta ? resto : { ...resto, [pergunta]: resposta }).map((x) => x.join('='));
      setMarcados(novo);
      guardar(chave, novo.join('|'));
    },
    limpar,
  };
}
