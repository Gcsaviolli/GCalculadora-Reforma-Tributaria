const NB = '\u00a0';

export const num = (x: number, casas = 0) =>
  x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const sinal = (x: number, texto: string) => (x < 0 && /[1-9]/.test(texto) ? `−${NB}` : '') + texto;

/** Reais com centavos. Negativo recebe o sinal antes do cifrão. */
export const reais = (x: number, casas = 2) => sinal(x, `R$${NB}${num(Math.abs(x), casas)}`);
export const milhares = (x: number) => sinal(x, num(Math.abs(x) / 1000));
export const pct = (x: number, casas = 1) => `${num(x * 100, casas)}%`;
/** Alíquota só com as casas que ela tem: 5%, 2,5%, 10,85%. Separadas, CBS e IBS têm três: 10,746% e 0,052%. */
export const taxa = (x: number, casas = 2) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas })}%`;
export const comSinal = (x: number, f: (v: number) => string = reais) => (x < 0 ? `−${NB}` : x > 0 ? `+${NB}` : '') + f(Math.abs(x));
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Lê o que a pessoa digita. "1.234,56", "1234,56" e "1234.56" são o mesmo valor. Ponto seguido de três dígitos separa milhar. */
export function lerNumero(texto: string): number {
  const limpo = texto.replace(/[^\d.,]/g, '');
  const brasileiro = limpo.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(limpo);
  return Number(brasileiro ? limpo.replaceAll('.', '').replace(',', '.') : limpo) || 0;
}
/** O valor como se escreve em um campo: sem cifrão e sem zero à toa. */
export const escreverNumero = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** Dias de calendário até a data, pelo horário de Brasília. */
export function diasAte(iso: string, agora = new Date()): number {
  const hoje = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return Math.round((Date.parse(iso) - Date.parse(hoje)) / 86_400_000);
}
