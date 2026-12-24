import contas from '@regras/contas.json';
import { describe, expect, it } from 'vitest';
import { calcularPrevidencia, calcularResseguradora, calcularSeguradora } from '../motor/apuracao';
import { calcularCorretor, type Regime } from '../motor/corretor';
import { FUNDAMENTOS, NORMAS, normasDe } from './catalogos';
import { montarCenario } from './comissao';
import { demonstrar, planoDe } from './contabil';
import { diasAte } from './formato';
import { HISTORIA, NOTICIAS } from './noticias';
import { avaliar, passosDaPrevidencia, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, type Passo } from './passos';
import { abasDe, escreverEndereco, lerEndereco, LINKS, VISOES } from './rotas';
import { escolher, etapasDoCorretor, FRENTES, mesDaPrevidencia, mesDaResseguradora, mesDaSeguradora, produtosDe, produtosDoCorretor, vidaDe, vidaDoCorretor } from './vidas';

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
    const d = demonstrar(x.lancamentos, planoDe('seguradora'));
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

describe('vida dos contratos', () => {
  const vida = (frente: (typeof FRENTES)[number], id: string) => vidaDe(frente, escolher(produtosDe(frente), id));

  it('o que a página afirma sobre cada produto é o que o motor calcula', () => {
    const cai = ['automovel', 'residencial', 'responsabilidade'];
    const sobe = ['vida-em-grupo', 'prestamista', 'viagem', 'habitacional', 'garantia'];
    for (const id of cai) expect(vida('seguradora', id).diferenca, id).toBeLessThan(0);
    for (const id of sobe) expect(vida('seguradora', id).diferenca, id).toBeGreaterThan(0);
    expect(vida('seguradora', 'agricola').base).toBeLessThan(0);
    for (const p of produtosDe('resseguradora')) expect(vidaDe('resseguradora', p).novo, p.id).toBe(0);
  });
  it('contrato em um ano só dá o mesmo resultado na vida e na apuração do mês', () => {
    for (const p of produtosDe('seguradora')) {
      const e = { ...p, etapas: p.etapas.map((x) => ({ ...x, ano: 2027 })) };
      const v = vidaDe('seguradora', e);
      if (v.base < 0) continue;
      const m = calcularSeguradora(mesDaSeguradora(p));
      // Cada etapa arredonda os próprios centavos, e o mês arredonda uma vez.
      expect(m.base, p.id).toBeCloseTo(v.base, 2);
      expect(Math.abs(m.tributo - v.novo), p.id).toBeLessThan(0.05);
      expect(Math.abs(m.hoje - v.hoje), p.id).toBeLessThan(0.05);
    }
    for (const p of produtosDe('previdencia')) {
      const v = vidaDe('previdencia', { ...p, etapas: p.etapas.map((x) => ({ ...x, ano: 2027 })) });
      const m = calcularPrevidencia(mesDaPrevidencia(p));
      expect(m.base, p.id).toBeCloseTo(v.base, 1);
      expect(Math.abs(m.tributo - v.novo), p.id).toBeLessThan(0.1);
    }
    for (const p of produtosDe('resseguradora')) {
      const m = calcularResseguradora(mesDaResseguradora(p));
      expect([m.hoje, m.saldo_credor], p.id).toEqual([vidaDe('resseguradora', p).hoje, vidaDe('resseguradora', p).credito]);
    }
  });
  it('quem toma crédito recupera o tributo inteiro da vida', () => {
    for (const p of produtosDe('seguradora').filter((x) => x.perfil === 'com_credito')) {
      const v = vidaDe('seguradora', p);
      expect(v.credito_do_cliente, p.id).toBeCloseTo(v.novo, 2);
    }
  });
  it('a obra do galpão tem o mesmo valor na companhia e na resseguradora', () => {
    const soma = (frente: 'seguradora' | 'resseguradora', id: string, classe: string) => escolher(produtosDe(frente), id).etapas.flatMap((e) => e.movimentos).reduce((s, [c, v]) => (c === classe ? s + v : s), 0);
    expect(soma('resseguradora', 'facultativo', 'premio_aceito')).toBe(soma('seguradora', 'engenharia', 'resseguro'));
  });
  it('a comissão do corretor é a mesma que a companhia pagou, em todos os regimes', () => {
    for (const p of produtosDoCorretor())
      for (const regime of ['simples', 'hibrido', 'presumido', 'real'] as Regime[]) {
        const x = vidaDoCorretor(p, regime, 50_000)!;
        const paga = p.etapas.flatMap((e) => e.movimentos).reduce((s, [c, v]) => s + (c === 'comissao' || c === 'intermediacao' ? v : c === 'estorno_comissao' ? -v : 0), 0);
        expect(x.comissao, p.id).toBeCloseTo(paga, 2);
        expect(x.etapas).toHaveLength(etapasDoCorretor(p).length);
      }
  });
});

