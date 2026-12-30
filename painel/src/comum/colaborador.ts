import dados from '@dados/colaborador.json';
import type { Compromisso } from './levar';
import { LINKS, type FrenteId } from './rotas';

export interface Tarefa {
  id: string;
  fazer: string;
  como: string;
  /** Data que está em norma ou comunicado. Sem ela, vale só o marco. */
  quando: string | null;
  marco: string;
  regras: string[];
  tela: string | null;
}
export interface Pergunta {
  pergunta: string;
  resposta: string;
  regras: string[];
  tela?: string | null;
}
export interface Area {
  id: string;
  nome: string;
  titulo: string;
  resumo: string;
  rotina: { assunto: string; hoje: string; nova: string; regras: string[] }[];
  tarefas: Tarefa[];
  exemplo: { titulo: string; texto: string; passos: { texto: string; valor: string | null }[]; fim: string; tela: string; regras: string[] };
  erro: { erro: string; certo: string; regras: string[] };
  perguntas: Pergunta[];
  fala_com: { area: string; assunto: string }[];
}
export const COLABORADOR = dados as unknown as Record<FrenteId, Area[]>;
export function areaDe(frente: FrenteId, id: string): Area {
  const a = COLABORADOR[frente].find((x) => x.id === id);
  if (!a) throw new Error(`A área ${id} não está em dados/colaborador.json, ${frente}`);
  return a;
}

/** Tarefas na ordem do prazo. A que não tem data fica no fim. */
export const porPrazo = <T extends { quando: string | null }>(lista: readonly T[]) => [...lista].sort((a, b) => (a.quando ?? '9999').localeCompare(b.quando ?? '9999'));
export const tarefasDe = (frente: FrenteId) => porPrazo(COLABORADOR[frente].flatMap((area) => area.tarefas.map((t) => ({ ...t, area }))));

export const agendaDe = (frente: FrenteId, tarefas: readonly (Tarefa & { area: Area })[]): Compromisso[] =>
  tarefas.flatMap((t) => (t.quando ? [{ id: `${frente}-${t.id}`, data: t.quando, titulo: `Prazo: ${t.fazer}`, texto: `${t.area.nome}. ${t.marco}. ${t.como}\n${LINKS.pagina}#colaborador/${frente}/${t.area.id}` }] : []));
export const planilhaDe = (tarefas: readonly (Tarefa & { area: Area })[], feitas: readonly string[]) => [
  ['Prazo', 'Área', 'O que fazer', 'Como fazer', 'Situação'],
  ...tarefas.map((t) => [t.marco, t.area.nome, t.fazer, t.como, feitas.includes(t.id) ? 'Feita' : 'A fazer']),
];
