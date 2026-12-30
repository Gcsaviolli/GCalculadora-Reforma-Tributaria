import type { CSSProperties, ReactNode } from 'react';
import type { Grau } from '../comum/catalogos';
import { comSinal, num, pct, reais } from '../comum/formato';
import { Selo } from './Selos';

const estilo = (v: Record<string, string | number>) => v as CSSProperties;
const parte = (v: number, teto: number) => `${Math.max(0, Math.min(1, teto ? v / teto : 0)) * 100}%`;

/** Bom e ruim são do ponto de vista de quem lê a tela. A seta diz a direção, a cor diz se ajuda. */
export type Tom = 'bom' | 'ruim' | 'igual';
export const tomDe = (diferenca: number, menorEMelhor = true): Tom => (Math.abs(diferenca) < 0.005 ? 'igual' : diferenca < 0 === menorEMelhor ? 'bom' : 'ruim');

/** Diferença entre hoje e a regra nova. */
export function Dif({ valor, tom, children }: { valor: number; tom: Tom; children?: ReactNode }) {
  const igual = Math.abs(valor) < 0.005;
  return <span className={`dif ${igual ? 'igual' : valor > 0 ? 'sobe' : 'desce'} ${igual ? 'igual' : tom}`}>{children ?? (igual ? 'Não muda' : comSinal(valor))}</span>;
}

/** As duas linhas da marca: hoje em cinza, regra nova em roxo, na mesma escala. */
export function Par({ antes, depois, teto, tom = 'bom' }: { antes: number; depois: number; teto?: number; tom?: Tom }) {
  if (antes <= 0 && depois <= 0) return null;
  const t = teto ?? Math.max(antes, depois);
  const barra = (v: number) => <i className={v > 0 ? undefined : 'zero'} style={{ width: parte(v, t) }} />;
  return <span className={`par ${tom}`} aria-hidden="true">{barra(antes)}{barra(depois)}</span>;
}

export interface Medida {
  rotulo: string;
  antes: number;
  depois: number;
  formato: (x: number) => string;
  tom: Tom;
  /** Texto da diferença. Sem ele, a conta mostra a variação em porcentagem. */
  diferenca?: string;
  nota?: ReactNode;
  grau?: Grau;
}
const variacao = (a: number, d: number) => (a > 0 ? `${d < a ? '−' : '+'}\u00a0${pct(Math.abs(d / a - 1), Math.abs(d / a - 1) < 0.1 ? 1 : 0)}` : comSinal(d - a));

