// Escreve docs/METODOLOGIA.md a partir das mesmas funções que a página usa.
// Para atualizar o arquivo depois de mudar uma regra: npm --prefix painel run metodologia
import { fundamento, GRAUS } from '../comum/catalogos';
import { NOMES_REGIME } from '../comum/comissao';
import { companhiaCom, CLIENTES_INICIAIS, NOMES_GRUPO, PREMISSAS, repasseCom } from '../comum/companhia';
import { compararMes, hojeDe, linhasDoMes, MES, NOMES_CAMINHO, viradaDoMes } from '../comum/mes';
import { escrever, fimDosParenteses, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, REGRAS, type Passo } from '../comum/passos';
import { textoPuro } from '../comum/tipografia';
import { escolher, mesDaResseguradora, mesDaSeguradora, produtosDe, vidaDe, type Produto } from '../comum/vidas';
import { AUTONOMO, CAMINHOS } from '../motor/autonomo';
import { calcularNota, type MesDaCorretagem } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaDoServico, aliquotaFinanceira, ANOS, fracaoIss, seis } from '../motor/regras';
import { MOVIMENTOS } from '../motor/vida';

const pct = (x: number) => escrever(x, 'pct');
const tabela = (colunas: string[], linhas: string[][]) => [colunas, colunas.map(() => '---'), ...linhas].map((l) => `| ${l.join(' | ')} |`).join('\n');
const fontesDe = (id: string) => {
  const { fontes, grau } = fundamento(id);
  return `<sub>${GRAUS[grau].rotulo}${fontes.length ? `: ${fontes.map((f) => `[${f.nome}](${f.url})`).join(', ')}` : ''}</sub>`;
};

function emTexto(p: Passo, i: number): string {
  const fim = fimDosParenteses(p.termos);
  const conta = p.termos.map((t, j) => `${fim > 0 && j === 0 ? '(' : ''}${j > 0 || t.sinal === '−' ? `${t.sinal} ` : ''}${escrever(t.valor, t.formato)} (${t.nome})${j === fim ? ')' : ''}`).join(' ');
  return [`${i + 1}. **${p.titulo}.** ${p.explica}`, '', `   ${conta} = **${escrever(p.resultado, p.formato)}**`, '', `   ${fontesDe(p.fundamento)}`].join('\n');
}

function exemplo(titulo: string, contexto: string, passos: Passo[]): string {
  const lados = REGRAS.map(([regra, nome]) => {
    const lista = passos.filter((p) => p.regra === regra);
    return lista.length ? `**${nome}**\n\n${lista.map(emTexto).join('\n\n')}` : '';
  });
  return [`### ${titulo}`, contexto, ...lados.filter(Boolean)].join('\n\n');
}

/** A vida inteira de um contrato, etapa por etapa. */
function vida(p: Produto): string {
  const x = vidaDe('seguradora', p);
  const linhas = p.etapas.flatMap((e, i) =>
    x.etapas[i].movimentos.map((m) => [e.quando, MOVIMENTOS.seguradora.movimentos[m.classe].nome, escrever(m.valor), escrever(m.pis_cofins + m.iof), escrever(m.novo - m.credito)]),
  );
  return [`### ${p.nome}, do início ao fim`, `${p.quem}. ${p.licao}`, tabela(['Quando', 'Movimento', 'Valor', 'Efeito hoje', 'Efeito na regra nova'], [...linhas, ['**Fim**', '**Vida inteira**', '', `**${escrever(x.hoje)}**`, `**${escrever(x.liquido)}**`]])].join('\n\n');
}

function corretagem(titulo: string, contexto: string, e: Partial<MesDaCorretagem>): string {
  return exemplo(titulo, contexto, passosDoCorretor({ comissao: 10_000, regime: 'presumido', ano: 2027, aliquota_iss: 0.05, modo: 'fora', credito_compras: 0, credito_pis_cofins: 0, estorno: 0, ...e }));
}

