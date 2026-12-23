import { ALIQUOTAS } from '../motor/regras';
import { ramoHoje, ramoNovo } from '../motor/companhia';
import { RAMOS, type Cenario, type Ramo } from './catalogos';

export const TODOS = 'carteira';

export interface OpcoesRamo {
  ano: number;
  credito: boolean;
  reserva: boolean;
  corretor: boolean;
}
export const PADRAO: OpcoesRamo = { ano: 2027, credito: false, reserva: true, corretor: false };

/** Regra atual e regra nova do ramo, em fração do prêmio, com os índices do cenário pedido. */
export function compararRamo(r: Ramo, o: OpcoesRamo, cenario: Cenario = 'base') {
  const indices = r.cenarios[cenario];
  const hoje = ramoHoje({ indices, iof: r.iof / 100, com_corretor: o.corretor });
  const novo = ramoNovo({ indices, ano: o.ano, credito: o.credito, reserva: o.reserva, com_corretor: o.corretor });
  return { ramo: r, hoje, novo, diferenca: novo.total - hoje.total };
}

export function carteira(o: OpcoesRamo) {
  const publico = o.credito ? 'pj' : 'pf';
  const itens = RAMOS.filter((r) => r.publico === publico || r.publico === 'ambos')
    .map((r) => compararRamo(r, o))
    .sort((a, b) => a.diferenca - b.diferenca);
  const milhoes = (k: 'hoje' | 'novo') => itens.reduce((s, x) => s + x[k].total * x.ramo.premio_milhoes, 0);
  return { itens, menores: itens.filter((x) => x.diferenca < 0).length, hoje: milhoes('hoje'), novo: milhoes('novo') };
}

/** Um mês de um produto na carteira da GCS Seguradora, pronto para a aba Apuração. Sem código, soma a carteira. */
export function mesDoProduto(codigo: string) {
  const itens = codigo === TODOS ? RAMOS : RAMOS.filter((r) => r.codigo === codigo);
  const soma = (f: (r: Ramo, premio: number) => number) => Math.round(itens.reduce((s, r) => s + f(r, (r.premio_milhoes * 1e6) / 12), 0));
  const semCredito = (r: Ramo) => ({ pf: 1, ambos: 0.5, pj: 0 })[r.publico];
  const i = (r: Ramo) => r.cenarios.base;
  const premios = soma((_, p) => p);
  return {
    premios,
    sinistros_sem_credito: soma((r, p) => p * i(r)[0] * semCredito(r)),
    sinistros_com_credito: soma((r, p) => p * i(r)[0] * (1 - semCredito(r))),
    salvados: soma((r, p) => (r.codigo === '0531' ? p * i(r)[0] * 0.08 : 0)),
    comissoes: soma((r, p) => p * i(r)[1]),
    restituicoes: soma((_, p) => p * 0.01),
    resseguro_cedido: soma((r, p) => p * i(r)[2]),
    recuperacao_resseguro: soma((r, p) => p * i(r)[3]),
    rendimento_reservas: soma((r, p) => p * i(r)[4] * ALIQUOTAS.estimativas.rendimento_anual_das_reservas),
    fracao_sem_credito: soma((r, p) => p * semCredito(r)) / premios,
    compras_pagas: soma((_, p) => p * 0.05),
    iof: soma((r, p) => (p * r.iof) / 100) / premios,
  };
}
