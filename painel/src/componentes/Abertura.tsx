import type { Abrir } from '../comum/rotas';
import { Texto } from './Balao';
import { Normas } from './Normas';
import { Legenda } from './ui';

/** Topo de cada frente: a ideia central e as normas que a sustentam. */
export function Abertura({ titulo, normas, abrir, children }: { titulo: string; normas: string[]; abrir: Abrir; children: string }) {
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div><h1>{titulo}</h1><p><Texto>{children}</Texto></p></div>
          <div className="sustenta">
            <h2>O que sustenta esta visão</h2>
            <p>Toda conta daqui sai destas normas. Toque para ver o que cada uma define.</p>
            <Normas ids={normas} abrir={abrir} />
          </div>
        </div>
      </header>
      <div className="ajustes"><div className="miolo"><Legenda /></div></div>
    </>
  );
}
