import { fundamento, GRAUS } from '../comum/catalogos';
import { explicar } from './Balao';

/** De onde vem uma afirmação. Contorno é norma, dourado é leitura nossa. O toque abre o texto e o link da fonte. */
export function Regras({ regras, rotulo = 'Base' }: { regras: readonly string[]; rotulo?: string }) {
  if (!regras.length) return null;
  return (
    <span className="regras">
      <span className="so-leitor">{rotulo}: </span>
      {regras.map((id) => {
        const f = fundamento(id);
        const nosso = GRAUS[f.grau].selo === 'dourado';
        return (
          <button key={id} type="button" className={nosso ? 'selo nosso' : 'selo dado'} onClick={(e) => explicar(e, { titulo: f.titulo, paragrafos: [f.explicacao, `${GRAUS[f.grau].rotulo}. ${GRAUS[f.grau].significado}`], normas: f.normas, fontes: f.fontes })}>
            {f.titulo}
          </button>
        );
      })}
    </span>
  );
}