/** Uma nota de comissão, tributo por tributo. */
function nota(): string {
  const n = calcularNota({ comissao: 1000, regime: 'presumido' });
  const a = aliquotaFinanceira(2027);
  return [
    '### Uma nota de comissão',
    'Comissão de R$ 1.000,00, com ISS de 5%, fora do Simples. A nota arredonda cada tributo em separado.',
    tabela(['Campo', 'Conta', 'Valor'], [
      ['ISS', '1.000,00 × 5%', escrever(n.iss)],
      ['Base de CBS e IBS', '1.000,00 − 50,00', escrever(n.base)],
      ['CBS', `950,00 × ${pct(seis(aliquotaCorretagem(2027) - a.ibs!))}`, escrever(n.cbs)],
      ['IBS', `950,00 × ${pct(a.ibs!)}`, escrever(n.ibs)],
      ['**Total com o tributo somado**', '', `**${escrever(n.total)}**`],
    ]),
    fontesDe('aliquota-da-corretagem'),
  ].join('\n\n');
}

/** O mesmo mês nos quatro caminhos de quem vive de comissão. */
function autonomo(): string {
  const mes = compararMes(MES);
  const { inss, irpf, presumido: p, lucro } = AUTONOMO;
  const linhas = CAMINHOS.map((c) => {
    const x = mes[c]!;
    const valor = Object.fromEntries(linhasDoMes(x, false).map((l) => [l.id, l.valor]));
    return [NOMES_CAMINHO[c], ...['iss', 'guia', 'inss', 'ir', 'contador'].map((k) => escrever(valor[k] || 0)), `**${escrever(x.sobra)}**`, escrever(hojeDe(MES, c).sobra)];
  });
  return [
    '### Pessoa física ou empresa',
    `Comissão de ${escrever(MES.comissao)} no mês, ISS de ${MES.iss}%, contador de ${escrever(MES.contador)} e pró-labore de um salário mínimo. A companhia soma o IBS e a CBS à comissão, então eles entram e saem.`,
    tabela(['Caminho', 'ISS', 'DAS', 'INSS', 'IR e contribuição social', 'Contador', 'Sobra em março', 'Sobra hoje'], linhas),
    `- **Pessoa física.** INSS de ${pct(inss.pessoa)} até o teto de ${escrever(inss.teto)}. O IR é o que a companhia desconta no mês: ela tira da comissão o INSS ou o desconto simplificado de ${escrever(irpf.desconto_simplificado)}, o que for maior, e depois aplica a redução que zera o imposto de quem recebe até ${escrever(irpf.reducao.ate)}. O ISS só entra na declaração do ano, pelo livro-caixa. Neste mês, ele faria voltar ${escrever(mes.pf!.ir_que_volta)}, que ficam fora da comparação.`,
    `- **Empresa.** INSS de ${pct(inss.pessoa)} e IR só sobre o pró-labore. No lucro presumido entram ${pct(inss.empresa)} de INSS da empresa, ${pct(p.irpj)} de IRPJ e ${pct(p.csll)} de CSLL sobre ${pct(p.presuncao)} da comissão.`,
    `- **Lucro retirado.** Até ${escrever(lucro.isento_ate)} por mês não paga IR. Acima disso, a conta retém ${pct(lucro.retencao)}.`,
    `- **Outro serviço.** Vistoria, regulação e perícia usam a mesma conta com a alíquota geral de ${pct(aliquotaDoServico('comum', 2027)[0])}. Profissão com conselho paga ${pct(aliquotaDoServico('com_conselho', 2027)[0])}. A tela faz essa conta só para pessoa física, porque o anexo do Simples muda com o serviço.`,
    `- **Ponto de troca.** A tela procura, de real em real, a primeira comissão em que o Simples deixa mais que a pessoa física. Neste mês, é ${escrever(viradaDoMes(MES)!)}.`,
    fontesDe('conta-do-autonomo'),
  ].join('\n\n');
}

