import type { ReactNode } from 'react';

/** Instrumento da tela: as hipóteses. No celular, o resultado acompanha o dedo no topo do painel. */
export function Painel({ titulo = 'Mude as hipóteses', mudou, voltar, aoVivo, children }: { titulo?: string; mudou: boolean; voltar: () => void; aoVivo: readonly (readonly [nome: string, valor: string])[]; children: ReactNode }) {
  return (
    <aside className="painel hipoteses" aria-label={titulo}>
      <div className="cabeca-do-painel">
        <h2>{titulo}</h2>
        {mudou && <button type="button" className="elo" onClick={voltar}>Voltar ao começo</button>}
      </div>
      <dl className="ao-vivo" aria-hidden="true">
        {aoVivo.map(([nome, valor]) => <div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>)}
      </dl>
      {children}
    </aside>
  );
}
