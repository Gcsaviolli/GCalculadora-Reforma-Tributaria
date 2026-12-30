import type { ReactNode } from 'react';
import { Par, tomDe } from '../../componentes/dados';
import { reais } from '../../comum/formato';

export interface Parada {
  quando: string;
  titulo: string;
  /** Acumulado do começo do contrato até esta etapa. */
  hoje: number;
  nova: number;
  children: ReactNode;
}

/** A linha do tempo do contrato. Ao lado de cada etapa, quanto já se acumulou em cada regra, sempre na mesma escala. */
export function Etapas({ paradas, medida, menorEMelhor }: { paradas: Parada[]; medida: string; menorEMelhor: boolean }) {
  const teto = Math.max(...paradas.flatMap((p) => [Math.abs(p.hoje), Math.abs(p.nova)]));
  return (
    <ol className="etapas">
      {paradas.map((p, i) => {
        const antes = paradas[i - 1];
        const parado = i > 0 && p.hoje === antes.hoje && p.nova === antes.nova;
        return (
          <li key={p.quando + p.titulo}>
            <p className="quando">{p.quando}</p>
            <div className="corpo"><h3>{p.titulo}</h3>{p.children}</div>
            {parado ? (
              <p className="ate-aqui parado apoio">{medida} até aqui: não mudou.</p>
            ) : (
              <div className="ate-aqui">
                <small>{medida} até aqui</small>
                <Par antes={Math.abs(p.hoje)} depois={Math.abs(p.nova)} teto={teto} tom={tomDe(p.nova - p.hoje, menorEMelhor)} />
                <p><span>Hoje</span> {reais(p.hoje)}</p>
                <p><span>Nova</span> <b>{reais(p.nova)}</b></p>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Voltar à lista ou trocar de contrato sem sair da tela. */
export function OndeEstou({ todos, voltar, atual, opcoes, mudar }: { todos: string; voltar: () => void; atual: string; opcoes: readonly { id: string; nome: string }[]; mudar: (id: string) => void }) {
  return (
    <div className="onde-estou">
      <button type="button" className="elo" onClick={voltar}>{todos}</button>
      <span className="campo">
        <select aria-label="Trocar de contrato" value={atual} onChange={(e) => mudar(e.target.value)}>
          {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
        </select>
      </span>
    </div>
  );
}
