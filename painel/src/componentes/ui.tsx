import { Fragment, useId, useState, type ReactNode } from 'react';
import { explicar } from './Balao';
import { GRAUS, GUIAS, fundamento, type Fonte, type Fundamento, type Grau, type GuiaId } from '../comum/catalogos';

export function Selo({ grau }: { grau: Grau }) {
  const g = GRAUS[grau];
  return (
    <button type="button" className={`selo ${g.selo === 'dourado' ? 'nosso' : 'dado'}`} onClick={(e) => explicar(e, { titulo: g.rotulo, paragrafos: [g.significado, g.selo === 'dourado' ? 'Selo dourado: é conta ou leitura desta plataforma.' : 'Selo de contorno: vem de fora, com a fonte ao lado.'] })}>
      {g.rotulo}
    </button>
  );
}

export function Selos({ graus }: { graus: Grau[] }) {
  return (
    <>
      {graus.map((g) => (
        <Selo key={g} grau={g} />
      ))}
    </>
  );
}

export function Fontes({ fontes }: { fontes: Fonte[] }) {
  return (
    <span className="fontes">
      {fontes.map((f, i) => (
        <Fragment key={f.nome + f.url}>
          {i > 0 && ', '}
          <a href={f.url} target="_blank" rel="noreferrer">
            {f.nome}
          </a>
        </Fragment>
      ))}
    </span>
  );
}

