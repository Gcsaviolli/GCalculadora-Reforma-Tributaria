import { useId, type ReactNode } from 'react';
import { diasAte } from '../comum/formato';
import type { Abrir } from '../comum/rotas';
import { Ir } from './pagina';
import { Regras } from './Regras';

export interface ItemDeTarefa {
  id: string;
  fazer: string;
  como: string;
  quando: string | null;
  marco: string;
  regras: string[];
  tela: string | null;
}
const falta = (quando: string | null) => {
  if (!quando) return null;
  const d = diasAte(quando);
  return d > 1 ? `Faltam ${d} dias` : d === 1 ? 'Falta 1 dia' : d === 0 ? 'É hoje' : 'O prazo passou';
};

/** Lista de tarefas com caixa de marcar. A marca fica no aparelho de quem marcou. */
export function Tarefas({ itens, feitas, marcar, abrir, extra }: { itens: readonly ItemDeTarefa[]; feitas: readonly string[]; marcar: (id: string) => void; abrir: Abrir; extra?: (t: ItemDeTarefa) => ReactNode }) {
  const base = useId();
  return (
    <ul className="tarefas">
      {itens.map((t) => {
        const feita = feitas.includes(t.id);
        return (
          <li key={t.id} className={feita ? 'tarefa feita' : 'tarefa'}>
            <span className="marcar"><input type="checkbox" id={`${base}${t.id}`} checked={feita} onChange={() => marcar(t.id)} /></span>
            <div className="corpo">
              <label htmlFor={`${base}${t.id}`}>{t.fazer}</label>
              <p>{t.como}</p>
              {extra?.(t)}
              {t.tela && <p><Ir para={t.tela} abrir={abrir} className="elo">Ver na plataforma</Ir></p>}
              <Regras regras={t.regras} />
            </div>
            <p className="quando"><b>{t.marco}</b>{!feita && falta(t.quando) && <span>{falta(t.quando)}</span>}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** Quantas já foram feitas. */
export const Progresso = ({ feitas, total }: { feitas: number; total: number }) => (
  <div className="progresso">
    <p role="status"><b>{feitas} de {total}</b> {total === 1 ? 'tarefa feita' : 'tarefas feitas'}</p>
    <span className="medidor" aria-hidden="true"><i style={{ width: `${total ? (feitas / total) * 100 : 0}%` }} /></span>
  </div>
);
