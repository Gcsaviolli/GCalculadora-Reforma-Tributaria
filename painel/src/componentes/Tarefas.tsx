import { useId } from 'react';
import { areaDe } from '../comum/colaborador';
import { nomeDoDestino } from '../comum/destino';
import { diasAte } from '../comum/formato';
import type { Abrir } from '../comum/rotas';
import { Ir } from './pagina';
import { BaseLegal } from './Regras';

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
  return d > 1 ? `Faltam ${d} dias` : d === 1 ? 'Falta 1 dia' : d === 0 ? 'É hoje' : 'A data passou';
};
const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Texto de apoio com o link da tela e a base legal embaixo. */
export function Apoio({ texto, tela, regras, abrir }: { texto: string; tela?: string | null; regras: readonly string[]; abrir: Abrir }) {
  return (
    <>
      <p>{texto}</p>
      <div className="leva-a">
        {tela && <Ir para={tela} abrir={abrir} className="elo">{nomeDoDestino(tela, (frente, id) => areaDe(frente, id).nome)}</Ir>}
        <BaseLegal regras={regras} />
      </div>
    </>
  );
}

/** Lista de tarefas com caixa de marcar. A marca fica no aparelho de quem marcou. */
export function Tarefas({ itens, feitas, marcar, abrir }: { itens: readonly ItemDeTarefa[]; feitas: readonly string[]; marcar: (id: string) => void; abrir: Abrir }) {
  const base = useId();
  return (
    <ul className="tarefas">
      {itens.map((t) => {
        const feita = feitas.includes(t.id);
        return (
          <li key={t.id} className={feita ? 'tarefa feita' : 'tarefa'}>
            <span className="marcar"><input type="checkbox" id={`${base}${t.id}`} checked={feita} onChange={() => marcar(t.id)} /></span>
            <label htmlFor={`${base}${t.id}`}>{t.fazer}</label>
            <p className="quando"><b>{maiuscula(t.marco)}</b>{!feita && falta(t.quando) && <span>{falta(t.quando)}</span>}</p>
            <details className="como">
              <summary>Como fazer<span className="so-leitor">: {t.fazer}</span></summary>
              <Apoio texto={t.como} tela={t.tela} regras={t.regras} abrir={abrir} />
            </details>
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
