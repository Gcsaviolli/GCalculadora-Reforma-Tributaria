import { norma } from './catalogos';
import { areaDe } from './colaborador';
import { abasDe, lerEndereco } from './rotas';
import { FRENTES, produtosDe } from './vidas';

/** Nome curto do lugar para onde o link leva: a norma, o contrato, a área ou a tela. */
export function nomeDoDestino(para: string): string {
  const { visao, aba, item } = lerEndereco(para);
  if (item && aba === 'normas') return norma(item).nome;
  if (item && visao === 'colaborador') return areaDe(aba as 'seguradora', item).nome;
  const contrato = visao === 'contratos' && FRENTES.flatMap(produtosDe).find((p) => p.id === item);
  return contrato ? contrato.nome : abasDe(visao).find(([a]) => a === aba)![1];
}
