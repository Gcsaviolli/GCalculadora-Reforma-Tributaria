import { mesDe } from '../../comum/dere';
import type { PropsVisao } from '../../comum/rotas';
import { Ano } from './Ano';
import { Contas } from './Contas';
import { Mes } from './Mes';

export function Dere({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'ano') return <Ano abrir={abrir} />;
  if (aba === 'contas') return <Contas abrir={abrir} />;
  return <Mes mes={mesDe(item(aba)).mes} trocar={(mes) => escolher(aba, mes)} abrir={abrir} />;
}
