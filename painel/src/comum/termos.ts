import termosJson from '@regras/termos.json';
import { textoPuro } from './tipografia';

/** Palavra do setor com o significado. A tela marca a palavra sozinha, e a lista inteira fica em Visão geral, Perguntas. */
export interface Termo {
  id: string;
  nome: string;
  /** Como o termo aparece escrito nos textos. */
  formas: string[];
  texto: string;
  normas: string[];
}
export const TERMOS = termosJson as Termo[];

/** Sigla só vale como está escrita, para DAS não se confundir com "das". Palavra comum também vale no começo da frase. */
const variantes = (f: string) => [f, f[0].toUpperCase() + f.slice(1)];
const porForma = new Map(TERMOS.flatMap((t) => t.formas.flatMap((f) => variantes(f).map((v) => [v, t] as const))));
const formas = [...porForma.keys()].sort((a, b) => b.length - a.length);
// "Base legal" é o fundamento, e não a base do tributo.
const BUSCA = new RegExp(`(?<![\\p{L}\\d])(${formas.join('|')})(?![\\p{L}\\d]| legal)`, 'gu');

/** Separa um texto em trechos comuns e termos explicados. Cada termo é marcado só na primeira vez. */
export function marcarTermos(texto: string): (string | { termo: Termo; escrito: string })[] {
  const vistos = new Set<string>();
  const partes: (string | { termo: Termo; escrito: string })[] = [];
  let fim = 0;
  for (const m of texto.matchAll(BUSCA)) {
    const termo = porForma.get(m[0])!;
    if (vistos.has(termo.id)) continue;
    vistos.add(termo.id);
    if (m.index > fim) partes.push(texto.slice(fim, m.index));
    partes.push({ termo, escrito: m[0] });
    fim = m.index + m[0].length;
  }
  if (fim < texto.length) partes.push(texto.slice(fim));
  return partes;
}

/** Compara sem acento e sem maiúscula, como quem digita com pressa. */
export const semAcento = (s: string) => textoPuro(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
