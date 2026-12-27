import { lazy } from 'react';
import type { PropsVisao } from '../../comum/rotas';
import { Resumo } from './Resumo';

const Credito = lazy(() => import('./Credito').then((m) => ({ default: m.Credito })));
// A lista de municípios é grande e só é baixada por quem abre a tela.
const Iss = lazy(() => import('./Iss').then((m) => ({ default: m.Iss })));
const Perguntas = lazy(() => import('./Perguntas').then((m) => ({ default: m.Perguntas })));

export function Geral({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'credito') return <Credito item={item('credito')} abrir={abrir} />;
  if (aba === 'iss') return <Iss item={item('iss')} escolher={(id) => escolher('iss', id)} abrir={abrir} />;
  if (aba === 'perguntas') return <Perguntas item={item('perguntas')} abrir={abrir} />;
  return <Resumo abrir={abrir} />;
}
