import type { PropsVisao } from '../../comum/rotas';
import { Caso } from './Caso';
import { Cliente } from './Cliente';
import { Nota } from './Nota';
import { Quanto } from './Quanto';
import { Regime } from './Regime';

export function Autonomo({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'quanto') return <Quanto abrir={abrir} />;
  if (aba === 'regime') return <Regime abrir={abrir} />;
  if (aba === 'nota') return <Nota abrir={abrir} />;
  if (aba === 'cliente') return <Cliente item={item('cliente')} escolher={(para) => escolher('cliente', para)} abrir={abrir} />;
  return <Caso id={item('caso')} escolher={(id) => escolher('caso', id)} abrir={abrir} />;
}
