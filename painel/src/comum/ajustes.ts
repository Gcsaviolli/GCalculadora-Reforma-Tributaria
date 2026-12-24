import { r2 } from '../motor/base';
import type { Frente, Vida } from '../motor/vida';
import { MOVIMENTOS } from '../motor/vida';
import { somar, type Produto } from './vidas';

/** Um valor do contrato que a pessoa pode mudar. Os movimentos em `segue` mudam na mesma proporção. */
export interface Controle {
  id: string;
  rotulo: string;
  dica: string;
  inicial: number;
  max: number;
  passo: number;
  segue: string[];
}
type Molde = Pick<Controle, 'rotulo' | 'dica' | 'segue'> & { id: string; sobre?: string };

const MOLDES: Record<Frente, Molde[]> = {
  seguradora: [
    { id: 'premio', rotulo: 'Prêmio (R$)', dica: 'Resseguro, rendimento e devolução acompanham.', segue: ['restituicao', 'rendimento', 'resseguro'] },
    { id: 'comissao', rotulo: 'Comissão (% do prêmio)', dica: 'Antes de alguma devolução.', segue: ['estorno_comissao'], sobre: 'premio' },
    { id: 'sinistro', rotulo: 'Indenizações (R$)', dica: 'Zero mostra o contrato sem sinistro.', segue: ['salvados', 'recuperacao'] },
  ],
  resseguradora: [
    { id: 'premio_aceito', rotulo: 'Prêmio aceito (R$)', dica: 'Comissão e retrocessão acompanham.', segue: ['retrocessao', 'comissao'] },
    { id: 'sinistro', rotulo: 'Indenizações (R$)', dica: 'Pagas à cedente.', segue: [] },
    { id: 'compra', rotulo: 'Compras com nota (R$)', dica: 'Fornecedores, já com o tributo.', segue: [] },
  ],
  previdencia: [
    { id: 'contribuicao', rotulo: 'Contribuições (R$)', dica: 'Reserva, comissão e rendimento acompanham.', segue: ['provisao', 'intermediacao', 'rendimento', 'resgate', 'renda', 'portabilidade', 'reversao'] },
    { id: 'carregamento', rotulo: 'Carregamento (%)', dica: 'Parte da contribuição que não vira reserva.', segue: [] },
    { id: 'encargo', rotulo: 'Taxa do fundo (R$)', dica: 'Só a parte que fica com a entidade.', segue: [] },
    { id: 'beneficio', rotulo: 'Benefícios pagos (R$)', dica: 'Pecúlio, pensão ou renda por invalidez.', segue: [] },
  ],
};
/** Seguros em que tanto uma pessoa quanto uma empresa que credita podem ser o segurado. */
const TROCA_CLIENTE = ['automovel', 'empresarial', 'engenharia', 'responsabilidade', 'transporte'];
export const podeTrocarCliente = (frente: Frente, p: Produto) => frente === 'seguradora' && TROCA_CLIENTE.includes(p.id);

const passoDe = (v: number) => 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);

/** Controles de um produto, já com os valores do exemplo. Só aparece o que o contrato tem. */
export function controlesDe(frente: Frente, p: Produto): Controle[] {
  const v = somar(p);
  return MOLDES[frente].flatMap(({ sobre, ...m }) => {
    // Em pecúlio, pensão e invalidez a reserva é calculada pelo risco, e não por carregamento.
    if (m.id === 'carregamento') return p.perfil === 'risco' ? [] : [{ ...m, inicial: r2((1 - v('provisao') / v('contribuicao')) * 100), max: 10, passo: 0.1 }];
    if (sobre) return [{ ...m, inicial: r2((v(m.id) / v(sobre)) * 100), max: 60, passo: 1 }];
    return v(m.id) ? [{ ...m, inicial: v(m.id), max: v(m.id) * 3, passo: passoDe(v(m.id)) }] : [];
  });
}

/** O contrato com os valores escolhidos. Sem mudança, devolve o próprio exemplo. */
export function ajustar(frente: Frente, p: Produto, valores: Record<string, number>, perfil = p.perfil): Produto {
  const controles = controlesDe(frente, p);
  const valor = (c: Controle) => valores[c.id] ?? c.inicial;
  if (perfil === p.perfil && controles.every((c) => valor(c) === c.inicial)) return p;
  const fator: Record<string, number> = {};
  const razao = (c: Controle) => valor(c) / c.inicial;
  for (const c of controles) for (const classe of [c.id, ...c.segue]) fator[classe] = razao(c);
  const principal = controles[0];
  const comissao = controles.find((c) => c.id === 'comissao');
  if (comissao) for (const classe of ['comissao', 'estorno_comissao']) fator[classe] *= razao(principal);
  const carregamento = controles.find((c) => c.id === 'carregamento');
  if (carregamento) fator.provisao *= (100 - valor(carregamento)) / (100 - carregamento.inicial);

  // A margem estimada na contratação acompanha a comissão e, para quem não toma crédito, a perda esperada.
  let margem = p.margem_estimada;
  if (margem !== undefined && comissao) {
    margem += (comissao.inicial - valor(comissao)) / 100;
    if (perfil !== p.perfil) {
      const v = somar(p);
      const perda = p.perfil === 'sem_credito' ? 1 - comissao.inicial / 100 - p.margem_estimada! : v('sinistro') / v('premio');
      margem += perfil === 'com_credito' ? perda : -perda;
    }
    margem = Math.min(1, Math.max(0, Math.round(margem * 1e6) / 1e6));
  }
  return { ...p, perfil, margem_estimada: margem, etapas: p.etapas.map((e) => ({ ...e, movimentos: e.movimentos.map(([c, x]) => [c, r2(x * (fator[c] ?? 1))]) })) };
}

export interface Motivo {
  nome: string;
  porque: string;
  valor: number;
}

/** Do tributo de hoje ao novo, parcela por parcela. A soma dos motivos é a diferença do contrato. */
export function motivosDaMudanca(frente: Frente, perfil: string, x: Vida): { motivos: Motivo[]; semEfeito: string[] } {
  const motivos: Motivo[] = [
    { nome: 'Sai o IOF', porque: 'Para no seguro em 1º de março de 2027', valor: r2(-x.iof) },
    { nome: 'Saem PIS e Cofins', porque: 'Param em 1º de março de 2027', valor: r2(-x.pis_cofins) },
  ];
  const porClasse = new Map<string, number>();
  for (const m of x.etapas.flatMap((e) => e.movimentos)) porClasse.set(m.classe, r2((porClasse.get(m.classe) ?? 0) + m.novo - m.credito));
  const semEfeito: string[] = [];
  for (const [classe, valor] of porClasse) {
    const { nome, porque } = MOVIMENTOS[frente].movimentos[classe];
    if (valor) motivos.push({ nome, porque: typeof porque === 'string' ? porque : porque[perfil], valor });
    else semEfeito.push(nome);
  }
  return { motivos: motivos.filter((m) => m.valor), semEfeito };
}

/** O que mais aumenta e o que mais reduz o tributo do contrato. */
export const extremos = (motivos: Motivo[]) => {
  const ordem = [...motivos].sort((a, b) => a.valor - b.valor);
  return { reduz: ordem[0]?.valor < 0 ? ordem[0] : undefined, aumenta: ordem.at(-1)! && ordem.at(-1)!.valor > 0 ? ordem.at(-1) : undefined };
};
