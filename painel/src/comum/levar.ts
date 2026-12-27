/** O que a pessoa leva da página: link, texto copiado, planilha e papel. */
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
    await navigator.clipboard.writeText(texto);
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
      await navigator.share({ title: titulo, text: texto || titulo, url });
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

export function baixarCsv(nome: string, linhas: readonly (readonly (string | number)[])[]) {
  const url = URL.createObjectURL(new Blob([textoCsv(linhas)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nome}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar('Planilha baixada');
}
