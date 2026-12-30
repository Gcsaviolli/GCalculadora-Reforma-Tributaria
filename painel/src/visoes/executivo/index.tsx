import { TrocaDeFrente } from '../../componentes/pagina';
import { frenteDe, type PropsVisao } from '../../comum/rotas';
import { Decisoes } from './Decisoes';
import { ImpactoCorretora } from './ImpactoCorretora';
import { ImpactoResseguradora } from './ImpactoResseguradora';
import { ImpactoSeguradora } from './ImpactoSeguradora';
import { Resumo } from './Resumo';

const IMPACTO = { seguradora: ImpactoSeguradora, resseguradora: ImpactoResseguradora, corretora: ImpactoCorretora };

export function Executivo({ aba, item, escolher, abrir }: PropsVisao) {
  const frente = frenteDe(item(aba));
  const troca = <TrocaDeFrente atual={frente} mudar={(f) => escolher(aba, f)} />;
  if (aba === 'decisoes') return <Decisoes key={frente} frente={frente} troca={troca} abrir={abrir} />;
  if (aba === 'resumo') return <Resumo key={frente} frente={frente} troca={troca} abrir={abrir} />;
  const Impacto = IMPACTO[frente];
  return <Impacto troca={troca} abrir={abrir} />;
}
