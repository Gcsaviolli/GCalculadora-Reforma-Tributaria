import contas from '@regras/contas.json';
import { describe, expect, it } from 'vitest';
import { calcularResseguradora, calcularSeguradora } from '../motor/apuracao';
import { CAMINHOS } from '../motor/autonomo';
import { r2 } from '../motor/base';
import { calcularCorretor, type Regime } from '../motor/corretor';
import { agendaDoPerfil, CONTA_DO_PERFIL, CONTEUDO, DEPOIS_DO_PERFIL } from './autonomo';
import { contasDaResseguradora, contasDaSeguradora, linhasDoCorretor, mesDaCompanhia, mesDaGcsResseguradora, planilhaDoMes, sobraDoMes, type LinhaDoMes } from './calculo';
import { agendaDe, COLABORADOR, porPrazo, tarefasDe } from './colaborador';
import { CLIENTES_INICIAIS, companhiaCom } from './companhia';
import { listaDe, sobraDe, tituloDe, vendasPorTipo } from './contratos';
import { demonstrar, planoDe } from './contabil';
import { CENARIOS, CONTRATOS_DE_RESSEGURO, custoPor100, ESPACO_POR_PRODUTO, EXECUTIVO, folhaDe, motivosDoTributo, numerosDe, pautaDe, RESSEGURADORA, SEGURADORA, seguradoraCom, type CenarioSeguradora } from './executivo';
import { altaDoInss, compararMes, hojeDe, linhasDoMes, MES, servicoDe, viradaDoMes } from './mes';
import { DUVIDAS, filtrar, GERAIS } from './perguntas';
import { FRENTES_DO_MERCADO } from './rotas';
import { arrumar, semQuebra, textoPuro } from './tipografia';
import { FRENTES, mesDaSeguradora, produtosDe, somar as somarContrato, vidaDe } from './vidas';

const REGIMES: Regime[] = ['pf', 'simples', 'hibrido', 'presumido', 'real'];
const somar = (lista: number[]) => r2(lista.reduce((s, x) => s + x, 0));
/** Toda conta da tela é uma lista de parcelas e totais. As parcelas desde o total anterior somam o próprio total. */
const conferirTotal = (linhas: LinhaDoMes[], nome: string, piso = -Infinity) => {
  const fim = linhas.findIndex((l) => l.total && l.nome === nome);
  const inicio = linhas.slice(0, fim).map((l) => !!l.total).lastIndexOf(true) + 1;
  expect(Math.max(piso, somar(linhas.slice(inicio, fim).map((l) => l.valor))), nome).toBeCloseTo(linhas[fim].valor, 2);
};

