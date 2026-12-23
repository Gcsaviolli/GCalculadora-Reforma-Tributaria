import contas from '@regras/contas.json';
import glossario from '@regras/glossario.json';
import { describe, expect, it } from 'vitest';
import { calcularCorretor, type Regime } from '../motor/corretor';
import { calcularCapitalizacao, calcularPrevidencia, calcularSeguradora } from '../motor/apuracao';
import { montarCenario } from './comissao';
import { comissaoDaApolice, ramo, RAMOS } from './catalogos';
import { demonstrar, escalarDiario } from './contabil';
import { carteira, compararRamo, mesDoProduto, PADRAO, TODOS } from './ramos';
import { PLANOS, RESSEGUROS, TITULOS } from './exemplos';
import { diasAte } from './formato';
import { avaliar, passosDaCapitalizacao, passosDaPrevidencia, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, type Passo } from './passos';
import { abasDe, escreverEndereco, lerEndereco, LINKS, VISOES } from './rotas';

describe('demonstrações tiradas dos lançamentos', () => {
  it.each(['simples', 'hibrido', 'presumido', 'real'] as Regime[])('ativo igual a passivo mais resultado, %s', (regime) => {
    for (const ano of [2026, 2027, 2033]) {
      const x = calcularCorretor({ comissao: 12345.67, regime, ano, credito_compras: 321.09, credito_pis_cofins: 45.6 })!;
      const d = demonstrar(x.lancamentos, contas.corretor);
      expect(d.totalAtivo).toBeCloseTo(d.totalPassivo, 2);
    }
  });
  it('vale também para a companhia', () => {
    const x = calcularSeguradora({ premios: 1e6, sinistros_sem_credito: 4.8e5, comissoes: 1.8e5, resseguro_cedido: 4e4, rendimento_reservas: 6e4, compras_pagas: 8e4 });
    const d = demonstrar(x.lancamentos, contas.demais_verticais);
    expect(d.totalAtivo).toBeCloseTo(d.totalPassivo, 2);
  });
});

describe('cenário do corretor', () => {
  const base = { regime: 'simples' as Regime, comissao: 1000, iss: 0.05, modo: 'fora' as const, creditoCompras: 50, creditoPisCofins: 20 };
  it('explica por que não calcula', () => {
    expect(montarCenario({ ...base, comissao: 0 })).toHaveProperty('erro');
    expect(montarCenario({ ...base, comissao: 500_000 })).toHaveProperty('erro');
  });
  it('ignora crédito de compras em regime que não toma crédito', () => {
    expect(montarCenario(base)).toMatchObject({ creditoCompras: 0, creditoPisCofins: 0 });
  });
});

it('carteira mostrada na página, com índices inventados', () => {
  const x = carteira(PADRAO);
  expect([x.itens.length, x.menores]).toEqual([25, 8]);
  expect(x.hoje).toBeCloseTo(54.6, 1);
  expect(x.novo).toBeCloseTo(35.4, 1);
});

describe('exemplo de cada produto', () => {
  it('o destaque da página: automóvel cai a um terço e habitacional dobra', () => {
    const razao = (codigo: string) => {
      const x = compararRamo(ramo(codigo), PADRAO);
      return x.novo.total / x.hoje.total;
    };
    expect(razao('0531')).toBeCloseTo(1 / 3, 1);
    expect(razao('1061')).toBeCloseTo(2, 1);
  });
  it('o mês de cada ramo abre a apuração e o diário fecha', () => {
    for (const codigo of [TODOS, ...RAMOS.map((r) => r.codigo)]) {
      const { iof: _, ...mes } = mesDoProduto(codigo);
      const d = demonstrar(calcularSeguradora(mes).lancamentos, contas.demais_verticais);
      expect(d.totalAtivo).toBeCloseTo(d.totalPassivo, 2);
    }
  });
  it('o diário da apólice, em proporção, continua fechado', () => {
    const c = calcularCorretor({ comissao: 5000, regime: 'presumido', ano: 2027, credito_compras: 50 })!;
    for (const r of RAMOS) {
      for (const x of escalarDiario(c.lancamentos, comissaoDaApolice(r.codigo) / 5000)) {
        const soma = (l: [string, number][]) => l.reduce((s, [, v]) => s + v, 0);
        expect(soma(x.debitos)).toBeCloseTo(soma(x.creditos), 2);
      }
    }
  });
});

