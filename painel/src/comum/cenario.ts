import { useEffect, useLayoutEffect } from 'react';
import { useMemoria } from './memoria';
import { escreverEndereco, lerEndereco, mesmaTela, type Endereco } from './rotas';

/** Menor valor, maior valor e, em quem só aceita alguns, o passo. Opção de lista e ano andam de um em um. */
export type Limites<T> = Record<keyof T, readonly [min: number, max: number, passo?: number]>;

/** Lê "?pj=40&ano=2030" do endereço, só com as chaves e os limites conhecidos. */
export function lerCenario<T extends Record<string, number>>(hash: string, padrao: T, limites: Limites<T>): T {
  const pares = new URLSearchParams(hash.split('?')[1] ?? '');
  const lido = { ...padrao };
  for (const k of Object.keys(padrao) as (keyof T & string)[]) {
    const texto = pares.get(k);
    const v = Number(texto);
    if (texto === null || texto === '' || !Number.isFinite(v)) continue;
    const [min, max, passo] = limites[k];
    lido[k] = Math.min(max, Math.max(min, passo ? Math.round(v / passo) * passo : v)) as T[typeof k];
  }
  return lido;
}

/** Escreve só o que mudou, para o link ficar curto. */
export function escreverCenario<T extends Record<string, number>>(valores: T, padrao: T): string {
  const mudou = Object.entries(valores).filter(([k, v]) => v !== padrao[k]);
  return mudou.length ? `?${new URLSearchParams(mudou.map(([k, v]) => [k, String(v)]))}` : '';
}

/**
 * Valores que ficam no endereço e valem em todas as telas que usam a mesma chave.
 * Quem recebe o link vê o mesmo cenário. O endereço só muda enquanto a tela está aberta.
 */
export function useCenario<T extends Record<string, number>>(chave: string, tela: Endereco, padrao: T, limites: Limites<T>) {
  const [valores, setValores] = useMemoria<T>(chave, padrao);
  useLayoutEffect(() => {
    const ler = () => {
      if (location.hash.includes('?') && mesmaTela(lerEndereco(location.hash), tela)) setValores(lerCenario(location.hash, padrao, limites));
    };
    ler();
    addEventListener('popstate', ler);
    return () => removeEventListener('popstate', ler);
    // A tela, o padrão e os limites são fixos em cada uso.
  }, []);
  useEffect(() => {
    const atual = lerEndereco(location.hash);
    if (!mesmaTela(atual, tela)) return;
    const novo = escreverEndereco(atual) + escreverCenario(valores, padrao);
    if (location.hash !== novo) history.replaceState(null, '', novo);
  });
  return {
    valores,
    mudar: (parte: Partial<T>) => setValores({ ...valores, ...parte }),
    mudou: Object.keys(padrao).some((k) => valores[k] !== padrao[k]),
    voltar: () => setValores(padrao),
  };
}