describe('Calcular um mês', () => {
  it('o mês da GCS Seguradora é o ano dividido por doze', () => {
    const e = mesDaCompanhia();
    const mes = calcularSeguradora(e);
    const { apuracao } = companhiaCom(CLIENTES_INICIAIS);
    // Cada valor do mês foi arredondado ao milhar, e o tributo é cerca de um décimo da base.
    for (const k of ['tributo', 'credito_usado', 'a_recolher'] as const) expect(Math.abs(mes[k] - apuracao[k] / 12), k).toBeLessThan(500);
    expect(Math.abs(mes.hoje.tributo - apuracao.pis_cofins_hoje / 12)).toBeLessThan(500);
  });
  it('as parcelas da companhia somam cada base e o que ela recolhe', () => {
    const mes = mesDaCompanhia();
    const mudancas = [{}, { base_negativa_anterior: 1e6, restituicoes: 2e5, cosseguro_cedido: 3e5, ano: 2030 }, { parte_com_credito: 0 }, { parte_com_credito: 1 }, { sinistros_sem_credito: 4e7 }, { aumento_ppng: -2e6 }, { compras_pagas: 9e7 }];
    for (const e of [...mudancas.map((m) => ({ ...mes, ...m })), ...produtosDe('seguradora').map(mesDaSeguradora)]) {
      const x = calcularSeguradora(e);
      const [hoje, nova] = contasDaSeguradora(e, x);
      conferirTotal(hoje, 'Base de PIS e Cofins', 0);
      expect([hoje.at(-1)!.nome, hoje.at(-1)!.valor]).toEqual(['A recolher', x.hoje.tributo]);
      for (const base of nova.filter((l) => l.total && l.nome.startsWith('Base de'))) conferirTotal(nova, base.nome);
      conferirTotal(nova, 'A recolher');
      expect(nova.find((l) => l.nome === 'A recolher')!.valor).toBe(x.a_recolher);
      // Quem não aparece na conta não tem valor nenhum no mês.
      expect(nova.filter((l) => l.total && l.nome.startsWith('Base de')).length).toBe(e.parte_com_credito === 0 || (e.parte_com_credito === 1 && !x.sem_credito.receitas) ? 1 : 2);
    }
  });
  it('a pauta da reunião não fala em crédito para quem não tem crédito', () => {
    const local = pautaDe('resseguradora', RESSEGURADORA);
    const eventual = pautaDe('resseguradora', { ...RESSEGURADORA, tipo: 3 });
    expect(local.decisoes).toEqual(EXECUTIVO.resseguradora.decisoes);
    expect(eventual.decisoes.map((d) => d.id)).toEqual(['preco-do-contrato', 'tipo-de-resseguradora']);
    expect(eventual.riscos.length).toBeGreaterThanOrEqual(3);
  });

  it('no resseguro que vai para fora, quem paga hoje é a cedente, na importação', () => {
    const e = { ...mesDaGcsResseguradora(), tipo: 'eventual' as const };
    const x = calcularResseguradora(e);
    const [hoje, nova] = contasDaResseguradora(e, x);
    expect(x.hoje).toBe(0);
    expect(hoje.at(-1)?.valor).toBe(r2(r2(e.premios_aceitos * 0.15) * 0.0925));
    expect(nova.at(-1)?.valor).toBe(0);
  });

  it('a resseguradora sai do mês sem tributo e com o crédito das compras', () => {
    const e = mesDaGcsResseguradora();
    const x = calcularResseguradora(e);
    const [hoje, nova] = contasDaResseguradora(e, x);
    expect(hoje.at(-1)!.valor).toBe(x.hoje);
    expect(nova.at(-1)!.valor).toBe(x.credito_compras);
  });
  it('as parcelas do corretor somam o que fica com ele, e os lançamentos contam a mesma história', () => {
    for (const regime of REGIMES)
      for (const ano of [2026, 2027, 2029, 2033])
        for (const modo of ['fora', 'dentro'] as const)
          for (const comissao of [1000, 8000, 52_340.5, 310_000])
            for (const estorno of [0, 456.78]) {
              const onde = `${regime} ${ano} ${modo} ${comissao} ${estorno}`;
              const x = calcularCorretor({ comissao, regime, ano, modo, estorno, aliquota_iss: 0.05, credito_compras: regime === 'pf' || regime === 'simples' ? 0 : 210 })!;
              expect(somar(linhasDoCorretor(x, 0.05).filter((l) => !l.total).map((l) => l.valor)), onde).toBeCloseTo(x.liquido, 2);
              // Nos lançamentos, o crédito reduz a despesa com a compra, que não entra nesta conta.
              if (regime !== 'pf') expect(demonstrar(x.lancamentos, contas.corretor).lucro, onde).toBeCloseTo(x.liquido - x.credito_usado, 2);
            }
  });
  it('a sobra da resseguradora é a dos lançamentos, e a planilha fecha débito com crédito', () => {
    const e = mesDaGcsResseguradora();
    const x = calcularResseguradora(e);
    const plano = planoDe('resseguradora');
    const sobra = sobraDoMes(x.lancamentos, plano, x.credito_compras, x.hoje);
    expect(sobra.nova).toBe(demonstrar(x.lancamentos, plano).lucro);
    expect(r2(sobra.nova - sobra.hoje)).toBe(r2(x.credito_compras + x.hoje));
    const linhas = planilhaDoMes([['Prêmios', e.premios_aceitos]], contasDaResseguradora(e, x), x.lancamentos, plano);
    const inicio = linhas.findIndex((l) => l[0] === 'Lançamento') + 1;
    const coluna = (i: number) => somar(linhas.slice(inicio).map((l) => Number(l[i]) || 0));
    expect(coluna(3)).toBeGreaterThan(0);
    expect(coluna(3)).toBe(coluna(4));
  });
});