describe('endereços', () => {
  it('abre a primeira aba quando o endereço não existe', () => {
    expect(lerEndereco('')).toEqual({ visao: 'inicio', aba: 'panorama' });
    expect(lerEndereco('#nada/nota')).toEqual({ visao: 'inicio', aba: 'panorama' });
    expect(lerEndereco('#seguradora/xyz')).toEqual({ visao: 'seguradora', aba: 'resumo' });
    expect(lerEndereco('#newsletter/xyz')).toEqual({ visao: 'newsletter', aba: '' });
  });
  it('ida e volta sem perda, em todas as abas', () => {
    for (const { id } of VISOES) {
      const abas = abasDe(id).map(([a]) => a);
      expect(new Set(abas).size).toBe(abas.length);
      for (const aba of abas.length ? abas : ['']) expect(lerEndereco(escreverEndereco({ visao: id, aba }))).toEqual({ visao: id, aba });
    }
  });
  it('o apontamento leva a tela de onde partiu', () => {
    const url = new URL(LINKS.apontar({ visao: 'corretor', aba: 'nota' }));
    expect(url.searchParams.get('onde')).toBe('corretor/nota');
  });
  it('todo termo do glossário leva a uma tela que existe', () => {
    for (const g of glossario) expect(escreverEndereco(lerEndereco(g.ver)), g.termo).toBe(`#${g.ver}`);
  });
});

it('contagem de dias pelo horário de Brasília', () => {
  expect(diasAte('2027-03-01', new Date('2027-02-28T12:00:00Z'))).toBe(1);
  expect(diasAte('2027-03-01', new Date('2027-03-01T02:00:00Z'))).toBe(1);
  expect(diasAte('2027-03-01', new Date('2027-03-01T04:00:00Z'))).toBe(0);
});

describe('conta passo a passo', () => {
  /** Cada passo mostrado na tela, refeito só com os números escritos nele, dá o resultado do motor. */
  const conferir = (passos: Passo[]) => {
    expect(passos.length).toBeGreaterThan(0);
    for (const p of passos) {
      const folga = p.formato === 'pct' ? 1e-6 : 0.0100001;
      expect(Math.abs(avaliar(p) - p.resultado), `${p.titulo}: ${avaliar(p)} e ${p.resultado}`).toBeLessThanOrEqual(folga);
    }
  };
  const ultimo = (passos: Passo[], regra: Passo['regra']) => passos.filter((p) => p.regra === regra).at(-1)!.resultado;

  it('seguro, em todos os ramos e anos', () => {
    for (const codigo of [TODOS, ...RAMOS.map((r) => r.codigo)])
      for (const ano of [2027, 2029, 2033])
        for (const base_negativa_anterior of [0, 1234.56]) {
          const e = { ...mesDoProduto(codigo), cosseguro_cedido: 100, base_negativa_anterior, fracao_regular: 0.73, ano };
          const passos = passosDaSeguradora(e);
          const x = calcularSeguradora(e);
          conferir(passos);
          expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')]).toEqual([x.a_recolher, x.hoje]);
        }
  });
  it('previdência, capitalização e resseguro, em todos os exemplos', () => {
    for (const ano of [2027, 2033]) {
      for (const p of PLANOS) {
        const e = { ...p, fracao_regular: 0.8, ano };
        const passos = passosDaPrevidencia(e);
        conferir(passos);
        expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')]).toEqual([calcularPrevidencia(e).a_recolher, calcularPrevidencia(e).hoje]);
      }
      for (const t of TITULOS) {
        const e = { ...t, fracao_regular: 0.8, ano };
        const passos = passosDaCapitalizacao(e);
        conferir(passos);
        expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')]).toEqual([calcularCapitalizacao(e).a_recolher, calcularCapitalizacao(e).hoje]);
      }
    }
    for (const r of RESSEGUROS) conferir(passosDaResseguradora({ ...r, fracao_regular: 0.8 }));
  });
  it('corretor, em todos os regimes, faixas e modos', () => {
    for (const regime of ['simples', 'hibrido', 'presumido', 'real', 'pf'] as Regime[])
      for (const comissao of [1000, 10_000, 47_123.45, 120_000, 390_000])
        for (const modo of ['fora', 'dentro'] as const)
          for (const ano of [2027, 2029, 2033]) {
            for (const credito_compras of [0, 87.65]) {
              const e = { comissao, regime, ano, modo, aliquota_iss: 0.05, credito_compras, credito_pis_cofins: credito_compras / 2 };
              const passos = passosDoCorretor(e);
              conferir(passos);
              const onde = `${regime} ${comissao} ${modo} ${ano} ${credito_compras}`;
              expect(ultimo(passos, 'nova'), onde).toBe(calcularCorretor(e)!.liquido);
              expect(ultimo(passos, 'hoje'), onde).toBe(calcularCorretor({ ...e, ano: 2026 })!.liquido);
            }
          }
  });
});
