import gerais from '@dados/perguntas.json';
import { CONTEUDO } from './autonomo';
import { COLABORADOR, type Pergunta } from './colaborador';
import { FRENTES_DO_MERCADO, type FrenteId } from './rotas';
import { semAcento } from './termos';

export type Publico = FrenteId | 'autonomo';
export interface Duvida extends Pergunta {
  /** Vazio nas perguntas gerais, que servem a todos. */
  publico?: Publico;
  /** Área ou grupo que fez a pergunta. */
  de?: string;
}

/** As dez que todo mundo faz. */
export const GERAIS = gerais as Duvida[];
export const DUVIDAS: Duvida[] = [
  ...FRENTES_DO_MERCADO.flatMap(([publico, nome]) => COLABORADOR[publico].flatMap((a) => a.perguntas.map((p) => ({ ...p, publico, de: `${a.nome}, ${nome.toLowerCase()}` })))),
  ...CONTEUDO.perguntas.map((p) => ({ ...p, publico: 'autonomo' as const, de: 'Autônomo' })),
];

/** Todas as palavras precisam aparecer na pergunta, na resposta ou no nome da área. */
export function filtrar(lista: readonly Duvida[], texto: string, publico?: Publico): Duvida[] {
  const palavras = semAcento(texto).split(/\s+/).filter(Boolean);
  return lista.filter((d) => {
    if (publico && d.publico && d.publico !== publico) return false;
    const tudo = semAcento(`${d.pergunta} ${d.resposta} ${d.de ?? ''}`);
    return palavras.every((p) => tudo.includes(p));
  });
}