describe('Contratos', () => {
  it('a sobra do contrato muda só pelo tributo da companhia', () => {
    for (const f of FRENTES)
      for (const p of produtosDe(f)) {
        const x = vidaDe(f, p);
        const { hoje, nova } = sobraDe(f, x);
        // Feito à mão: o que entrou menos o que saiu. O tributo estimado sai do prêmio, e o ajuste volta no fim.
        const v = somarContrato(p);
        const antes = f === 'seguradora' ? v('premio') + v('salvados') + v('rendimento') + v('recuperacao') + v('estorno_comissao') - v('restituicao') - v('comissao') - v('sinistro') - v('resseguro') - v('compra') : v('premio_aceito') - v('retrocessao') - v('comissao') - v('sinistro') - v('compra');
        expect(nova, p.id).toBeCloseTo(antes - x.liquido, 2);
        expect(hoje, p.id).toBeCloseTo(antes - x.hoje, 2);
      }
  });
  it('o título diz o lado certo da mudança', () => {
    for (const f of FRENTES)
      for (const { p, x } of listaDe(f)) {
        const titulo = tituloDe(f, p.nome, x);
        if (/ cai de /.test(titulo)) expect(x.liquido, p.id).toBeLessThan(x.hoje);
        if (/ sobe de /.test(titulo)) expect(x.liquido, p.id).toBeGreaterThan(x.hoje);
        if (/reduz em/.test(titulo)) expect(x.liquido, p.id).toBeLessThan(0);
      }
  });
  it('todo seguro aparece uma vez na lista da corretagem', () => {
    const { uma, volta, repete } = vendasPorTipo();
    expect([...uma, ...volta, ...repete].map((v) => v.p.id).sort()).toEqual(produtosDe('seguradora').map((p) => p.id).sort());
    for (const v of [...uma, ...volta, ...repete]) expect(v.comissao, v.p.id).toBeGreaterThan(0);
  });
});

