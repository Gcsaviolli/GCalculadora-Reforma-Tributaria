import { lazy } from 'react';
import type { PropsVisao } from '../../comum/rotas';
import { Edicao } from './Edicao';

const LeisENormas = lazy(() => import('./Normas').then((m) => ({ default: m.LeisENormas })));
const Calendario = lazy(() => import('./Calendario').then((m) => ({ default: m.Calendario })));

export function Newsletter({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'normas') return <LeisENormas item={item('normas')} abrir={abrir} />;
  if (aba === 'calendario') return <Calendario abrir={abrir} />;
  return <Edicao item={item('edicao')} escolher={(id) => escolher('edicao', id)} abrir={abrir} />;
}
