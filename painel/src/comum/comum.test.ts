import contas from '@regras/contas.json';
import { describe, expect, it } from 'vitest';
import { calcularResseguradora, calcularSeguradora } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { calcularCorretor, type Regime } from '../motor/corretor';
import { ajustar, controlesDe, motivosDaMudanca, podeTrocarCliente } from './ajustes';
import { FUNDAMENTOS, NORMAS, normasDe } from './catalogos';
import { contratoPara, creditoDaCompra, creditoDaCorretagem, FATIA_DO_DAS, PERFIS } from './credito';
import { demonstrar } from './contabil';
import { apuracaoPorTributo, CENARIO_DO_MES, CODIGOS, diaDoMesSeguinte, EVENTOS, EXEMPLOS_DO_MANUAL, fatosNasDuas, linhasDaBase, mesCom, MESES, PLANO_DA_DERE } from './dere';
import { diasAte, escreverNumero, lerNumero, reais, taxa } from './formato';
import { ehCapital, issPorAno, MUNICIPIOS, municipioDe, procurar } from './iss';
import { HISTORIA, NOTICIAS } from './noticias';
import { marcarTermos, TERMOS } from './termos';
import { buscar } from './busca';
import { escreverCenario, lerCenario } from './cenario';
import { textoCsv, textoIcs } from './levar';
import { avaliar, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, type Passo } from './passos';
import { abasDe, escreverEndereco, lerEndereco, LINKS, VISOES } from './rotas';
import { escolher, etapasDoCorretor, FRENTES, mesDaResseguradora, mesDaSeguradora, produtosDe, produtosDoCorretor, vidaDe, vidaDoCorretor } from './vidas';

describe('demonstrações tiradas dos lançamentos', () => {
  it.each(['simples', 'hibrido', 'presumido', 'real'] as Regime[])('ativo igual a passivo mais resultado, %s', (regime) => {
    for (const ano of [2026, 2027, 2033]) {
      const x = calcularCorretor({ comissao: 12345.67, regime, ano, credito_compras: 321.09, credito_pis_cofins: 45.6 })!;
      const d = demonstrar(x.lancamentos, contas.corretor);
      expect(d.totalAtivo).toBeCloseTo(d.totalPassivo, 2);
    }
  });
  it('o diário de cada mês da companhia fecha, e o balancete dele também', () => {
    for (const { mes } of MESES) {
      const { lancamentos, balancete } = mesCom(mes);
      const somar = (partidas: [string, number][]) => r2(partidas.reduce((s, [, v]) => s + v, 0));
      for (const l of lancamentos) {
        expect(somar(l.debitos), `${mes} ${l.evento}`).toBe(somar(l.creditos));
        for (const [conta] of [...l.debitos, ...l.creditos]) expect(PLANO_DA_DERE[conta], conta).toBeDefined();
      }
      expect(r2(balancete.reduce((s, x) => s + x.saldo_final, 0)), mes).toBe(0);
    }
  });
});

