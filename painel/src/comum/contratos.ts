import { r2 } from '../motor/base';
import type { Frente, Vida } from '../motor/vida';
import { demonstrar, planoDe } from './contabil';
import { reais } from './formato';
import { etapasDoCorretor, produtosDe, somar, vidaDe, type Produto } from './vidas';

/** O que sobra do contrato para a companhia, antes de pessoal e IR. IBS e CBS não passam pelo resultado. */
export function sobraDe(frente: Frente, x: Vida) {
  const nova = demonstrar(x.etapas.flatMap((e) => e.lancamentos), planoDe(frente)).lucro;
  return { hoje: r2(nova - x.credito - x.pis_cofins), nova };
}

/** A resposta do contrato em uma frase. */
export function tituloDe(frente: Frente, nome: string, x: Vida): string {
  if (frente === 'resseguradora') {
    if (x.credito > 0) return `${nome}: sem tributo no prêmio e com ${reais(x.credito)} de crédito`;
    if (x.importacao > 0) return `${nome}: quem cede deixa de pagar ${reais(x.importacao)} na importação`;
    return x.hoje > 0 ? `${nome}: o tributo cai de ${reais(x.hoje)} para zero` : `${nome}: o prêmio não paga IBS nem CBS`;
  }
  if (x.liquido < 0) return `${nome}: o contrato reduz em ${reais(-x.liquido)} o tributo dos outros`;
  if (Math.abs(x.diferenca) < 0.005) return `${nome}: o tributo fica em ${reais(x.liquido)}`;
  return `${nome}: o tributo ${x.diferenca < 0 ? 'cai' : 'sobe'} de ${reais(x.hoje)} para ${reais(x.liquido)}`;
}

/** Um contrato na lista, com o tributo de cada regra por R$ 100 de prêmio, para comparar tamanhos diferentes. */
export interface NaLista {
  p: Produto;
  x: Vida;
  hoje: number;
  nova: number;
}
export function listaDe(frente: Frente): NaLista[] {
  return produtosDe(frente).map((p) => {
    const x = vidaDe(frente, p);
    const premio = somar(p)(frente === 'seguradora' ? 'premio' : 'premio_aceito');
    return { p, x, hoje: r2((x.hoje / premio) * 100), nova: r2((x.liquido / premio) * 100) };
  });
}

export interface Venda {
  p: Produto;
  comissao: number;
}
/** Os contratos vendidos por corretor, pelo que acontece com a comissão. */
export function vendasPorTipo() {
  const vendas: Venda[] = produtosDe('seguradora').map((p) => ({ p, comissao: r2(somar(p)('comissao') - somar(p)('estorno_comissao')) }));
  const volta = ({ p }: Venda) => somar(p)('estorno_comissao') > 0;
  const repete = ({ p }: Venda) => etapasDoCorretor(p).filter((e) => e.movimentos.some(([c]) => c === 'comissao')).length > 1;
  return { uma: vendas.filter((v) => !volta(v) && !repete(v)), volta: vendas.filter(volta), repete: vendas.filter((v) => repete(v) && !volta(v)) };
}
