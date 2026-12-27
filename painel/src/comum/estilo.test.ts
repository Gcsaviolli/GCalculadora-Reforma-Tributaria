import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '..');
const VISOES = readdirSync(path.join(SRC, 'visoes'));
const ler = (arquivo: string) => readFileSync(path.join(SRC, arquivo), 'utf-8');
const telasDe = (pasta: string) => readdirSync(path.join(SRC, pasta)).filter((f) => f.endsWith('.tsx')).map((f) => ler(`${pasta}/${f}`));

const palavras = (s: string) => s.match(/[a-z][a-z0-9_-]*/g) ?? [];
const entreAspas = (s: string) => [...s.matchAll(/(['"`])(.*?)\1/g)].flatMap((m) => palavras(m[2]));
/** Classes escritas no código, também as que saem de uma condição ou de um texto montado. */
const classesDe = (codigos: string[]) =>
  codigos
    .flatMap((codigo) => [...codigo.matchAll(/className=(?:"([^"]*)"|\{((?:[^{}]|\{[^{}]*\})*)\})/g)])
    .flatMap(([, texto, conta]) => (texto === undefined ? [...entreAspas(conta.replace(/\$\{[^{}]*\}/g, ' ')), ...[...conta.matchAll(/\$\{([^{}]*)\}/g)].flatMap((m) => entreAspas(m[1]))] : palavras(texto)));
const seletoresDe = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
    .map(([, s]) => s.trim())
    .filter((s) => !s.startsWith('@'))
    .flatMap((s) => s.split(/,(?![^(]*\))/))
    .map((s) => s.trim());

describe('estilo', () => {
  const usadas = new Map(VISOES.map((v) => [v, classesDe(telasDe(`visoes/${v}`))]));
  const comuns = classesDe([...telasDe('componentes'), ler('App.tsx')]);

  it.each(VISOES)('o arquivo de %s só alcança a própria visão', (visao) => {
    const daqui = new Set(usadas.get(visao));
    const deFora = new Set([...comuns, ...[...usadas].flatMap(([v, lista]) => (v === visao ? [] : lista))]);
    const seletores = seletoresDe(ler(`estilo/${visao}.css`));
    expect(seletores.length).toBeGreaterThan(10);
    const vazam = seletores.filter((s) => ![...s.matchAll(/\.([a-z][a-z0-9_-]*)/g)].some(([, c]) => daqui.has(c) && !deFora.has(c)));
    expect(vazam).toEqual([]);
  });
});