describe('vida dos contratos', () => {
  const vida = (frente: (typeof FRENTES)[number], id: string) => vidaDe(frente, escolher(produtosDe(frente), id));

  it('o que a página afirma sobre cada produto é o que o motor calcula', () => {
    // Com o mesmo prêmio, o tributo da companhia sobe. A exceção é o agrícola, em que a seca faz a indenização passar do prêmio.
    for (const { id } of produtosDe('seguradora')) {
      const x = vida('seguradora', id);
      if (id === 'agricola') expect([x.base < 0, x.diferenca < 0]).toEqual([true, true]);
      else expect(x.diferenca, id).toBeGreaterThan(0);
    }
    // No resseguro a alíquota é zero, e nenhum contrato piora.
    for (const p of produtosDe('resseguradora')) expect([vidaDe('resseguradora', p).novo, vidaDe('resseguradora', p).diferenca <= 0], p.id).toEqual([0, true]);
  });
  it('contrato em um ano só dá o mesmo resultado na vida e na apuração do mês', () => {
    for (const p of produtosDe('seguradora')) {
      const e = { ...p, etapas: p.etapas.map((x) => ({ ...x, ano: 2027 })) };
      const v = vidaDe('seguradora', e);
      if (v.base < 0) continue;
      const m = calcularSeguradora(mesDaSeguradora(p));
      // Cada etapa arredonda os próprios centavos, e o mês arredonda uma vez.
      expect(Math.abs(m.sem_credito.base_cbs + m.com_credito.base_cbs - v.base), p.id).toBeLessThan(0.05);
      expect(Math.abs(m.tributo - v.novo), p.id).toBeLessThan(0.05);
      expect(Math.abs(m.hoje.tributo - v.hoje), p.id).toBeLessThan(0.05);
    }
    for (const p of produtosDe('resseguradora')) {
      const m = calcularResseguradora(mesDaResseguradora(p));
      const v = vidaDe('resseguradora', p);
      expect([m.hoje, m.importacao_hoje, m.saldo_credor], p.id).toEqual([v.hoje, v.importacao, v.credito]);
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
        const paga = p.etapas.flatMap((e) => e.movimentos).reduce((s, [c, v]) => s + (c === 'comissao' ? v : c === 'estorno_comissao' ? -v : 0), 0);
        expect(x.comissao, p.id).toBeCloseTo(paga, 2);
        expect(x.etapas).toHaveLength(etapasDoCorretor(p).length);
      }
  });
});

describe('contrato que a pessoa ajusta', () => {
  const todos = FRENTES.flatMap((f) => produtosDe(f).map((p) => [f, p] as const));

  it('sem mudança, é o próprio exemplo, e todo controle abre dentro da régua', () => {
    for (const [frente, p] of todos) {
      const controles = controlesDe(frente, p);
      expect(controles.length, p.id).toBeGreaterThan(0);
      expect(controles.length, p.id).toBeLessThanOrEqual(4);
      expect(ajustar(frente, p, Object.fromEntries(controles.map((c) => [c.id, c.inicial])))).toBe(p);
      for (const c of controles) {
        expect(c.inicial, `${p.id}, ${c.id}`).toBeGreaterThan(0);
        expect(c.inicial, `${p.id}, ${c.id}`).toBeLessThanOrEqual(c.max);
      }
    }
  });
  it('dobrar tudo dobra o tributo', () => {
    for (const [frente, p] of todos) {
      const emDobro = Object.fromEntries(controlesDe(frente, p).map((c) => [c.id, c.id === 'comissao' || c.id === 'carregamento' ? c.inicial : c.inicial * 2]));
      // A compra do seguro não tem controle, então o crédito dela fica igual.
      const [a, b] = [vidaDe(frente, p), vidaDe(frente, ajustar(frente, p, emDobro))];
      expect(Math.abs(b.novo - 2 * a.novo), p.id).toBeLessThan(0.2);
      expect(Math.abs(b.hoje - 2 * a.hoje), p.id).toBeLessThan(0.2);
    }
  });
  it('comissão de 30% no automóvel de R$ 3.200 dá R$ 960 e reduz a margem estimada em dez pontos', () => {
    const p = ajustar('seguradora', escolher(produtosDe('seguradora'), 'automovel'), { comissao: 30 });
    expect(p.etapas.flatMap((e) => e.movimentos).find(([c]) => c === 'comissao')).toEqual(['comissao', 960]);
    expect(p.margem_estimada).toBe(0.16);
  });
  it('segurado que passa a tomar crédito recupera o tributo, e a indenização deixa de reduzir a base', () => {
    for (const p of produtosDe('seguradora').filter((x) => podeTrocarCliente('seguradora', x) && x.perfil === 'sem_credito')) {
      const x = vidaDe('seguradora', ajustar('seguradora', p, {}, 'com_credito'));
      expect(x.novo, p.id).toBeGreaterThan(vidaDe('seguradora', p).novo);
      expect(x.credito_do_cliente, p.id).toBeCloseTo(x.novo, 2);
    }
  });
  it('zerar qualquer controle não quebra a conta', () => {
    for (const [frente, p] of todos)
      for (const c of controlesDe(frente, p)) {
        const x = vidaDe(frente, ajustar(frente, p, { [c.id]: 0 }));
        expect([x.hoje, x.liquido, x.estimado].every(Number.isFinite), `${p.id}, ${c.id}`).toBe(true);
      }
  });
  it('os motivos somados levam do tributo de hoje ao novo', () => {
    for (const [frente, p] of todos) {
      const x = vidaDe(frente, p);
      const { motivos } = motivosDaMudanca(frente, p.perfil, x);
      expect(motivos.reduce((s, m) => s + m.valor, 0), p.id).toBeCloseTo(x.diferenca, 2);
    }
  });
});

