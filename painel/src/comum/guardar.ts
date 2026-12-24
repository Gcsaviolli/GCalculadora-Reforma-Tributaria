/** Lê e grava no próprio navegador. Sem armazenamento, a escolha vale só nesta visita. */
export function guardado(chave: string): string | null {
  try {
    return localStorage.getItem(`gcalculadora-${chave}`);
  } catch {
    return null;
  }
}
export function guardar(chave: string, valor: string) {
  try {
    localStorage.setItem(`gcalculadora-${chave}`, valor);
  } catch {
    // Navegador sem armazenamento.
  }
}