describe('tudo deriva da newsletter', () => {
  it('toda regra que vem de fora cita uma norma, e toda norma sustenta alguma regra', () => {
    for (const f of FUNDAMENTOS) {
      if (f.grau !== 'exemplo') expect(f.normas.length, f.id).toBeGreaterThan(0);
      expect(normasDe([f.id]).map((n) => n.id)).toEqual(f.normas);
    }
    expect(new Set(FUNDAMENTOS.flatMap((f) => f.normas))).toEqual(new Set(NORMAS.map((n) => n.id)));
  });
  it('a história cita publicações, normas e contratos que existem', () => {
    const noticias = NOTICIAS.itens.map((n) => n.id);
    for (const c of HISTORIA) {
      expect(NORMAS.map((n) => n.id), c.titulo).toEqual(expect.arrayContaining(c.normas));
      expect(noticias, c.titulo).toEqual(expect.arrayContaining(c.noticias));
      if (!c.exemplo) expect(escreverEndereco(lerEndereco(c.tela!))).toBe(`#${c.tela}`);
      else {
        const [frente, id] = c.exemplo;
        const lista = frente === 'corretor' ? produtosDoCorretor() : produtosDe(frente);
        expect(lista.map((p) => p.id), c.titulo).toContain(id);
      }
    }
    // As quatro frentes aparecem na história.
    expect(new Set(HISTORIA.map((c) => c.exemplo?.[0]).filter(Boolean))).toEqual(new Set([...FRENTES, 'corretor']));
  });
  it('a ligação entre contratos leva ao contrato certo', () => {
    for (const p of FRENTES.flatMap(produtosDe).filter((x) => x.liga)) {
      const e = lerEndereco(p.liga!.tela);
      expect(produtosDe(e.visao as 'seguradora').map((x) => x.id), p.id).toContain(e.item);
    }
  });
});

describe('endereços', () => {
  it('abre a primeira aba quando o endereço não existe', () => {
    expect(lerEndereco('')).toEqual({ visao: 'newsletter', aba: 'edicao' });
    expect(lerEndereco('#nada/nota')).toEqual({ visao: 'newsletter', aba: 'edicao' });
    expect(lerEndereco('#seguradora/xyz/automovel')).toEqual({ visao: 'seguradora', aba: 'vida' });
  });
  it('ida e volta sem perda, com e sem item', () => {
    for (const { id } of VISOES) {
      const abas = abasDe(id).map(([a]) => a);
      expect(new Set(abas).size).toBe(abas.length);
      for (const aba of abas) for (const e of [{ visao: id, aba }, { visao: id, aba, item: 'automovel' }]) expect(lerEndereco(escreverEndereco(e))).toEqual(e);
    }
  });
  it('o apontamento leva a tela de onde partiu', () => {
    const url = new URL(LINKS.apontar({ visao: 'seguradora', aba: 'vida', item: 'automovel' }));
    expect(url.searchParams.get('onde')).toBe('seguradora/vida/automovel');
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

  it('seguro, em todos os produtos e anos', () => {
    for (const p of produtosDe('seguradora'))
      for (const ano of [2027, 2029, 2033])
        for (const base_negativa_anterior of [0, 1234.56]) {
          const e = { ...mesDaSeguradora(p), cosseguro_cedido: 100, base_negativa_anterior, fracao_regular: 0.73, ano };
          const passos = passosDaSeguradora(e);
          const x = calcularSeguradora(e);
          conferir(passos);
          expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')]).toEqual([x.a_recolher, x.hoje]);
        }
  });
  it('previdência e resseguro, em todos os exemplos', () => {
    for (const ano of [2027, 2033])
      for (const p of produtosDe('previdencia')) {
        const e = { ...mesDaPrevidencia(p), restituicoes: 50, compras_pagas: 1000, fracao_regular: 0.8, ano };
        const passos = passosDaPrevidencia(e);
        conferir(passos);
        expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')]).toEqual([calcularPrevidencia(e).a_recolher, calcularPrevidencia(e).hoje]);
      }
    for (const p of produtosDe('resseguradora')) conferir(passosDaResseguradora({ ...mesDaResseguradora(p), fracao_regular: 0.8 }));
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