describe('a DeRE de cada mês', () => {
  const cenarios = [{}, { ganho: 0 }, { recebido: 30 }, { pago: 200 }, { comissao: 0 }, { credita: 0 }, { credita: 80, recebido: 150 }];
  const todos = MESES.flatMap(({ mes }) => cenarios.map((c) => [mes, c, mesCom(mes, { ...CENARIO_DO_MES, ...c })] as const));

  it('os fatos do mês somam a base de PIS e Cofins de um lado e a das duas bases da DeRE do outro', () => {
    for (const [mes, c, m] of todos) {
      const fatos = fatosNasDuas(m);
      const somar = (lado: 'hoje' | 'nova') => r2(fatos.reduce((s, f) => s + (f[lado] ?? 0), 0));
      const onde = `${mes} ${JSON.stringify(c)}`;
      // Mês em que as exclusões passam do prêmio ganho não paga PIS e Cofins.
      expect(Math.max(0, somar('hoje')), onde).toBeCloseTo(m.hoje.base, 2);
      expect(somar('nova'), onde).toBeCloseTo(m.sem.margem + m.com.margem, 2);
    }
  });
  it('os códigos de cada base somam a base, e só entra código que forma base', () => {
    for (const [mes, c, m] of todos)
      for (const g of ['sem', 'com'] as const) {
        const linhas = linhasDaBase(m, g);
        expect(r2(linhas.reduce((s, l) => s + l.valor, 0) + m[g].aplicacoes), `${mes} ${g} ${JSON.stringify(c)}`).toBeCloseTo(m[g].margem, 2);
        for (const l of linhas) expect(['soma', 'reduz', 'transicao'], l.codTrib).toContain(CODIGOS[l.codTrib].efeito);
      }
  });
  it('a guia fecha por tributo, e o crédito de um não paga o outro', () => {
    for (const [mes, , m] of todos) {
      const [cbs, ibs, total] = apuracaoPorTributo(m);
      expect([total.a_pagar, total.credito], mes).toEqual([m.apuracao.a_recolher, m.apuracao.credito_usado]);
      expect(r2(total.sem + total.com), mes).toBe(m.apuracao.tributo);
      for (const l of [cbs, ibs]) expect(l.a_pagar, `${mes} ${l.nome}`).toBeGreaterThanOrEqual(0);
    }
  });
  it('base negativa espera na própria base e não reduz a outra', () => {
    const [novembro, dezembro] = ['2027-11', '2027-12'].map((mes) => mesCom(mes));
    expect(novembro.sem.base_cbs).toBeLessThan(0);
    expect(novembro.apuracao.tributo).toBe(novembro.com.tributo);
    expect(dezembro.sem.usada_cbs).toBe(-novembro.sem.base_cbs);
    expect(dezembro.com.usada_cbs).toBe(0);
  });
  it('o prêmio que ainda não foi ganho muda só hoje, e o que ainda não entrou muda só a regra nova', () => {
    const [exemplo, ganho, recebido] = [{}, { ganho: 50 }, { recebido: 50 }].map((c) => mesCom('2027-06', { ...CENARIO_DO_MES, ...c }));
    expect(ganho.hoje.tributo).toBeLessThan(exemplo.hoje.tributo);
    expect(ganho.apuracao.a_recolher).toBe(exemplo.apuracao.a_recolher);
    expect(recebido.hoje.tributo).toBe(exemplo.hoje.tributo);
    expect(recebido.apuracao.a_recolher).toBeLessThan(exemplo.apuracao.a_recolher);
  });
  it('dá o mesmo valor que os exemplos resolvidos no manual', () => {
    // Só a divisão entre CBS e IBS difere, porque o Ato Conjunto 29 saiu depois do manual.
    for (const x of EXEMPLOS_DO_MANUAL) expect(r2(x.aqui - x.manual), x.nome).toBe(x.diferenca ? 0.02 : 0);
  });
  it('os prazos caem no mês seguinte, e o ano vira depois de dezembro', () => {
    expect([diaDoMesSeguinte('2027-03', 15), diaDoMesSeguinte('2027-12', 6)]).toEqual(['15/04/2027', '06/01/2028']);
    expect(MESES.map((m) => m.curto).join(' ')).toBe('mar abr mai jun jul ago set out nov dez jan fev');
    expect(EVENTOS).toHaveLength(9);
  });
});

