import { textoPuro } from './tipografia';

/** O que a pessoa leva da página: link, texto copiado, planilha, agenda e papel. */
const RECADO = 'gcalculadora-recado';

/** Mostra um recado curto no pé da tela. */
export const avisar = (texto: string) => dispatchEvent(new CustomEvent(RECADO, { detail: texto }));
export function aoAvisar(ouvir: (texto: string) => void) {
  const f = (e: Event) => ouvir((e as CustomEvent<string>).detail);
  addEventListener(RECADO, f);
  return () => removeEventListener(RECADO, f);
}

export async function copiar(texto: string, recado = 'Copiado'): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(textoPuro(texto));
    avisar(recado);
    return true;
  } catch {
    avisar('O navegador não deixou copiar. Selecione o texto e copie à mão.');
    return false;
  }
}

/** No celular abre a lista de aplicativos. No computador copia o link. */
export async function compartilhar(titulo: string, texto = ''): Promise<void> {
  const url = location.href;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try {
      await navigator.share({ title: textoPuro(titulo), text: textoPuro(texto || titulo), url });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  await copiar(texto ? `${texto}\n${url}` : url, 'Link copiado');
}

/** Planilha que o Excel em português abre direto: ponto e vírgula entre as colunas e acentos certos. */
export function textoCsv(linhas: readonly (readonly (string | number)[])[]): string {
  const celula = (x: string | number) => {
    const t = typeof x === 'number' ? String(x).replace('.', ',') : x;
    // Texto que começa como fórmula recebe um apóstrofo, para a planilha não o executar.
    const seguro = typeof x === 'string' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
    return /[";\n\r]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
  };
  return `\uFEFF${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}`;
}

function baixar(nome: string, tipo: string, texto: string, recado: string) {
  const url = URL.createObjectURL(new Blob([textoPuro(texto)], { type: `${tipo};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar(recado);
}
export const baixarCsv = (nome: string, linhas: readonly (readonly (string | number)[])[]) => baixar(`${nome}.csv`, 'text/csv', textoCsv(linhas), 'Planilha baixada');

export interface Compromisso {
  id: string;
  /** AAAA-MM-DD. O compromisso ocupa o dia inteiro. */
  data: string;
  titulo: string;
  texto: string;
}
const doIcs = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
/** O formato limita a linha a 75 bytes. O resto continua na linha de baixo, com um espaço na frente. */
function dobrar(linha: string): string {
  const partes: string[] = [];
  let atual = '';
  let bytes = 0;
  for (const c of linha) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 74) {
      partes.push(atual);
      atual = '';
      bytes = 0;
    }
    atual += c;
    bytes += n;
  }
  return [...partes, atual].join('\r\n ');
}
/** Arquivo de agenda que Google, Outlook e celular abrem, com aviso uma semana antes. */
export function textoIcs(itens: readonly Compromisso[], agora = new Date()): string {
  const dia = (d: string, mais = 0) => new Date(Date.parse(d) + mais * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
  const criado = `${agora.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GCalculadora Reforma Tributaria//PT-BR', 'CALSCALE:GREGORIAN',
    ...itens.flatMap((x) => [
      'BEGIN:VEVENT', `UID:${x.id}@gcalculadora-reforma-tributaria`, `DTSTAMP:${criado}`, `DTSTART;VALUE=DATE:${dia(x.data)}`, `DTEND;VALUE=DATE:${dia(x.data, 1)}`,
      `SUMMARY:${doIcs(x.titulo)}`, `DESCRIPTION:${doIcs(x.texto)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P7D', `DESCRIPTION:${doIcs(x.titulo)}`, 'END:VALARM', 'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].map(dobrar).join('\r\n');
}
export const baixarAgenda = (nome: string, itens: readonly Compromisso[]) => baixar(`${nome}.ics`, 'text/calendar', textoIcs(itens), 'Arquivo de agenda baixado. Abra para incluir os prazos');