/** Número principal da tela, com o de hoje ao lado e a variação. */
export function Numeros({ itens }: { itens: Medida[] }) {
  return (
    <dl className="numeros" aria-live="polite">
      {itens.map((m) => {
        const d = m.depois - m.antes;
        return (
          <div key={m.rotulo}>
            <dt>{m.rotulo}</dt>
            <dd>
              <b className="numero">{m.formato(m.depois)}</b>
              <Par antes={m.antes} depois={m.depois} tom={m.tom} />
              <span className="de-hoje">Hoje {m.formato(m.antes)}</span>
              <Dif valor={d} tom={m.tom}>{Math.abs(d) < 0.005 ? 'Não muda' : (m.diferenca ?? variacao(m.antes, m.depois))}</Dif>
              {(m.nota || m.grau) && <small>{m.grau && <Selo grau={m.grau} />}{m.nota}</small>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export interface Degrau {
  nome: string;
  nota?: ReactNode;
  valor: number;
  /** "total" desenha a barra desde o zero. */
  tipo?: 'total';
  tom?: Tom;
}
/** Caminho de um valor a outro, degrau por degrau. Cada linha tem o valor escrito, então a barra é só apoio. */
export function Cascata({ degraus, formato, titulo }: { degraus: Degrau[]; formato: (x: number) => string; titulo: string }) {
  let corrente = 0;
  const linhas = degraus.map((d) => {
    const inicio = d.tipo === 'total' ? 0 : corrente;
    const fim = d.tipo === 'total' ? d.valor : corrente + d.valor;
    corrente = fim;
    return { ...d, inicio: Math.min(inicio, fim), fim: Math.max(inicio, fim) };
  });
  const [piso, teto] = [Math.min(0, ...linhas.map((l) => l.inicio)), Math.max(...linhas.map((l) => l.fim), 1)];
  const onde = (v: number) => ((v - piso) / (teto - piso)) * 100;
  return (
    <ol className="degraus" aria-label={titulo}>
      {linhas.map((l) => (
        <li key={l.nome} className={l.tipo === 'total' ? 'total' : (l.tom ?? (l.valor < 0 ? 'ruim' : 'bom'))}>
          <span className="nome">{l.nome}{l.nota && <small>{l.nota}</small>}</span>
          <span className="pista" aria-hidden="true"><i style={estilo({ left: `${Math.min(99.6, onde(l.inicio))}%`, width: `${Math.max(0.4, onde(l.fim) - onde(l.inicio))}%` })} /></span>
          <b>{l.tipo === 'total' ? formato(l.valor) : comSinal(l.valor, formato)}</b>
        </li>
      ))}
    </ol>
  );
}

export interface Fatia {
  nome: string;
  valor: number;
  nota?: string;
  /** Nome da cor em base.css, sem os dois traços. */
  cor: string;
}
/** Uma barra só, dividida. A legenda traz o valor de cada parte. */
export function Divisao({ fatias, formato, titulo }: { fatias: Fatia[]; formato: (x: number) => string; titulo: string }) {
  const visiveis = fatias.filter((f) => f.valor > 0);
  const total = visiveis.reduce((s, f) => s + f.valor, 0) || 1;
  return (
    <figure className="divisao">
      <figcaption>{titulo}</figcaption>
      <div className="faixa-unica" aria-hidden="true">{visiveis.map((f) => <i key={f.nome} style={estilo({ width: `${(f.valor / total) * 100}%`, background: `var(--${f.cor})` })} />)}</div>
      <ul>
        {fatias.map((f) => (
          <li key={f.nome}>
            <i aria-hidden="true" style={estilo({ background: `var(--${f.cor})` })} />
            <span>{f.nome}{f.nota && <small>{f.nota}</small>}</span>
            <b>{formato(f.valor)}</b>
            <span className="porcento">{f.valor > 0 ? pct(f.valor / total, 0) : '0%'}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export interface Lado {
  id: string;
  nome: ReactNode;
  valor: number;
  texto: string;
  nota?: string;
}
/** Quem desce para a esquerda, quem sobe para a direita, na mesma régua. Em preço e tributo, subir é ruim. Em ganho, é bom. */
export function Divergente({ itens, titulo, desce, sobe, subirEBom = false }: { itens: Lado[]; titulo: string; desce: string; sobe: string; subirEBom?: boolean }) {
  const teto = Math.max(...itens.map((x) => Math.abs(x.valor)), 1e-9);
  return (
    <div className="divergente" role="group" aria-label={titulo}>
      <p className="eixo" aria-hidden="true"><span>{desce}</span><span>{sobe}</span></p>
      <ul>
        {itens.map((x) => (
          <li key={x.id} className={x.valor > 0 === subirEBom ? 'bom' : 'ruim'}>
            <span className="nome">{x.nome}{x.nota && <small>{x.nota}</small>}</span>
            <span className="pista" aria-hidden="true"><i style={estilo(x.valor > 0 ? { left: '50%', width: `${(x.valor / teto) * 50}%` } : { right: '50%', width: `${(-x.valor / teto) * 50}%` })} /></span>
            <b>{x.texto}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Coluna<T> {
  nome: string;
  valor: (x: T) => ReactNode;
  numero?: boolean;
}
/** Tabela de trabalho. No celular cada linha vira um bloco com o nome da coluna ao lado do valor, ou em cima quando a célula é texto. */
export function Tabela<T>({ titulo, colunas, linhas, chave, total, empilha = true }: { titulo?: string; colunas: Coluna<T>[]; linhas: T[]; chave: (x: T) => string; total?: (x: T) => boolean; empilha?: boolean | 'texto' }) {
  const [primeira, ...resto] = colunas;
  return (
    <table className={['tabela', empilha && 'empilhada', empilha === 'texto' && 'de-texto'].filter(Boolean).join(' ')}>
      {titulo && <caption>{titulo}</caption>}
      <thead><tr>{colunas.map((c) => <th key={c.nome} scope="col" className={c.numero ? 'n' : undefined}>{c.nome}</th>)}</tr></thead>
      <tbody>
        {linhas.map((x) => (
          <tr key={chave(x)} className={total?.(x) ? 'total' : undefined}>
            <th scope="row">{primeira.valor(x)}</th>
            {resto.map((c) => <td key={c.nome} data-c={c.nome} className={c.numero ? 'n' : undefined}><div>{c.valor(x)}</div></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface LinhaDaConta {
  nome: ReactNode;
  valor: ReactNode;
  nota?: ReactNode;
  total?: boolean;
}
/** Extrato: nome à esquerda, valor à direita, de onde veio embaixo do nome. */
export function Conta({ linhas, className }: { linhas: (LinhaDaConta | false | null | undefined)[]; className?: string }) {
  return (
    <dl className={className ? `conta ${className}` : 'conta'}>
      {linhas.map((l, i) => l && (
        <div key={i} className={l.total ? 'total' : undefined}>
          <dt>{l.nome}{l.nota && <small>{l.nota}</small>}</dt>
          <dd>{l.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Valores grandes: "R$ 25,1 milhões". */
export const milhoes = (x: number, casas = 1) => `${reais(x / 1e6, casas)}\u00a0${Math.abs(x) < 2e6 && Math.abs(x) >= 1e6 ? 'milhão' : 'milhões'}`;
/** Curto, para barra e tabela: "25,1 mi". */
export const emMi = (x: number) => `${reais(x / 1e6, 1)}\u00a0mi`;
export const mi = (x: number, casas = 1) => `${x < 0 ? '−\u00a0' : ''}${num(Math.abs(x) / 1e6, casas)}\u00a0mi`;
