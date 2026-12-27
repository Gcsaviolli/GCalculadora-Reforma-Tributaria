import type { PropsVisao } from '../../comum/rotas';
import { Companhia } from './Companhia';

export function Executivo({ abrir }: PropsVisao) {
  return <Companhia abrir={abrir} />;
}
