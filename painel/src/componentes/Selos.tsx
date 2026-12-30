import { Fragment } from 'react';
import { GRAUS, type Fonte, type Grau } from '../comum/catalogos';
import { explicar } from './Balao';

/** Diz se a informação vem de fora ou é nossa. Um toque explica o que o selo quer dizer. */
export function Selo({ grau }: { grau: Grau }) {
  const g = GRAUS[grau];
  const nosso = g.selo === 'dourado';
  const oQueE = nosso ? 'Selo dourado: é conta ou leitura desta plataforma.' : 'Selo de contorno: vem de fora, com a fonte ao lado.';
  return (
    <button type="button" className={`selo ${nosso ? 'nosso' : 'dado'}`} onClick={(e) => explicar(e, { titulo: g.rotulo, paragrafos: [g.significado, oQueE] })}>
      {g.rotulo}
    </button>
  );
}

export const Selos = ({ graus }: { graus: Grau[] }) => <>{graus.map((g) => <Selo key={g} grau={g} />)}</>;

export function Fontes({ fontes }: { fontes: Fonte[] }) {
  return (
    <span className="fontes">
      {fontes.map((f, i) => (
        <Fragment key={f.nome + f.url}>
          {i > 0 && ', '}
          <a href={f.url} target="_blank" rel="noreferrer">{f.nome}</a>
        </Fragment>
      ))}
    </span>
  );
}
