import { norma } from './catalogos';
import { abasDe, lerEndereco, type FrenteId } from './rotas';
import { FRENTES, produtosDe } from './vidas';

/** Nome curto do lugar para onde o link leva: a norma, o contrato, a área ou a tela. */
export function nomeDoDestino(para: string, nomeDaArea?: (frente: FrenteId, id: string) => string): string {
  const { visao, aba, item } = lerEndereco(para);
  if (item && aba === 'normas') return norma(item).nome;
  if (item && visao === 'colaborador' && nomeDaArea) return nomeDaArea(aba as FrenteId, item);
  const contrato = visao === 'contratos' && FRENTES.flatMap(produtosDe).find((p) => p.id === item);
  return contrato ? contrato.nome : abasDe(visao).find(([a]) => a === aba)![1];
}
