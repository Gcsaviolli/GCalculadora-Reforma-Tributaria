const MESES = 'janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const DATA = new RegExp(`(\\d{1,2}º?) de (?=${MESES})`, 'g');

/** Segura na mesma linha o que perde o sentido partido em duas: "D-1121", "R$ 100", "LC 214", "1º de março". */
export const semQuebra = (s: string) =>
  s
    .replace(/(R\$|LC|EC|Lei|§|nº|arts?\.|incisos?|Anexos?) (?=[\dIVX])/g, '$1\u00a0')
    .replace(/(\d) (?=(?:mil|dias?|meses|anos?)(?![\p{L}])|milh|bilh)/gu, '$1\u00a0')
    .replace(DATA, '$1\u00a0de\u00a0')
    .replace(/(?<![\w-])([A-Z])-(?=\d{4}(?!\d))/g, '$1\u2060-\u2060');

/** Tira os sinais que só servem para a tela, antes de copiar, baixar ou procurar. */
export const textoPuro = (s: string) => s.replaceAll('\u2060', '').replaceAll('\u00a0', ' ');

/** Aplica semQuebra em todo texto de um catálogo. Endereço de site fica como está. */
export function arrumar<T>(x: T): T {
  if (typeof x === 'string') return (x.startsWith('http') ? x : semQuebra(x)) as T;
  if (Array.isArray(x)) return x.map(arrumar) as T;
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, arrumar(v)])) as T;
  return x;
}