/** A companhia inteira, por tipo de cliente, e o ganho que pode virar preço. */
function companhia(): string {
  const c = CLIENTES_INICIAIS;
  const { carteira, apuracao: a, hoje, nova } = companhiaCom(c);
  const linhas = carteira.grupos.map((g) => [NOMES_GRUPO[g.grupo][0], ...[g.premio, g.sinistro_dedutivel, g.comissao, g.rendimento, g.base, g.tributo, g.credito_concedido].map((x) => escrever(x))]);
  const repasses = [0, 0.25, 0.5, 1].map((parte) => {
    const r = repasseCom(c, parte);
    return [pct(parte), pct(r.reducao_do_premio), escrever(r.companhia.apuracao.a_recolher), escrever(r.companhia.nova.dre.lucro), escrever(r.ganho_dos_clientes)];
  });
  return [
    '### A companhia inteira, com clientes PF e PJ',
    `Um ano da GCS Seguradora. As contas partem de demonstrações publicadas, e cada uma foi alterada por um fator. A carteira é dividida por fatores: ${pct(c.participacao_pj)} do prêmio vem de PJ, e ${pct(c.pj_com_credito)} desse prêmio é de quem toma crédito. Por real de prêmio, a PJ tem ${escrever(c.indenizacao_pj, 'num')} vez a indenização e ${escrever(c.comissao_pj, 'num')} vez a comissão da PF.`,
    tabela(['Cliente', 'Prêmio', 'Indenização que reduz', 'Comissão', 'Rendimento na base', 'Base', 'IBS e CBS', 'Crédito do cliente'], linhas),
    `Base é prêmio menos indenização que reduz, menos comissão, mais o rendimento. No cliente que toma crédito, nem a indenização nem o rendimento entram, e o tributo volta para ele. A soma das bases é ${escrever(a.base)}, e o tributo do ano é ${escrever(a.tributo)}.`,
    `**Crédito tomado.** Compras de ${escrever(-hoje.dre.compras)} × ${pct(PREMISSAS.fracao_regular)} de fornecedores regulares × 10,5% ÷ 1,105 = **${escrever(a.credito_compras)}**. O tributo do ano fica em ${escrever(a.a_recolher)}, contra ${escrever(a.hoje)} hoje.`,
    `**Lucro.** Saem ${escrever(a.pis_cofins_hoje)} de PIS e Cofins da despesa e entra o crédito das compras. Com IR e contribuição social em ${pct(PREMISSAS.ir_efetivo)}, o lucro vai de ${escrever(hoje.dre.lucro)} para ${escrever(nova.dre.lucro)}.`,
    '### Quanto do ganho vira preço menor',
    'Baixar o prêmio diminui a receita, a comissão e o tributo. O lucro cai em linha reta com o prêmio, então dois pontos da reta bastam para achar o maior desconto que mantém o lucro de hoje. A tela de Impacto usa uma parte dele, de zero a 100%.',
    tabela(['Parte do ganho no preço', 'Desconto no prêmio', 'Tributo do ano', 'Lucro do ano', 'Economia dos clientes'], repasses),
    'A indenização, as despesas e o volume de vendas ficam iguais. É uma conta de limite, e não uma previsão de preço.',
  ].join('\n\n');
}