describe('palavras do setor', () => {
  it('marca cada palavra uma vez, sem mudar o texto e sem confundir sigla com palavra comum', () => {
    const texto = 'A base das notas é a base do DAS. O salvado reduz a base negativa.';
    const partes = marcarTermos(texto);
    expect(partes.map((p) => (typeof p === 'string' ? p : p.escrito)).join('')).toBe(texto);
    expect(partes.flatMap((p) => (typeof p === 'string' ? [] : p.termo.id))).toEqual(['base', 'das', 'salvado', 'base-negativa']);
  });
  it('base legal é o fundamento, e não a base do tributo', () => {
    expect(marcarTermos('Ver a base legal desta conta.')).toEqual(['Ver a base legal desta conta.']);
  });
  it('toda norma citada em uma palavra existe', () => {
    for (const t of TERMOS) expect(NORMAS.map((n) => n.id), t.id).toEqual(expect.arrayContaining(t.normas));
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
  it('cada passo da Visão geral cita publicações, normas, regras e uma tela que existem', () => {
    const noticias = NOTICIAS.itens.map((n) => n.id);
    for (const c of HISTORIA) {
      expect(NORMAS.map((n) => n.id), c.titulo).toEqual(expect.arrayContaining(c.normas));
      expect(FUNDAMENTOS.map((f) => f.id), c.titulo).toEqual(expect.arrayContaining(c.regras));
      expect(noticias, c.titulo).toEqual(expect.arrayContaining(c.noticias));
      expect(escreverEndereco(lerEndereco(c.tela))).toBe(`#${c.tela}`);
    }
  });
  it('a ligação entre contratos leva ao contrato certo', () => {
    for (const p of FRENTES.flatMap(produtosDe).filter((x) => x.liga)) {
      const { visao, aba, item } = lerEndereco(p.liga!.tela);
      expect(visao, p.id).toBe('contratos');
      expect(produtosDe(aba === 'seguro' ? 'seguradora' : 'resseguradora').map((x) => x.id), p.id).toContain(item);
    }
  });
});

describe('quem toma crédito', () => {
  // Feito à mão: 1.000 de prêmio menos 200 de comissão são 800. Sem o tributo de dentro, 800 ÷ 1,1085 = 721,70. CBS 77,55 e IBS 0,38 + 0,38 dão 78,31.
  // Comissão de 200 sem ISS de 5% é 190. Na nota, CBS 16,66 e IBS 0,08 + 0,08 dão 16,82.
  it('a empresa recupera o tributo do prêmio e o da corretagem', () => {
    const x = contratoPara(true, { premio: 1000, comissao: 200 });
    expect(x).toMatchObject({ margem: 800, base: 721.7, tributo: 78.31, corretagem: 16.82, volta: 95.13 });
    // Hoje, sem indenização, PIS e Cofins incidem sobre o prêmio inteiro: 4,65% de 1.000.
    expect(x.hoje.tributo).toBe(46.5);
  });
  // 1.000 menos 200 e menos 500 de indenização são 300. 300 ÷ 1,1085 = 270,64. CBS 29,08 e IBS 0,14 + 0,14 dão 29,36. Hoje são 1.000 menos 100 de resseguro e 500: 400 a 4,65%.
  it('a pessoa física não recupera nada, e a indenização dela reduz a base', () => {
    const contrato = { premio: 1000, comissao: 200, resseguro: 100, indenizacao: 500 };
    expect(contratoPara(false, contrato)).toMatchObject({ margem: 300, base: 270.64, tributo: 29.36, volta: 0, hoje: { base: 400, tributo: 18.6 } });
    expect(contratoPara(true, contrato)).toMatchObject({ tributo: 78.31, hoje: { base: 400, tributo: 18.6 } });
  });
  it('fornecedor no DAS passa só a fatia de IBS e CBS da guia', () => {
    expect(FATIA_DO_DAS).toBeGreaterThan(0);
    expect(creditoDaCorretagem(200, 'simples')).toBeCloseTo(200 * FATIA_DO_DAS, 2);
    expect(creditoDaCorretagem(200, 'simples')).toBeLessThan(creditoDaCorretagem(200, 'regular'));
    expect(creditoDaCompra(1105, 'regular')).toBeCloseTo(105, 2);
    expect(creditoDaCorretagem(0, 'regular')).toBe(0);
  });
  it('cada tela citada em um perfil existe', () => {
    for (const p of PERFIS) if (p.tela) expect(escreverEndereco(lerEndereco(p.tela))).toBe(`#${p.tela}`);
  });
});

describe('ISS por município', () => {
  it('acha sem acento, põe a capital na frente e filtra por estado', () => {
    expect(procurar('sao paulo', '', 'todas')[0]).toMatchObject({ id: 'sp-sao-paulo', aliquota: 2 });
    expect(procurar('', '', 'todas').slice(0, 27).every(ehCapital)).toBe(true);
    expect(procurar('', 'AC', 'todas').every((m) => m.uf === 'AC')).toBe(true);
    expect(procurar('xyz', '', 'todas')).toEqual([]);
  });
  it('toda capital tem alíquota, e cada município tem um endereço só', () => {
    const capitais = MUNICIPIOS.filter(ehCapital);
    expect(capitais).toHaveLength(27);
    expect(capitais.filter((m) => m.aliquota === null)).toEqual([]);
    expect(new Set(MUNICIPIOS.map((m) => m.id)).size).toBe(MUNICIPIOS.length);
    expect(municipioDe('rj-rio-de-janeiro')?.aliquota).toBe(5);
  });
  // 5% cai 10%, 20%, 30% e 40%: 4,5, 4, 3,5 e 3. Em 2033 acaba.
  it('cai de 2029 a 2032 e acaba em 2033', () => {
    expect(issPorAno(0.05).map((x) => Math.round(x.aliquota * 1e4) / 100)).toEqual([5, 5, 4.5, 4, 3.5, 3, 0]);
    expect(issPorAno(0.025)[2].aliquota).toBeCloseTo(0.0225, 6);
  });
});

describe('endereços', () => {
  it('abre a primeira aba quando o endereço não existe', () => {
    expect(lerEndereco('')).toEqual({ visao: 'newsletter', aba: 'edicao' });
    expect(lerEndereco('#nada/nota')).toEqual({ visao: 'newsletter', aba: 'edicao' });
    expect(lerEndereco('#contratos/xyz/automovel')).toEqual({ visao: 'contratos', aba: 'seguro' });
  });
  it('link da versão anterior leva à tela que ficou no lugar', () => {
    const casos: Record<string, string> = {
      '#seguradora': '#contratos/seguro',
      '#seguradora/vida/automovel': '#contratos/seguro/automovel',
      '#seguradora/companhia': '#executivo/impacto/seguradora',
      '#seguradora/calcular/automovel': '#contratos/calcular/seguradora.automovel',
      '#resseguradora/vida/quota-parte': '#contratos/resseguro/quota-parte',
      '#corretor/vida': '#contratos/corretagem',
      '#corretor/nota': '#autonomo/nota',
      '#corretor/calcular/iss-2.5': '#contratos/calcular/corretora.iss-2.5',
      '#newsletter/normas/lc-214': '#newsletter/normas/lc-214',
      '#geral/iss/3550308': '#geral/iss/3550308',
      '#dere/mes/2027-11': '#dere/mes/2027-11',
    };
    for (const [antigo, novo] of Object.entries(casos)) expect(escreverEndereco(lerEndereco(antigo)), antigo).toBe(novo);
  });
  it('o cenário no fim do link não atrapalha a leitura da tela', () => {
    expect(lerEndereco('#executivo/impacto/seguradora?pj=40&ano=2030')).toEqual({ visao: 'executivo', aba: 'impacto', item: 'seguradora' });
  });
  it('ida e volta sem perda, com e sem item', () => {
    for (const { id } of VISOES) {
      const abas = abasDe(id).map(([a]) => a);
      expect(new Set(abas).size).toBe(abas.length);
      for (const aba of abas) for (const e of [{ visao: id, aba }, { visao: id, aba, item: 'automovel' }]) expect(lerEndereco(escreverEndereco(e))).toEqual(e);
    }
  });
  it('o apontamento leva a tela de onde partiu', () => {
    const url = new URL(LINKS.apontar({ visao: 'contratos', aba: 'seguro', item: 'automovel' }));
    expect(url.searchParams.get('onde')).toBe('contratos/seguro/automovel');
  });
});

describe('números escritos e digitados', () => {
  it('lê o valor com ponto, vírgula, os dois ou o cifrão', () => {
    for (const [texto, valor] of [['1.234,56', 1234.56], ['1234,56', 1234.56], ['1234.56', 1234.56], ['1.234', 1234], ['12.345.678', 12_345_678], ['R$ 8.000', 8000], ['0,5', 0.5], ['', 0], ['abc', 0]] as const) expect(lerNumero(texto), texto).toBe(valor);
  });
  it('o que o campo escreve, ele lê de volta', () => {
    for (const x of [0, 0.5, 8000, 1234.56, 12_345_678.9]) expect(lerNumero(escreverNumero(x))).toBe(x);
  });
  it('alíquota sai só com as casas que tem, e o sinal vem antes do cifrão', () => {
    expect([0.05, 0.025, 0.1085, 0].map(taxa)).toEqual(['5%', '2,5%', '10,85%', '0%']);
    expect([reais(-1234.5), reais(-0.001), reais(1000, 0)]).toEqual(['−\u00a0R$\u00a01.234,50', 'R$\u00a00,00', 'R$\u00a01.000']);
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
      const folga = p.formato === 'pct' ? 1e-6 : (p.folga ?? 0.01) + 1e-7;
      expect(Math.abs(avaliar(p) - p.resultado), `${p.titulo}: ${avaliar(p)} e ${p.resultado}`).toBeLessThanOrEqual(folga);
    }
  };
  const ultimo = (passos: Passo[], regra: Passo['regra']) => passos.filter((p) => p.regra === regra).at(-1)!.resultado;

  it('seguro, em todos os produtos e anos', () => {
    for (const p of produtosDe('seguradora'))
      for (const ano of [2027, 2029, 2033])
        for (const mudanca of [{}, { base_negativa_anterior: 1234.56, parte_com_credito: 0.35 }, { aumento_ppng: 300, restituicoes: 50 }, { aumento_ppng: -300, premios_emitidos: 0 }]) {
          const e = { ...mesDaSeguradora(p), cosseguro_cedido: 100, fracao_regular: 0.73, ano, ...mudanca };
          const passos = passosDaSeguradora(e);
          const x = calcularSeguradora(e);
          conferir(passos);
          expect([ultimo(passos, 'nova'), ultimo(passos, 'hoje')], `${p.id} ${JSON.stringify(mudanca)}`).toEqual([x.a_recolher, x.hoje.tributo]);
        }
  });
  it('resseguro, em todos os exemplos', () => {
    for (const p of produtosDe('resseguradora')) conferir(passosDaResseguradora({ ...mesDaResseguradora(p), fracao_regular: 0.8 }));
  });
  it('corretor, em todos os regimes, faixas e modos', () => {
    for (const regime of ['simples', 'hibrido', 'presumido', 'real', 'pf'] as Regime[])
      for (const comissao of [1000, 10_000, 47_123.45, 120_000, 390_000])
        for (const modo of ['fora', 'dentro'] as const)
          for (const ano of [2027, 2029, 2033]) {
            for (const [credito_compras, estorno] of [[0, 0], [87.65, 0], [87.65, 333.33]]) {
              const e = { comissao, regime, ano, modo, aliquota_iss: 0.05, credito_compras, credito_pis_cofins: credito_compras / 2, estorno };
              const passos = passosDoCorretor(e);
              conferir(passos);
              const onde = `${regime} ${comissao} ${modo} ${ano} ${credito_compras} ${estorno}`;
              expect(ultimo(passos, 'nova'), onde).toBe(calcularCorretor(e)!.liquido);
              expect(ultimo(passos, 'hoje'), onde).toBe(calcularCorretor({ ...e, ano: 2026 })!.liquido);
            }
          }
  });
});

describe('cenário no endereço', () => {
  const padrao = { pj: 35, ano: 2027 };
  const limites = { pj: [0, 100], ano: [2027, 2033, 1] } as const;
  it('escreve só o que mudou e lê de volta', () => {
    expect(escreverCenario(padrao, padrao)).toBe('');
    const novo = { pj: 40, ano: 2027 };
    expect(escreverCenario(novo, padrao)).toBe('?pj=40');
    expect(lerCenario('#executivo/impacto?pj=40', padrao, limites)).toEqual(novo);
  });
  it('ignora chave estranha, texto e valor fora do limite', () => {
    expect(lerCenario('#x?pj=900&ano=abc&outro=1', padrao, limites)).toEqual({ pj: 100, ano: 2027 });
    // Ano e opção de lista só existem inteiros. O resto aceita centavos.
    expect(lerCenario('#x?pj=40.5&ano=2029.6', padrao, limites)).toEqual({ pj: 40.5, ano: 2030 });
    expect(lerCenario('#x?ano=2033.9', padrao, limites).ano).toBe(2033);
  });
});

describe('planilha', () => {
  it('usa vírgula decimal, separa por ponto e vírgula e protege texto que parece fórmula', () => {
    expect(textoCsv([['Conta', 'Valor'], ['=SOMA(A1)', 10.5], ['a;b', -3]])).toBe('\uFEFFConta;Valor\r\n\'=SOMA(A1);10,5\r\n"a;b";-3');
  });
});

describe('agenda', () => {
  const arquivo = textoIcs([{ id: 'x', data: '2027-02-28', titulo: 'Prazo: rever preço, tarifa e contrato', texto: `Linha 1\nLinha 2; ${'comissão '.repeat(20)}` }], new Date('2026-12-27T10:00:00Z'));

  it('o compromisso ocupa o dia inteiro e avisa uma semana antes', () => {
    expect(arquivo).toContain('DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301');
    expect(arquivo).toContain('TRIGGER:-P7D');
    expect(arquivo).toContain('SUMMARY:Prazo: rever preço\\, tarifa e contrato');
  });
  it('nenhuma linha passa de 75 bytes, e o texto se remonta sem perda', () => {
    for (const linha of arquivo.split('\r\n')) expect(new TextEncoder().encode(linha).length).toBeLessThanOrEqual(75);
    expect(arquivo.replaceAll('\r\n ', '')).toContain(`DESCRIPTION:Linha 1\\nLinha 2\\; ${'comissão '.repeat(20)}`);
  });
});

describe('busca', () => {
  it('acha tela, contrato, norma e palavra, sem acento e em qualquer ordem', () => {
    expect(buscar('automovel')[0].tela).toEqual({ visao: 'contratos', aba: 'seguro', item: 'automovel' });
    expect(buscar('credito toma').some((a) => a.titulo === 'Quem toma crédito')).toBe(true);
    expect(buscar('lc 214').some((a) => a.tipo === 'Norma')).toBe(true);
    expect(buscar('xyzw')).toEqual([]);
  });
  it('todo achado leva a uma tela que existe', () => {
    for (const { tela, titulo } of buscar('e', 9999)) expect(lerEndereco(escreverEndereco(tela)), titulo).toEqual(tela);
  });
});
