import ouro from '@casos/casos.json';
import { describe, expect, it } from 'vitest';
import { r2 } from './base';
import { calcularCorretor } from './corretor';
import { conferirProposta } from './proposta';
import { FUNCOES } from './registro';
import { aliquotaFinanceira } from './regras';
import { ramoNovo } from './companhia';
import { RAMOS } from '../comum/catalogos';

interface Caso {
  id: string;
  funcao: string;
  entrada: unknown;
  esperado: number | number[] | Record<string, number> | null;
  tolerancia?: number;
}

describe('casos feitos à mão, no mesmo arquivo que o Python lê', () => {
  it.each((ouro.casos as Caso[]).map((c) => [c.id, c] as const))('%s', (_id, { funcao, entrada, esperado, tolerancia = ouro.tolerancia }) => {
    const obtido = FUNCOES[funcao](entrada as never);
    if (esperado === null || typeof esperado === 'number' || Array.isArray(esperado)) {
      expect(obtido).toEqual(esperado);
      return;
    }
    for (const [campo, valor] of Object.entries(esperado)) expect(Math.abs((obtido as Record<string, number>)[campo] - valor), campo).toBeLessThanOrEqual(tolerancia);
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

describe('conferência de proposta', () => {
  const ramo = RAMOS.find((r) => r.codigo === '0531')!;
  const comum = { premio: 1000, cenarios: ramo.cenarios, ano: 2027, credito: false };
  const cheio = 1000 * aliquotaFinanceira(2027).total;
  const esperado = 1000 * ramoNovo({ indices: ramo.cenarios.base, ano: 2027 }).tributo;
  it.each([
    ['acima', cheio * 1.1],
    ['cheio', cheio],
    ['dentro', esperado],
    ['baixo', 0],
  ])('lê como %s', (leitura, tributo) => {
    expect(conferirProposta({ ...comum, tributo }).leitura).toBe(leitura);
  });
  it('não aponta diferença quando a base é a do ramo', () => {
    expect(conferirProposta({ ...comum, tributo: esperado }).diferenca).toBeCloseTo(0, 9);
  });
});
