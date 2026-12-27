import vidasJson from '@dados/vidas.json';
import type { EntradaResseguradora, EntradaSeguradora, TipoResseguradora } from '../motor/apuracao';
import { r2 } from '../motor/base';
import type { Modo, Regime } from '../motor/corretor';
import { calcularVida, calcularVidaCorretor, type EntradaEtapa, type Frente } from '../motor/vida';

export interface EtapaDeVida extends EntradaEtapa {
  quando: string;
  titulo: string;
  texto: string;
  /** O que a etapa representa para o corretor. */
  corretor?: string;
}
export interface Produto {
  id: string;
  nome: string;
  familia: string;
  quem: string;
  perfil: string;
  licao: string;
  /** O que o contrato ensina a quem o vendeu. */
  para_o_corretor?: string;
  iof?: number;
  margem_estimada?: number;
  /** O mesmo contrato, visto de outra frente. */
  liga?: { tela: string; texto: string };
  etapas: EtapaDeVida[];
}
const VIDAS = vidasJson as unknown as { aviso: string } & Record<Frente, Produto[]>;
export const { aviso: AVISO } = VIDAS;
export const FRENTES: Frente[] = ['seguradora', 'resseguradora'];
export const produtosDe = (frente: Frente) => VIDAS[frente];
/** Produto pedido no endereço, ou o primeiro da lista. */
export const escolher = (lista: Produto[], id?: string) => lista.find((p) => p.id === id) ?? lista[0];
export const vidaDe = (frente: Frente, p: Produto) => calcularVida({ frente, perfil: p.perfil, etapas: p.etapas, iof: p.iof, margem_estimada: p.margem_estimada });

const COMISSAO: Record<string, number> = { comissao: 1, estorno_comissao: -1 };
/** Etapas que interessam ao corretor: a comissão que entra, a que volta e o que ele precisa saber. */
export const etapasDoCorretor = (p: Produto) => p.etapas.filter((e) => e.corretor);
/** Os contratos vendidos por corretor. */
export const produtosDoCorretor = () => VIDAS.seguradora;
export const vidaDoCorretor = (p: Produto, regime: Regime, receita_mensal: number, aliquota_iss = 0.05, modo: Modo = 'fora') =>
  calcularVidaCorretor({
    regime,
    receita_mensal,
    aliquota_iss,
    modo,
    etapas: etapasDoCorretor(p).map((e) => ({ ano: e.ano, movimentos: e.movimentos.flatMap(([c, v]) => (COMISSAO[c] ? [COMISSAO[c] * v] : [])) })),
  });

/** Soma de cada movimento na vida inteira. É o ponto de partida das telas de cálculo. */
export function somar(p: Produto) {
  const s: Record<string, number> = {};
  for (const [classe, valor] of p.etapas.flatMap((e) => e.movimentos)) s[classe] = r2((s[classe] ?? 0) + valor);
  return (classe: string) => s[classe] ?? 0;
}

export function mesDaSeguradora(p: Produto): Required<EntradaSeguradora> {
  const v = somar(p);
  const semCredito = p.perfil === 'sem_credito';
  return {
    premios: v('premio'),
    sinistros_sem_credito: semCredito ? v('sinistro') : 0,
    sinistros_com_credito: semCredito ? 0 : v('sinistro'),
    salvados: v('salvados'),
    comissoes: r2(v('comissao') - v('estorno_comissao')),
    restituicoes: v('restituicao'),
    cosseguro_cedido: 0,
    resseguro_cedido: v('resseguro'),
    recuperacao_resseguro: v('recuperacao'),
    rendimento_reservas: v('rendimento'),
    fracao_sem_credito: semCredito ? 1 : 0,
    base_negativa_anterior: 0,
    compras_pagas: v('compra'),
    fracao_regular: 1,
    iof: p.iof ?? 0,
    ano: 2027,
  };
}

export function mesDaResseguradora(p: Produto): Required<EntradaResseguradora> {
  const v = somar(p);
  return { premios_aceitos: v('premio_aceito'), retrocessao: v('retrocessao'), sinistros: v('sinistro'), comissoes: v('comissao'), compras_pagas: v('compra'), fracao_regular: 1, tipo: p.perfil as TipoResseguradora };
}
