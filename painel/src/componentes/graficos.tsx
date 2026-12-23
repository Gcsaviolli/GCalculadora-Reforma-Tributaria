import type { ReactNode } from 'react';
import type { Lancamento } from '../motor/base';
import { totais } from '../motor/base';
import { milhares, milhoes, num } from '../comum/formato';

export type Passo = [nome: string, valor: number, total?: boolean];

/** Do total de partida ao total de chegada, com o que soma e o que reduz no caminho. */
export function Cascata({ passos, formato = milhares }: { passos: Passo[]; formato?: (x: number) => string }) {
  let acumulado = 0;
  const barras = passos.map(([nome, valor, total]) => {
    const inicio = total ? 0 : acumulado;
    const fim = total ? valor : acumulado + valor;
    acumulado = fim;
    return { nome, valor, total, de: Math.min(inicio, fim), ate: Math.max(inicio, fim) };
  });
  const piso = Math.min(0, ...barras.map((b) => b.de));
  const largura = Math.max(...barras.map((b) => b.ate)) - piso || 1;
  const cor = (b: (typeof barras)[number]) => `var(--${b.total ? 'apoio' : b.valor < 0 ? 'piora' : 'melhora'})`;
  return (
    <>
      <div className="legenda" style={{ marginTop: 14 }}>
        <span><i style={{ background: 'var(--apoio)' }} />Total</span>
        <span><i style={{ background: 'var(--melhora)' }} />Soma</span>
        <span><i style={{ background: 'var(--piora)' }} />Reduz</span>
      </div>
      <div className="cascata">
        {barras.map((b) => (
          <div key={b.nome}>
            <span>{b.total ? <strong>{b.nome}</strong> : b.nome}</span>
            <span aria-hidden="true">
              <i style={{ left: `${((b.de - piso) / largura) * 100}%`, width: `${((b.ate - b.de) / largura) * 100}%`, background: cor(b) }} />
            </span>
            <b>{formato(b.valor)}</b>
          </div>
        ))}
      </div>
    </>
  );
}

export function Barras({ itens, maximo, formato }: { itens: { nome: string; valor: number; destaque?: boolean }[]; maximo?: number; formato: (x: number) => string }) {
  const teto = maximo ?? (Math.max(...itens.map((x) => x.valor)) || 1);
  return (
    <div className="cascata">
      {itens.map((x) => (
        <div key={x.nome}>
          <span>{x.destaque ? <strong>{x.nome}</strong> : x.nome}</span>
          <span aria-hidden="true">
            <i style={{ left: 0, width: `${(Math.max(0, x.valor) / teto) * 100}%`, background: `var(--${x.destaque ? 'melhora' : 'apoio'})` }} />
          </span>
          <b>{formato(x.valor)}</b>
        </div>
      ))}
    </div>
  );
}

const TONS = [100, 72, 48, 26, 14];
export function Pilha({ titulo, itens }: { titulo: string; itens: [string, number][] }) {
  const soma = itens.reduce((s, x) => s + x[1], 0);
  const parte = (v: number) => `${num((v / soma) * 100)}%`;
  const fundo = (i: number) => `color-mix(in srgb, var(--melhora) ${TONS[i]}%, var(--fundo))`;
  return (
    <>
      <h4>{titulo}: {milhoes(soma)}</h4>
      <div className="pilha" role="img" aria-label={itens.map(([n, v]) => `${n} ${parte(v)}`).join(', ')}>
        {itens.map(([n, v], i) => <i key={n} style={{ flex: Math.max(0, v), background: fundo(i) }} />)}
      </div>
      <div className="pilha-legenda">
        {itens.map(([n, v], i) => (
          <span key={n}><i style={{ background: fundo(i), outline: '1px solid var(--apoio)' }} />{n}, {parte(v)}</span>
        ))}
      </div>
    </>
  );
}

/** Dois pontos na mesma régua, hoje e regra nova. Vira botão quando recebe aoEscolher. */
export function LinhaPontos({ nome, nota, antes, depois, valor, melhora, ativo, aoEscolher, titulo }: { nome: string; nota?: string; antes: number; depois: number; valor: string; melhora: boolean; ativo?: boolean; aoEscolher?: () => void; titulo?: string }) {
  const miolo = (
    <>
      <span>{nome}{nota && <small>{nota}</small>}</span>
      <span className="trilho" aria-hidden="true">
        <u style={{ left: `${Math.min(antes, depois)}%`, width: `${Math.abs(antes - depois)}%` }} />
        <i className="antes" style={{ left: `${antes}%` }} />
        <i style={{ left: `${depois}%` }} />
      </span>
      <b>{valor}</b>
    </>
  );
  const estilo = { '--c': melhora ? 'var(--melhora)' : 'var(--piora)' } as React.CSSProperties;
  if (!aoEscolher) return <div className="linha-pontos" style={{ ...estilo, cursor: 'default' }}>{miolo}</div>;
  return <button type="button" className="linha-pontos" style={estilo} aria-pressed={ativo} title={titulo} onClick={aoEscolher}>{miolo}</button>;
}

