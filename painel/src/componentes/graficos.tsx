import type { ReactNode } from 'react';
import type { Lancamento } from '../motor/base';
import { totais } from '../motor/base';
import { num, reais } from '../comum/formato';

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

/** Dois pontos na mesma régua, hoje e regra nova. */
export function LinhaPontos({ nome, nota, antes, depois, valor, melhora }: { nome: string; nota?: string; antes: number; depois: number; valor: string; melhora: boolean }) {
  return (
    <div className="linha-pontos" style={{ '--c': melhora ? 'var(--melhora)' : 'var(--piora)' } as React.CSSProperties}>
      <span>{nome}{nota && <small>{nota}</small>}</span>
      <span className="trilho" aria-hidden="true">
        <u style={{ left: `${Math.min(antes, depois)}%`, width: `${Math.abs(antes - depois)}%` }} />
        <i className="antes" style={{ left: `${antes}%` }} />
        <i style={{ left: `${depois}%` }} />
      </span>
      <b>{valor}</b>
    </div>
  );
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

/** Duas barras de antes e depois. Valor negativo fica sem barra. */
export function AntesDepois({ itens, nota }: { itens: { nome: string; antes: number; depois: number; piora: boolean }[]; nota?: string }) {
  const teto = Math.max(...itens.flatMap((x) => [x.antes, x.depois])) || 1;
  const casas = itens.some((x) => Math.max(x.antes, x.depois) < 1000) ? 2 : 0;
  const largura = (v: number) => ({ '--w': `${(Math.max(0, v) / teto) * 100}%` }) as React.CSSProperties;
  return (
    <div className="antes-depois">
      {itens.map((x) => (
        <div key={x.nome}>
          <b>{x.nome}</b>
          <div className="barra-dupla">
            <span>Hoje</span><i style={largura(x.antes)}>{reais(x.antes, casas)}</i>
            <span>Nova</span><i className={x.piora ? 'piora' : 'novo'} style={largura(x.depois)}>{reais(x.depois, casas)}</i>
          </div>
        </div>
      ))}
      {nota && <span className="apoio">{nota}</span>}
    </div>
  );
}
