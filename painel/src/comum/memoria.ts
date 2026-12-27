import { useSyncExternalStore } from 'react';

const valores = new Map<string, unknown>();
const ouvintes = new Map<string, Set<() => void>>();

/**
 * Valor dividido por telas diferentes durante a visita, como a comissão e o regime do corretor.
 * O que muda em uma tela vale na outra. Fechou a página, volta ao começo.
 */
export function useMemoria<T>(chave: string, inicial: T): readonly [T, (novo: T) => void] {
  if (!valores.has(chave)) valores.set(chave, inicial);
  const ouvir = (f: () => void) => {
    const grupo = ouvintes.get(chave) ?? new Set();
    ouvintes.set(chave, grupo.add(f));
    return () => void grupo.delete(f);
  };
  const valor = useSyncExternalStore(ouvir, () => valores.get(chave) as T);
  return [
    valor,
    (novo) => {
      valores.set(chave, novo);
      ouvintes.get(chave)?.forEach((f) => f());
    },
  ];
}