export function LegendaPontos({ antes, melhor, pior, extra }: { antes: string; melhor: string; pior: string; extra?: string }) {
  return (
    <div className="legenda" style={{ marginTop: 14 }}>
      <span><i style={{ border: '2.5px solid var(--apoio)' }} />{antes}</span>
      <span><i style={{ background: 'var(--melhora)' }} />{melhor}</span>
      <span><i style={{ background: 'var(--piora)' }} />{pior}</span>
      {extra && <span>{extra}</span>}
    </div>
  );
}

export interface LinhaDemonstracao {
  n: string;
  l: number;
  v: number[];
  novo?: unknown;
}

/** Tabela larga: rola de lado no celular, e por isso precisa de nome e de foco pelo teclado. */
export function Demonstracao({ nome, linhas, colunas, unidade = 'R$ mil', formato = milhares, sub = true, sombreadas = [] }: { nome: string; linhas: LinhaDemonstracao[]; colunas: ReactNode[]; unidade?: string; formato?: (x: number) => string; sub?: boolean; sombreadas?: number[] }) {
  const classe = (i: number) => (sombreadas.includes(i) ? 'projetada' : undefined);
  return (
    <div className="rolavel" tabIndex={0} role="region" aria-label={nome}>
      <table className="demonstracao">
        <thead>
          <tr>
            <th scope="col">{unidade}</th>
            {colunas.map((c, i) => <th scope="col" key={i} className={classe(i)}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.filter((r) => sub || r.l < 2 || r.novo).map((r, k) => (
            <tr key={k} className={`nivel${r.l}`}>
              <th scope="row" style={{ '--l': r.l } as React.CSSProperties}>{r.n}</th>
              {r.v.map((v, i) => <td key={i} className={classe(i)}>{formato(v)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface Conta {
  codigo: string;
  nome: string;
}

export function Diario({ itens, conta, formato = (x) => num(x, 2), detalhe, legendaTotal = 'Total', inicio = 1 }: { itens: Lancamento[]; conta: (chave: string) => Conta; formato?: (x: number) => string; detalhe?: (i: number) => ReactNode; legendaTotal?: string; inicio?: number }) {
  const [debito, credito] = totais(itens);
  return (
    <table className="lancamentos empilha">
      <thead>
        <tr><th scope="col">Evento</th><th scope="col">Conta</th><th scope="col" className="valor">Débito</th><th scope="col" className="valor">Crédito</th></tr>
      </thead>
      {itens.map((x, n) => {
        const partidas = [...x.debitos.map((p) => [...p, 'D'] as const), ...x.creditos.map((p) => [...p, 'C'] as const)];
        return (
          <tbody key={n}>
            {partidas.map(([chave, valor, lado], i) => {
              const c = conta(chave);
              return (
                <tr key={i}>
                  {i === 0 && (
                    <td className="evento" rowSpan={partidas.length}>
                      <b>{n + inicio}. {x.evento}</b>
                      <small>{x.base}</small>
                      {detalhe?.(n)}
                    </td>
                  )}
                  <td className={lado === 'C' ? 'credito' : undefined}>{c.codigo && <code>{c.codigo}</code>}{c.nome}</td>
                  <td className="valor" data-s="D">{lado === 'D' ? formato(valor) : null}</td>
                  <td className="valor" data-s="C">{lado === 'C' ? formato(valor) : null}</td>
                </tr>
              );
            })}
          </tbody>
        );
      })}
      <tfoot>
        <tr><td className="evento">{legendaTotal}</td><td /><td className="valor" data-s="D">{formato(debito)}</td><td className="valor" data-s="C">{formato(credito)}</td></tr>
      </tfoot>
    </table>
  );
}

/** Duas barras de antes e depois, usadas no cabeçalho. */
export function AntesDepois({ itens, nota }: { itens: { nome: string; antes: number; depois: number; piora: boolean }[]; nota: string }) {
  const teto = Math.max(...itens.flatMap((x) => [x.antes, x.depois])) || 1;
  const casas = itens.some((x) => x.antes % 1 || x.depois % 1) ? 2 : 0;
  const largura = (v: number) => ({ '--w': `${(v / teto) * 100}%` }) as React.CSSProperties;
  return (
    <div className="antes-depois">
      {itens.map((x) => (
        <div key={x.nome}>
          <b>{x.nome}</b>
          <div className="barra-dupla">
            <span>Hoje</span><i style={largura(x.antes)}>R$&nbsp;{num(x.antes, casas)}</i>
            <span>2027</span><i className={x.piora ? 'piora' : 'novo'} style={largura(x.depois)}>R$&nbsp;{num(x.depois, casas)}</i>
          </div>
        </div>
      ))}
      <span className="apoio">{nota}</span>
    </div>
  );
}
