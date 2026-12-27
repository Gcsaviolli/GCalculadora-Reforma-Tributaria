import { COLABORADOR } from '../../comum/colaborador';
import { frenteDe, type PropsVisao } from '../../comum/rotas';
import { Area } from './Area';
import { Areas } from './Areas';

export function Colaborador({ aba, item, escolher, abrir }: PropsVisao) {
  const frente = frenteDe(aba);
  const area = COLABORADOR[frente].find((a) => a.id === item(aba));
  const todas = () => {
    escolher(aba);
    scrollTo(0, 0);
  };
  return area ? <Area key={area.id} frente={frente} area={area} todas={todas} abrir={abrir} /> : <Areas frente={frente} abrir={abrir} />;
}
