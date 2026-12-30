import type { Pergunta } from '../comum/colaborador';
import type { Abrir } from '../comum/rotas';
import { Dobra } from './pagina';
import { Apoio } from './Tarefas';

/** Pergunta e resposta curta, com a base legal. */
export const Duvidas = ({ perguntas, abrir }: { perguntas: readonly Pergunta[]; abrir: Abrir }) => (
  <>
    {perguntas.map((p) => (
      <Dobra key={p.pergunta} titulo={p.pergunta}>
        <Apoio texto={p.resposta} tela={p.tela} regras={p.regras} abrir={abrir} />
      </Dobra>
    ))}
  </>
);
