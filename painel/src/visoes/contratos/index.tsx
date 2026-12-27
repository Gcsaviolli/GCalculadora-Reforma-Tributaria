import type { PropsVisao } from '../../comum/rotas';
import { CalcularSeguradora } from './CalcularSeguradora';
import { Creditos } from './Creditos';
import { Vida } from './Vida';

export function Contratos({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'creditos') return <Creditos />;
  if (aba === 'calcular') return <CalcularSeguradora mudar={(id) => escolher('calcular', `seguradora.${id}`)} />;
  return <Vida frente={aba === 'resseguro' ? 'resseguradora' : 'seguradora'} item={item(aba)} mudar={(id) => escolher(aba, id)} abrir={abrir} />;
}
