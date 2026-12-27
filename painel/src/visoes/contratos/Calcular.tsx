import { TrocaDeFrente } from '../../componentes/pagina';
import { frenteDe, type Abrir } from '../../comum/rotas';
import { CalcularCorretora } from './CalcularCorretora';
import { CalcularResseguradora } from './CalcularResseguradora';
import { CalcularSeguradora } from './CalcularSeguradora';

const TELAS = { seguradora: CalcularSeguradora, resseguradora: CalcularResseguradora, corretora: CalcularCorretora };

/** Calcular um mês. O endereço guarda a frente e o exemplo juntos: "seguradora.automovel" ou "corretora.iss-2.5". */
export function Calcular({ item = '', escolher, abrir }: { item?: string; escolher: (item?: string) => void; abrir: Abrir }) {
  const ponto = item.indexOf('.');
  const frente = frenteDe(ponto < 0 ? item : item.slice(0, ponto));
  const exemplo = ponto < 0 ? undefined : item.slice(ponto + 1);
  const Tela = TELAS[frente];
  return <Tela key={`${frente}.${exemplo}`} exemplo={exemplo} comecarPor={(id) => escolher(id ? `${frente}.${id}` : frente)} troca={<TrocaDeFrente atual={frente} mudar={escolher} />} abrir={abrir} />;
}
