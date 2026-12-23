const NB = '\u00a0';

export const num = (x: number, casas = 0) =>
  x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const sinal = (x: number, texto: string) => (x < 0 && /[1-9]/.test(texto) ? '− ' : '') + texto;

/** Reais com centavos. Negativo recebe o sinal antes do cifrão. */
export const reais = (x: number, casas = 2) => sinal(x, `R$${NB}${num(Math.abs(x), casas)}`);
/** Tributo a cada R$ 1.000 de prêmio. */
export const porMil = (x: number) => reais(x * 1000, 0);
export const milhares = (x: number) => sinal(x, num(Math.abs(x) / 1000));
export const milhoes = (x: number) => sinal(x, `R$${NB}${num(Math.abs(x) / 1e6, 1)} mi`);
export const pct = (x: number, casas = 1) => `${num(x * 100, casas)}%`;
export const menos = (x: number) => reais(-Math.abs(x));
export const mais = (x: number) => `+ ${reais(Math.abs(x))}`;
export const comSinal = (x: number, f: (v: number) => string = reais) => (x < 0 ? '− ' : x > 0 ? '+ ' : '') + f(Math.abs(x));
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Opções de ano da regra nova, prontas para uma lista. */
export const opcoesDeAno = (anos: readonly number[]) => anos.map((a) => [String(a), a === 2027 ? '2027, de março em diante' : String(a)] as const);

/** Dias de calendário até a data, pelo horário de Brasília. */
export function diasAte(iso: string, agora = new Date()): number {
  const hoje = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return Math.round((Date.parse(iso) - Date.parse(hoje)) / 86_400_000);
}
