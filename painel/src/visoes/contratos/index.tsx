import type { PropsVisao } from '../../comum/rotas';
import { produtosDe } from '../../comum/vidas';
import { Calcular } from './Calcular';
import { Contrato } from './Contrato';
import { Corretagem } from './Corretagem';
import { Creditos } from './Creditos';
import { Resseguros, Seguros, Vendas } from './Listas';

export function Contratos({ aba, item, escolher, abrir }: PropsVisao) {
  if (aba === 'creditos') return <Creditos abrir={abrir} />;
  if (aba === 'calcular') return <Calcular item={item(aba)} escolher={(id) => escolher(aba, id)} abrir={abrir} />;
  const frente = aba === 'resseguro' ? 'resseguradora' : 'seguradora';
  const p = produtosDe(frente).find((x) => x.id === item(aba));
  const voltarALista = () => {
    escolher(aba);
    scrollTo(0, 0);
  };
  const trocar = (id: string) => abrir({ visao: 'contratos', aba, item: id });
  if (aba === 'corretagem') return p ? <Corretagem p={p} voltarALista={voltarALista} trocar={trocar} abrir={abrir} /> : <Vendas abrir={abrir} />;
  if (p) return <Contrato key={p.id} frente={frente} original={p} voltarALista={voltarALista} trocar={trocar} abrir={abrir} />;
  return frente === 'seguradora' ? <Seguros abrir={abrir} /> : <Resseguros abrir={abrir} />;
}
