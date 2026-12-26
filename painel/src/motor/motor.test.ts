import ouro from '@casos/casos.json';
import { describe, expect, it } from 'vitest';
import { r2 } from './base';
import { calcularCorretor } from './corretor';
import { FUNCOES } from './registro';
import { calcularVida } from './vida';

interface Caso {
  id: string;
  funcao: string;
  entrada: unknown;
  esperado: number | number[] | Record<string, number> | null;
  tolerancia?: number;
}

/** Lê "grupos.2.tributo" dentro do resultado. */
const achar = (x: unknown, campo: string) => campo.split('.').reduce<unknown>((o, parte) => (o as Record<string, unknown>)[parte], x) as number;

describe('casos feitos à mão, no mesmo arquivo que o Python lê', () => {
  it.each((ouro.casos as Caso[]).map((c) => [c.id, c] as const))('%s', (_id, { funcao, entrada, esperado, tolerancia = ouro.tolerancia }) => {
    const obtido = FUNCOES[funcao](entrada as never);
    if (esperado === null || typeof esperado === 'number' || Array.isArray(esperado)) {
      expect(obtido).toEqual(esperado);
      return;
    }
    for (const [campo, valor] of Object.entries(esperado)) expect(Math.abs(achar(obtido, campo) - valor), campo).toBeLessThanOrEqual(tolerancia);
  });
});

describe('arredondamento', () => {
  it.each([[2.005, 2], [2.015, 2.02], [224.774999995, 224.77], [-2.005, -2], [1e-7, 0]])('%f vira %f', (valor, esperado) => {
    expect(r2(valor)).toBe(esperado);
  });
});

it('recusa entrada fora da regra', () => {
  expect(() => calcularCorretor({ comissao: 0 })).toThrow();
  expect(() => calcularCorretor({ comissao: 100, aliquota_iss: 0.06 })).toThrow();
});

it('a vida recusa frente e perfil que não existem', () => {
  expect(() => calcularVida({ frente: 'seguradora', perfil: 'local', etapas: [] })).toThrow();
  expect(() => calcularVida({ frente: 'capitalizacao' as never, perfil: 'local', etapas: [] })).toThrow();
});
