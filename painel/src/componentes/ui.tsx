import { Fragment, useId, useState, type ReactNode } from 'react';
import { FUNDAMENTOS, GRAUS, GUIAS, ORIGENS, fundamento, type Fonte, type Fundamento, type Grau, type GuiaId, type OrigemId, type Vertical } from '../comum/catalogos';

export function Selo({ grau }: { grau: Grau }) {
  const g = GRAUS[grau];
  return (
    <span className={`selo ${g.selo === 'dourado' ? 'nosso' : 'dado'}`} title={g.significado}>
      {g.rotulo}
    </span>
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

/** Texto de catálogo com link e negrito no formato Markdown. */
export function Rico({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\[[^\]]+\]\([^\s)]+\)|\*\*[^*]+\*\*)/).map((t, i) => {
        const link = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(t);
        if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
        if (t.startsWith('**')) return <b key={i}>{t.slice(2, -2)}</b>;
        return t;
      })}
    </>
  );
}

export function Lista({ itens }: { itens: string[] }) {
  return (
    <ul>
      {itens.map((t) => (
        <li key={t}>
          <Rico texto={t} />
        </li>
      ))}
    </ul>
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

/** Diz o que nesta seção vem de fora e o que é leitura ou conta da página. */
export function Origem({ id }: { id: OrigemId }) {
  return <Colunas itens={ORIGENS[id]} />;
}

/** O que cada selo quer dizer. */
export const LegendaAberta = () => <Colunas itens={(Object.keys(GRAUS) as Grau[]).map((grau) => ({ grau, texto: GRAUS[grau].significado }))} />;

export function Legenda() {
  return (
    <details className="como-ler">
      <summary>Como ler: contorno é lei ou fonte externa, dourado é conta ou leitura nossa</summary>
      <LegendaAberta />
    </details>
  );
}

export function Guia({ id }: { id: GuiaId }) {
  const g = GUIAS[id];
  return (
    <details className="guia">
      <summary>{g.titulo}</summary>
      <div className="guia-grade">
        {g.campos.map((c) => (
          <div className="guia-item" key={c.titulo}>
            <h4>{c.titulo}</h4>
            <p>{c.o_que_e}</p>
            <p>
              <b>Como decidir.</b> {c.como_decidir}
            </p>
            <p>
              <b>Valor inicial.</b> {c.valor_inicial}
            </p>
            <p className="guia-fonte">
              <Selos graus={c.graus} />
              <Fontes fontes={c.fontes} />
            </p>
          </div>
        ))}
      </div>
    </details>
  );
}

function ItensFundamento({ itens }: { itens: Fundamento[] }) {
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

export function TodasAsRegras({ vertical }: { vertical: Vertical }) {
  return (
    <>
      {(Object.keys(GRAUS) as Grau[]).map((grau) => {
        const itens = FUNDAMENTOS.filter((f) => f.grau === grau && f.verticais.includes(vertical));
        if (!itens.length) return null;
        return (
          <details className="de-onde-vem" key={grau} open>
            <summary>
              {GRAUS[grau].rotulo}, {itens.length}
            </summary>
            <ItensFundamento itens={itens} />
          </details>
        );
      })}
    </>
  );
}

// ---------- Campos

export function Campo({ rotulo, dica, largo, children }: { rotulo: string; dica?: string; largo?: boolean; children: (ids: { id: string; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className={largo ? 'campo largo' : 'campo'}>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
      </label>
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

export function CampoNumero({ rotulo, dica, campo, min = 0, max, passo = '0.01' }: { rotulo: string; dica?: string; campo: Numerico; min?: number; max?: number; passo?: string }) {
  return (
    <Campo rotulo={rotulo} dica={dica}>
      {(ids) => <input {...ids} type="number" inputMode="decimal" min={min} max={max} step={passo} value={campo.texto} onChange={(e) => campo.mudar(e.target.value)} />}
    </Campo>
  );
}

export type Opcao<T extends string> = readonly [valor: T, nome: string];

export function CampoLista<T extends string>({ rotulo, dica, valor, opcoes, mudar, largo }: { rotulo: string; dica?: string; valor: T; opcoes: readonly Opcao<T>[]; mudar: (v: T) => void; largo?: boolean }) {
  return (
    <Campo rotulo={rotulo} dica={dica} largo={largo}>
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

export function Segmento<T extends string>({ titulo, dica, valor, opcoes, mudar, quebra }: { titulo: string; dica?: string; valor: T; opcoes: readonly Opcao<T>[]; mudar: (v: T) => void; quebra?: boolean }) {
  const id = useId();
  return (
    <fieldset className={quebra ? 'largura-total' : undefined} aria-describedby={dica ? `${id}-d` : undefined}>
      <legend>{titulo}</legend>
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

export function Marcar({ rotulo, valor, mudar }: { rotulo: string; valor: boolean; mudar: (v: boolean) => void }) {
  return (
    <label className="marcar">
      <input type="checkbox" checked={valor} onChange={(e) => mudar(e.target.checked)} />
      {rotulo}
    </label>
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