function Colunas({ itens }: { itens: { grau: Grau; texto: string }[] }) {
  const lado = (selo: string, titulo: string) => {
    const lista = itens.filter((x) => GRAUS[x.grau].selo === selo);
    if (!lista.length) return null;
    return (
      <div className={selo === 'dourado' ? 'nosso' : 'dado'}>
        <b>{titulo}</b>
        <ul>
          {lista.map((x) => (
            <li key={x.texto}>
              <Selo grau={x.grau} />
              <span>{x.texto}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };
  return (
    <div className="origem">
      {lado('contorno', 'Vem de fora')}
      {lado('dourado', 'É nosso')}
    </div>
  );
}

/** O que cada selo quer dizer. */
export function Legenda() {
  return (
    <details className="como-ler">
      <summary>Como ler: toque em um selo ou em uma palavra pontilhada para ver o que quer dizer</summary>
      <Colunas itens={(Object.keys(GRAUS) as Grau[]).map((grau) => ({ grau, texto: GRAUS[grau].significado }))} />
    </details>
  );
}

export function ItensFundamento({ itens }: { itens: Fundamento[] }) {
  return (
    <ul>
      {itens.map((f) => (
        <li key={f.id}>
          <Selo grau={f.grau} />
          <b>{f.titulo}</b>
          <p>{f.explicacao}</p>
          {f.codigo_oficial && <p className="apoio">No código oficial: {f.codigo_oficial}</p>}
          <p className="apoio">
            <Fontes fontes={f.fontes} />
          </p>
        </li>
      ))}
    </ul>
  );
}

export function DeOndeVem({ ids }: { ids: string[] }) {
  return (
    <details className="de-onde-vem">
      <summary>De onde vem esta conta</summary>
      <ItensFundamento itens={[...new Set(ids)].map(fundamento)} />
    </details>
  );
}

// ---------- Campos

/** Ajuda de um campo: o guia e o título do item em regras/guias.json. */
export type Ajuda = readonly [guia: GuiaId, titulo: string];

export function BotaoAjuda({ de: [guia, titulo] }: { de: Ajuda }) {
  const c = GUIAS[guia].campos.find((x) => x.titulo === titulo);
  if (!c) throw new Error(`Falta "${titulo}" em regras/guias.json, ${guia}`);
  return <button type="button" className="ajuda" aria-label={`Ajuda: ${titulo}`} onClick={(e) => explicar(e, { titulo, paragrafos: [c.o_que_e, `Onde achar: ${c.como_decidir}`, `Valor inicial: ${c.valor_inicial}`], fontes: c.fontes })}>?</button>;
}

export function Campo({ rotulo, dica, ajuda, largo, children }: { rotulo: string; dica?: string; ajuda?: Ajuda; largo?: boolean; children: (ids: { id: string; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className={largo ? 'campo largo' : 'campo'}>
      <span className="rotulo-linha">
        <label className="rotulo" htmlFor={id}>{rotulo}</label>
        {ajuda && <BotaoAjuda de={ajuda} />}
      </span>
      {children({ id, 'aria-describedby': dica ? `${id}-d` : undefined })}
      {dica && (
        <small className="dica" id={`${id}-d`}>
          {dica}
        </small>
      )}
    </div>
  );
}

export interface Numerico {
  texto: string;
  valor: number;
  mudar: (texto: string) => void;
}

/** Campo numérico que aceita ficar vazio enquanto a pessoa digita. Vazio vale zero. */
export function useNumero(inicial: number, { min = 0, max = 1e12 }: { min?: number; max?: number } = {}): Numerico {
  const [texto, mudar] = useState(String(inicial));
  const lido = Number(texto);
  return { texto, mudar, valor: Number.isFinite(lido) ? Math.min(max, Math.max(min, lido)) : 0 };
}

export function CampoNumero({ rotulo, dica, ajuda, campo, min = 0, max, passo = '0.01' }: { rotulo: string; dica?: string; ajuda?: Ajuda; campo: Numerico; min?: number; max?: number; passo?: string }) {
  return (
    <Campo rotulo={rotulo} dica={dica} ajuda={ajuda}>
      {(ids) => <input {...ids} type="number" inputMode="decimal" min={min} max={max} step={passo} value={campo.texto} onChange={(e) => campo.mudar(e.target.value)} />}
    </Campo>
  );
}

/** Campo numérico com controle deslizante, para ver o resultado mudar enquanto se arrasta. */
export function CampoDeslizante({ rotulo, dica, campo, max, passo }: { rotulo: string; dica?: string; campo: Numerico; max: number; passo: number }) {
  return (
    <Campo rotulo={rotulo} dica={dica} largo>
      {(ids) => (
        <>
          <input {...ids} type="number" inputMode="decimal" min={0} step="0.01" value={campo.texto} onChange={(e) => campo.mudar(e.target.value)} />
          <input type="range" aria-label={`${rotulo}, deslizar`} min={0} max={max} step={passo} value={Math.min(max, campo.valor)} onChange={(e) => campo.mudar(e.target.value)} />
        </>
      )}
    </Campo>
  );
}

export type Opcao<T extends string> = readonly [valor: T, nome: string];

export function CampoLista<T extends string>({ rotulo, dica, ajuda, valor, opcoes, mudar, largo }: { rotulo: string; dica?: string; ajuda?: Ajuda; valor: T; opcoes: readonly Opcao<T>[]; mudar: (v: T) => void; largo?: boolean }) {
  return (
    <Campo rotulo={rotulo} dica={dica} ajuda={ajuda} largo={largo}>
      {(ids) => (
        <select {...ids} value={valor} onChange={(e) => mudar(e.target.value as T)}>
          {opcoes.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

export function Segmento<T extends string>({ titulo, dica, ajuda, valor, opcoes, mudar, quebra }: { titulo: string; dica?: string; ajuda?: Ajuda; valor: T; opcoes: readonly Opcao<T>[]; mudar: (v: T) => void; quebra?: boolean }) {
  const id = useId();
  return (
    <fieldset className={quebra ? 'largura-total' : undefined} aria-describedby={dica ? `${id}-d` : undefined}>
      <legend>{titulo}{ajuda && <> <BotaoAjuda de={ajuda} /></>}</legend>
      <div className={quebra ? 'segmento segmento-quebra' : 'segmento'}>
        {opcoes.map(([v, n]) => (
          <label key={v}>
            <input type="radio" name={id} value={v} checked={v === valor} onChange={() => mudar(v)} />
            <span>{n}</span>
          </label>
        ))}
      </div>
      {dica && (
        <small className="dica" id={`${id}-d`}>
          {dica}
        </small>
      )}
    </fieldset>
  );
}

// ---------- Resultados

export function Linha({ nome, valor, nota, graus = [], total }: { nome: string; valor: ReactNode; nota?: ReactNode; graus?: Grau[]; total?: boolean }) {
  return (
    <div className={total ? 'total' : undefined}>
      <dt>
        {nome}
        {(nota || graus.length > 0) && (
          <small>
            <Selos graus={graus} />
            {nota}
          </small>
        )}
      </dt>
      <dd>{valor}</dd>
    </div>
  );
}

export function Destaques({ itens }: { itens: (false | null | undefined | { valor: ReactNode; texto: ReactNode; grau?: Grau })[] }) {
  return (
    <div className="destaques" aria-live="polite">
      {itens.map(
        (x, i) =>
          x && (
            <span key={i}>
              <b>{x.valor}</b>
              {x.texto} {x.grau && <Selo grau={x.grau} />}
            </span>
          ),
      )}
    </div>
  );
}

export function Secao({ titulo, intro, id, children }: { titulo: string; intro?: ReactNode; id?: string; children?: ReactNode }) {
  return (
    <div className="secao" id={id}>
      <h3>{titulo}</h3>
      {intro && <p>{intro}</p>}
      {children}
    </div>
  );
}