describe('Executivo', () => {
  const frentes = FRENTES_DO_MERCADO.map(([f]) => f);
  /** Cada controle no começo, no meio e no fim da régua, com os outros no valor inicial. */
  const cenarios = (frente: (typeof frentes)[number]) => {
    const [padrao, limites] = CENARIOS[frente];
    return [padrao, ...Object.entries(limites).flatMap(([k, [min, max]]) => [min, Math.round((min + max) / 2), max].map((v) => ({ ...padrao, [k]: v })))];
  };

  it('todo número citado em uma decisão existe em qualquer cenário em que a conta fecha', () => {
    for (const frente of frentes) {
      const citados = EXECUTIVO[frente].decisoes.flatMap((d) => d.numero ?? []);
      expect(Object.keys(numerosDe(frente, CENARIOS[frente][0])), frente).toEqual(expect.arrayContaining(citados));
      for (const c of cenarios(frente)) for (const n of Object.values(numerosDe(frente, c))) expect(`${n.valor} ${n.nome}`, JSON.stringify(c)).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
  it('a folha da reunião se escreve em qualquer cenário, e o verbo do título acompanha os números', () => {
    for (const frente of frentes)
      for (const c of cenarios(frente)) {
        const f = folhaDe(frente, c);
        expect(JSON.stringify(f), JSON.stringify(c)).not.toMatch(/NaN|undefined|null|Infinity/);
        if (frente !== 'seguradora') continue;
        const { a_recolher, pis_cofins_hoje } = seguradoraCom(c as CenarioSeguradora).companhia.apuracao;
        expect(f.titulo).toContain(a_recolher < pis_cofins_hoje ? 'cai para' : 'sobe para');
      }
  });
  it('com o mesmo prêmio, o tributo da companhia sobe em todo cenário da tela, e o lucro cai', () => {
    for (const c of cenarios('seguradora') as CenarioSeguradora[]) {
      const { apuracao: a, hoje, nova } = seguradoraCom({ ...c, reajuste: 0 }).companhia;
      expect(a.a_recolher, JSON.stringify(c)).toBeGreaterThan(a.pis_cofins_hoje);
      expect(nova.dre.lucro, JSON.stringify(c)).toBeLessThan(hoje.dre.lucro);
    }
  });
  it('o reajuste neutro devolve o lucro de hoje, em todo cenário da tela', () => {
    for (const c of cenarios('seguradora') as CenarioSeguradora[]) {
      const neutro = seguradoraCom(c).reajuste_neutro!;
      const { hoje, nova } = seguradoraCom({ ...c, reajuste: neutro * 100 }).companhia;
      // Sobram os centavos de doze apurações.
      expect(Math.abs(nova.dre.lucro - hoje.dre.lucro), JSON.stringify(c)).toBeLessThan(1);
    }
  });
  it('os motivos somam a diferença do tributo em todo cenário da tela', () => {
    for (const c of cenarios('seguradora') as CenarioSeguradora[]) {
      const r = seguradoraCom(c);
      const { a_recolher, pis_cofins_hoje } = r.companhia.apuracao;
      expect(somar(motivosDoTributo(c, r).map((m) => m.valor)), JSON.stringify(c)).toBeCloseTo(a_recolher - pis_cofins_hoje, 2);
    }
  });
  it('sem reajuste, o IOF sai do preço de todos, e a empresa que credita ainda recupera o tributo de dentro', () => {
    const { grupos } = seguradoraCom(SEGURADORA).companhia.carteira;
    const [pf, sem, com] = grupos.map(custoPor100);
    for (const g of [pf, sem, com]) expect(g.hoje).toBeCloseTo(107.38, 6);
    for (const g of [pf, sem]) expect(g.novo).toBeCloseTo(100, 6);
    // Comissão de 85% da média: a base dela é 7.856.730 menos 1.565.130 no mês, e 9,79% disso voltam como crédito.
    expect(com.novo).toBeCloseTo(91.96, 2);
    // No reajuste máximo, quem não credita volta a pagar o que paga hoje.
    const [noMaximo] = seguradoraCom({ ...SEGURADORA, reajuste: 7.38 }).companhia.carteira.grupos.map(custoPor100);
    expect(noMaximo.novo).toBeCloseTo(107.38, 6);
  });
  it('os contratos saem na ordem do IOF, com o tributo da companhia por R$ 100 de prêmio', () => {
    const iof = ESPACO_POR_PRODUTO.map((p) => p.iof);
    expect(iof).toEqual([...iof].sort((a, b) => b - a));
    const de = (id: string) => ESPACO_POR_PRODUTO.find((p) => p.id === id)!;
    // Automóvel: 3.200 de prêmio, 65,10 de PIS e Cofins e 82,50 de IBS e CBS.
    expect(de('automovel')).toMatchObject({ iof: 0.0738, credita: false, hoje: r2(65.1 / 32), nova: r2(82.5 / 32) });
    // Só o agrícola cai, porque a indenização passou do prêmio.
    expect(ESPACO_POR_PRODUTO.filter((p) => p.nova < p.hoje).map((p) => p.id)).toEqual(['agricola']);
    for (const c of CONTRATOS_DE_RESSEGURO) expect(Math.min(c.hoje, c.importacao, c.credito), c.id).toBeGreaterThanOrEqual(0);
  });
});

describe('Colaborador', () => {
  it('as tarefas saem na ordem do prazo, e a agenda leva todas as que têm data', () => {
    for (const [frente] of FRENTES_DO_MERCADO) {
      const tarefas = tarefasDe(frente);
      expect(tarefas).toHaveLength(COLABORADOR[frente].reduce((s, a) => s + a.tarefas.length, 0));
      expect(tarefas).toEqual(porPrazo(tarefas));
      const agenda = agendaDe(frente, tarefas);
      expect(agenda.map((c) => c.data)).toEqual(tarefas.flatMap((t) => t.quando ?? []));
      expect(new Set(agenda.map((c) => c.id)).size).toBe(agenda.length);
    }
  });
});

describe('Autônomo', () => {
  it('as linhas do mês somam a sobra, nos quatro caminhos, hoje e em março', () => {
    for (const comissao of [500, 3000, 8000, 21_500, 60_000])
      for (const dentro of [0, 1])
        for (const iss of [2, 5]) {
          const m = { ...MES, comissao, dentro, iss };
          for (const caminho of CAMINHOS) {
            for (const [r, porDentro] of [[hojeDe(m, caminho), false], [compararMes(m)[caminho]!, !!dentro]] as const) expect(somar(linhasDoMes(r, porDentro).map((l) => l.valor)), `${caminho} ${comissao} ${dentro}`).toBeCloseTo(r.sobra, 2);
          }
        }
  });
  it('o Simples passa a pessoa física exatamente no valor que a tela marca', () => {
    for (const dentro of [0, 1]) {
      const m = { ...MES, dentro };
      const v = viradaDoMes(m)!;
      const [antes, depois] = [v - 1, v].map((comissao) => compararMes({ ...m, comissao }));
      expect(antes.simples!.sobra).toBeLessThanOrEqual(antes.pf!.sobra);
      expect(depois.simples!.sobra).toBeGreaterThan(depois.pf!.sobra);
    }
  });
  it('quem não vive de corretagem paga a alíquota do próprio serviço, e só na conta de pessoa física', () => {
    const [corretagem, comum, conselho] = [0, 1, 2].map((servico) => compararMes({ ...MES, servico }).pf!);
    expect([corretagem, comum, conselho].map((r) => r.ibs_cbs)).toEqual([672.6, 798, 558.6]);
    // Somado, o tributo só passa pela conta. O que sobra é o mesmo nos três.
    expect(new Set([corretagem, comum, conselho].map((r) => r.sobra)).size).toBe(1);
    for (const [como] of CAMINHOS.entries()) expect(servicoDe({ ...MES, como, servico: 1 })).toBe(como ? 'corretagem' : 'comum');
    for (const p of CONTEUDO.perfis) {
      expect(DEPOIS_DO_PERFIL[p.id].length, p.id).toBeGreaterThan(1);
      expect(servicoDe({ ...MES, ...CONTA_DO_PERFIL[p.id] }), p.id).toBe(p.id === 'prestador' ? 'comum' : 'corretagem');
    }
  });
  it('a queda do Simples em 2027 é o INSS do salário mínimo, e não a reforma', () => {
    for (const comissao of [3000, 8000, 40_000]) {
      const m = { ...MES, comissao, como: 1 };
      expect(r2(hojeDe(m, 'simples').sobra - compararMes(m).simples!.sobra)).toBe(altaDoInss(m, 'simples'));
    }
    expect(altaDoInss({ ...MES, retirada: 5000 }, 'simples')).toBe(0);
    expect(altaDoInss(MES, 'pf')).toBe(0);
  });
  it('a agenda do perfil leva todo prazo com data', () => {
    for (const p of CONTEUDO.perfis) expect(agendaDoPerfil(p).map((c) => c.data)).toEqual(p.fazer.flatMap((t) => t.quando ?? []));
  });
});

describe('Perguntas', () => {
  it('procura sem acento, em qualquer ordem, na pergunta, na resposta e no nome da área', () => {
    const [d] = DUVIDAS;
    const palavras = d.pergunta.replace(/[?,.]/g, '').split(' ').filter((p) => p.length > 4).slice(0, 2).reverse().join(' ');
    expect(filtrar(DUVIDAS, palavras.toUpperCase())).toContain(d);
    expect(filtrar(DUVIDAS, 'xyzw')).toEqual([]);
    expect(filtrar(DUVIDAS, '')).toHaveLength(DUVIDAS.length);
  });
  it('com um público escolhido, ficam as dele e as que servem a todos', () => {
    const lista = filtrar([...GERAIS, ...DUVIDAS], '', 'autonomo');
    expect(lista).toHaveLength(GERAIS.length + CONTEUDO.perguntas.length);
  });
});

describe('tipografia', () => {
  it('segura código, valor, lei e data na mesma linha, e devolve o texto puro na cópia', () => {
    const texto = 'O D-1121 de R$ 100 segue a LC 214, art. 233, até 15 de março, em 30 dias.';
    const preso = semQuebra(texto);
    expect(preso).toBe('O D\u2060-\u20601121 de R$\u00a0100 segue a LC\u00a0214, art.\u00a0233, até 15\u00a0de\u00a0março, em 30\u00a0dias.');
    expect(textoPuro(preso)).toBe(texto);
    expect(semQuebra(preso)).toBe(preso);
  });
  it('endereço de site fica como está', () => {
    expect(arrumar({ url: 'https://x.gov.br/LC 214', texto: ['LC 214'] })).toEqual({ url: 'https://x.gov.br/LC 214', texto: ['LC\u00a0214'] });
  });
});