export function metodologia(): string {
  const auto = escolher(produtosDe('seguradora'), 'automovel');
  const contrato = escolher(produtosDe('resseguradora'), 'quota-parte');
  const { cbs, ibs, total } = ALIQUOTAS.aliquota_geral;
  // Espaço comum no lugar do espaço fixo, para o texto quebrar bem no GitHub.
  return textoPuro(
    [
      '# Metodologia',
      '> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. A conferência falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.',
      'Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, nenhum de empresa real, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Contratos, Calcular um mês*.',
      '## A ideia central',
      [
        '- **Base.** No seguro, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio.',
        '- **Por fora.** O tributo se soma ao preço. Não é receita nem despesa e passa só pelo balanço.',
        '- **Caixa.** Conta o que foi recebido e pago no mês, e não o que foi emitido.',
        '- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.',
        '- **Vida do contrato.** Cada exemplo soma as etapas, da contratação ao encerramento, com a alíquota do ano em que o dinheiro entra ou sai. Etapa que reduz a base aparece com sinal negativo, porque abate o tributo de outros contratos no total do mês.',
      ].join('\n'),
      '## Alíquotas',
      tabela(['Ano', 'Seguro', 'Redução da corretagem', 'Corretagem', 'ISS que resta'], ANOS.map((a) => [String(a), pct(aliquotaFinanceira(a).total), `${escrever(seis((aliquotaFinanceira(a).total - aliquotaCorretagem(a)) * 100), 'num')} p.p.`, pct(aliquotaCorretagem(a)), pct(fracaoIss(a))])),
      `Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão entre CBS e IBS só está definida para 2027 e 2028: ${pct(aliquotaFinanceira(2027).cbs!)} e ${pct(aliquotaFinanceira(2027).ibs!)} no seguro. Compras comuns seguem a alíquota geral de ${pct(total)}, sendo ${pct(cbs)} de CBS e ${pct(ibs)} de IBS.`,
      'Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.',
      '## Seguro e resseguro',
      vida(auto),
      exemplo('O mesmo contrato em um mês só', 'As telas de cálculo apuram um mês. Aqui, a soma do contrato entra inteira em 2027.', passosDaSeguradora(mesDaSeguradora(auto))),
      exemplo(`Resseguro, ${contrato.nome.toLowerCase()}`, `${contrato.quem}. Soma do contrato.`, passosDaResseguradora(mesDaResseguradora(contrato))),
      '## Corretagem',
      nota(),
      corretagem(`Um mês, ${NOMES_REGIME.presumido.toLowerCase()}`, 'Comissão de R$ 10.000,00, com ISS de 5%. A companhia soma o tributo.', {}),
      corretagem('O mesmo mês, com o tributo dentro do total', 'A companhia continua pagando R$ 10.000,00 no total.', { modo: 'dentro' }),
      corretagem('Um mês no Simples, tudo no DAS', 'Comissão de R$ 52.000,00. As companhias descontaram R$ 2.000,00 de apólices canceladas.', { regime: 'simples', comissao: 52_000, estorno: 2000 }),
      autonomo(),
      '## A companhia em um ano',
      companhia(),
      '## Arredondamento',
      'Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02.',
      'A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.',
      '## O que é estimativa',
      [
        '- **Rendimento das reservas.** Valor inventado em cada contrato de exemplo. Na companhia inteira, é uma parte da receita financeira.',
        '- **Companhia inteira.** A divisão dos clientes, a parte de fornecedores regulares, o IR efetivo e a parte do rendimento que vem das reservas são hipóteses. Quem consulta pode mudar os fatores dos clientes.',
        '- **Preço dos contratos.** O prêmio sem tributo é igual nas duas regras. A companhia pode reprecificar, e o exemplo não prevê isso.',
        '- **Tributo cobrado do cliente na contratação.** Uma parte inventada do prêmio, porque o sinistro ainda não é conhecido. O fim da história mostra os dois valores. A diferença fica na conta estimada e ajusta as estimativas seguintes, como manda o manual da SUSEP.',
        '- **Comissão dos contratos.** Entra pelo mesmo total de hoje. Se a companhia somar o tributo, a dedução aumenta junto, porque a lei usa o total da nota.',
        '- **Fornecedores.** Os contratos de exemplo supõem todos no regime regular. O mês da GCS Resseguradora, em Executivo, supõe 80%.',
        `- **Corretora no Simples.** Receita de ${escrever(ALIQUOTAS.estimativas.receita_anual_corretora_simples)} por ano, usada para estimar o crédito que vem do DAS.`,
        '- **Autônomo.** IR e INSS de 2027 usam os valores de 2026, porque a tabela nova não foi localizada.',
        '- **Alíquota geral depois de 2027.** Repete a de 2027, porque a dos anos seguintes não foi localizada.',
      ].join('\n'),
      '## O que a conta não faz',
      [
        '- Não calcula IR nem contribuição social nos contratos e no mês. Na companhia inteira, os dois entram por uma alíquota efetiva.',
        '- Não soma multa, juros nem obrigação acessória.',
        `- Não soma, nos seguros e na companhia inteira, o PIS e a Cofins de importação que hoje incidem no prêmio cedido ao exterior, de ${pct(ALIQUOTAS.regra_atual.pis_cofins_importacao)} sobre ${pct(ALIQUOTAS.regra_atual.base_do_resseguro_no_exterior)} do valor. Eles aparecem nos contratos e no mês de resseguro, quando quem aceita o risco não paga aqui.`,
        '- Não separa a parcela de apólice antiga recebida depois de março. Pela lei ela segue a data do recebimento, então basta digitar o que entrou no mês. O prêmio que já pagou PIS e Cofins fica fora.',
        '- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.',
      ].join('\n'),
      '## Como os números são conferidos',
      [
        '1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.',
        '2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.',
        '3. **Partidas dobradas.** Todo lançamento fecha, e o resultado dos lançamentos é o que a tela mostra.',
        '4. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.',
        '5. **Textos.** Todo valor em reais e toda porcentagem escritos nas áreas, nas respostas e nos exemplos saem de uma norma ou do motor. [`testes/test_textos.py`](../testes/test_textos.py) refaz cada um.',
        '6. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.',
      ].join('\n'),
      'O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).',
    ].join('\n\n') + '\n',
  );
}
