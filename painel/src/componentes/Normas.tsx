import { norma } from '../comum/catalogos';
import type { Abrir } from '../comum/rotas';

/** Nomes das normas. Cada um abre a norma na newsletter. */
export function Normas({ ids, abrir }: { ids: string[]; abrir: Abrir }) {
  return (
    <span className="normas-citadas">
      {ids.map((id) => (
        <button key={id} type="button" className="elo" onClick={() => abrir({ visao: 'newsletter', aba: 'normas', item: id })}>{norma(id).nome}</button>
      ))}
    </span>
  );
}
