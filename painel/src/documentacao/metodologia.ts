// Escreve docs/METODOLOGIA.md a partir das mesmas funções que a página usa.
// Para atualizar o arquivo depois de mudar uma regra: npm --prefix painel run metodologia
import { fundamento, GRAUS } from '../comum/catalogos';
import { NOMES_REGIME } from '../comum/comissao';
import { CLIENTES_INICIAIS, companhiaCom, dereCom, NOMES_GRUPO, PREMISSAS, reajusteCom } from '../comum/companhia';
import { apuracaoPorTributo, BASES, CONTAS_DA_DERE, EXEMPLOS_DO_MANUAL, fatosNasDuas, formaBase, linhasDaBase, mesCom, mesDe, VERSAO_DO_MANUAL, type GrupoDaBase } from '../comum/dere';
import { reais } from '../comum/formato';
import { compararMes, hojeDe, linhasDoMes, MES, NOMES_CAMINHO, viradaDoMes } from '../comum/mes';
import { escrever, fimDosParenteses, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, REGRAS, type Passo } from '../comum/passos';
import { textoPuro } from '../comum/tipografia';
import { escolher, mesDaResseguradora, mesDaSeguradora, produtosDe, vidaDe, type Produto } from '../comum/vidas';
import { AUTONOMO, CAMINHOS } from '../motor/autonomo';
import { r2 } from '../motor/base';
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
    x.etapas[i].movimentos.map((m) => [e.quando, MOVIMENTOS.seguradora.movimentos[m.classe].nome, escrever(m.valor), escrever(m.hoje), escrever(m.novo - m.credito)]),
  );
  return [
    `### ${p.nome}, do início ao fim`,
    `${p.quem}. ${p.licao}`,
    tabela(['Quando', 'Movimento', 'Valor', 'PIS e Cofins hoje', 'IBS e CBS na regra nova'], [...linhas, ['**Fim**', '**Vida inteira**', '', `**${escrever(x.hoje)}**`, `**${escrever(x.liquido)}**`]]),
    `No fim do contrato, o prêmio inteiro já foi ganho. A conta de hoje é ${pct(ALIQUOTAS.regra_atual.pis_cofins_companhia)} do prêmio menos a indenização, já sem o salvado. O IOF de ${escrever(x.iof)} fica fora da tabela, porque quem paga é o segurado. Para a companhia terminar com o mesmo resultado, o prêmio subiria ${pct(Math.round(x.reajuste_neutro! * 1e4) / 1e4)}, com a comissão na mesma proporção.`,
  ].join('\n\n');
}

/** Um mês da companhia, do balancete à guia, e os doze meses do ano. */
function dere(): string {
  const mes = '2027-04';
  const m = mesCom(mes);
  const marco = mesCom('2027-03').sem;
  const base = (g: GrupoDaBase) => {
    const b = m[g];
    return [
      `**Base ${BASES[g].codigo}. ${BASES[g].nome}.** O débito nasce no evento ${BASES[g].debito}.`,
      tabela(['Código', 'O que é', 'Valor'], [
        ...linhasDaBase(m, g).map((l) => [`\`${l.codTrib}\``, `${l.nome} (${l.dispositivo})`, escrever(l.valor)]),
        ...(b.aplicacoes ? [['D-1106', 'Rendimento das reservas, na parte do prêmio de quem não toma crédito', escrever(b.aplicacoes)]] : []),
        ['', '**Soma**', `**${escrever(b.margem)}**`],
        ['', '**Base, com a soma dividida por 1,1085**', `**${escrever(b.base_cbs)}**`],
      ]),
    ].join('\n\n');
  };
  const nasDuas = fatosNasDuas(m).filter((f) => f.hoje || f.nova).map((f) => [f.nome, f.hoje === null ? 'não conta' : escrever(f.hoje), f.nova === null ? 'não conta' : escrever(f.nova)]);
  const apuracao = apuracaoPorTributo(m).map((l) => [l.nome, l.sem, l.com, -l.credito, l.a_pagar].map((x) => (typeof x === 'number' ? escrever(x) : x)));
  const ano = dereCom(CLIENTES_INICIAIS);
  const { total } = ano;
  const doAno = ano.meses.map((x) => [mesDe(x.mes).titulo, ...[x.sem.base_cbs, x.com.base_cbs, x.apuracao.tributo, x.apuracao.credito_usado, x.apuracao.a_recolher, x.hoje.tributo].map((v) => escrever(v))]);
  const naBase = CONTAS_DA_DERE.filter((c) => formaBase(c.codTrib)).length;
  return [
    `A companhia escritura pela competência. A DeRE lê o mesmo balancete pelo caixa. Cada conta do plano da SUSEP recebe um código de tributação, e o código diz se o valor soma, reduz ou fica fora. Das ${CONTAS_DA_DERE.length} contas usadas aqui, ${naBase} formam a base. As demais só classificam ou ficam fora. O plano está em [\`regras/dere.json\`](../regras/dere.json), e o ritmo do ano, em [\`dados/dere.json\`](../dados/dere.json).`,
    [
      '- **Prêmio.** Conta o crédito de Prêmios a receber, que é a baixa quando o dinheiro entra. A baixa por cancelamento é retirada pelo campo de ajuste.',
      '- **Sinistro, comissão, cosseguro e devolução.** Conta o débito da conta de passivo, que é o pagamento.',
      '- **Tributo de dentro do prêmio.** A conta da SUSEP guarda o prêmio sem IBS e CBS. Uma conta auxiliar leva a diferença, porque a fórmula parte do total recebido.',
      '- **Rendimento.** Conta quando é recebido ou resgatado, pelos dias em que o ativo cobriu provisões.',
      '- **Demonstração dos fluxos de caixa.** Não é usada. Ela junta o prêmio de quem toma crédito com o de quem não toma e não separa o ativo que cobre provisões.',
    ].join('\n'),
    fontesDe('dere-balancete-pelo-caixa'),
    `### ${mesDe(mes).titulo}, conta por conta`,
    base('sem'),
    base('com'),
    `No cliente que toma crédito, a indenização de ${escrever(m.fatos.com.pago)} não reduz a base. Uma base negativa não reduz a outra, e só abate meses seguintes do mesmo código.`,
    fontesDe('duas-bases'),
    `**A proporção do rendimento.** Prêmio, sinistro e comissão ficam na base do próprio segurado. Só o rendimento das reservas é dividido: o prêmio de quem não toma crédito, ${escrever(m.codigos['111112101'])}, sobre o prêmio de todos, ${escrever(r2(m.codigos['111112101'] + m.codigos['111111101']))}. Dá ${pct(Math.round((m.sem.aplicacoes / m.rendimento) * 1e4) / 1e4)} dos ${escrever(m.rendimento)} apurados no D-1106, ou ${escrever(m.sem.aplicacoes)}.`,
    fontesDe('rendimento-das-reservas'),
    '**A guia do mês.** CBS só abate CBS, e IBS só abate IBS.',
    tabela(['Tributo', 'Base 3020', 'Base 3010', 'Crédito das compras', 'A pagar'], apuracao),
    fontesDe('cbs-so-abate-cbs'),
    '**O mesmo mês nas duas regras.** Hoje o prêmio conta quando o risco corre. Na regra nova, conta quando o dinheiro entra.',
    tabela(['Fato do mês', 'Hoje, pela competência', 'Regra nova, pelo caixa'], [...nasDuas, ['**Soma**', `**${escrever(m.hoje.base)}**`, `**${escrever(m.sem.margem + m.com.margem)}**`], ['**Tributo antes do crédito**', `**${escrever(m.hoje.tributo)}**`, `**${escrever(m.apuracao.tributo)}**`]]),
    fontesDe('pis-cofins-de-hoje'),
    '### Março, o mês da virada',
    `Em março entram ${escrever(marco.transicao)} de prêmio, na base 3020, que já pagaram PIS e Cofins pela competência. Esse valor não paga CBS, mas paga IBS. As deduções do mês são divididas na proporção dos dois tipos de prêmio. O que já pagou PIS e Cofins é dividido por 1,001, porque só traz IBS dentro, e o restante, por 1,1085. Por isso a base da CBS é ${escrever(marco.base_cbs)} e a do IBS é ${escrever(marco.base_ibs)}.`,
    fontesDe('quanto-ja-pagou-pis-cofins'),
    '### Os doze meses',
    tabela(['Mês', 'Base 3020', 'Base 3010', 'IBS e CBS', 'Crédito usado', 'A pagar', 'PIS e Cofins hoje'], [...doAno, ['**Total**', '', '', `**${escrever(total.tributo)}**`, `**${escrever(total.credito_usado)}**`, `**${escrever(total.a_recolher)}**`, `**${escrever(total.hoje)}**`]]),
    'Em novembro, os sinistros pagos passam do que entrou, e a base 3020 fica negativa. Ela abate a base 3020 de dezembro. A base 3010 paga normalmente nos dois meses. Em março, a coluna mostra a base da CBS.',
    '### Os exemplos do manual, refeitos aqui',
    `O manual da DeRE, versão ${VERSAO_DO_MANUAL}, traz exemplos resolvidos. Eles passam pelas mesmas funções.`,
    tabela(['Exemplo', 'Onde está', 'Conta', 'No manual', 'Aqui'], EXEMPLOS_DO_MANUAL.map((x) => [x.nome, x.onde, x.diferenca ? `${x.conta}. ${x.diferenca}` : x.conta, escrever(x.manual), escrever(x.aqui)])),
  ].join('\n\n');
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
      ['CBS', `950,00 × ${pct(a.cbs_com_iss!)}`, escrever(n.cbs)],
      ['IBS do estado', `950,00 × ${pct(a.ibs_com_iss! / 2)}`, escrever(n.ibs_estadual)],
      ['IBS do município', `950,00 × ${pct(a.ibs_com_iss! / 2)}`, escrever(n.ibs_municipal)],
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

/** A companhia inteira, por tipo de cliente, e o reajuste que devolve o lucro. */
function companhia(): string {
  const c = CLIENTES_INICIAIS;
  const { carteira, apuracao: a, hoje, nova } = companhiaCom(c);
  const linhas = carteira.grupos.map((g) => [NOMES_GRUPO[g.grupo][0], ...[g.premio, g.sinistro_dedutivel, g.comissao, g.grupo === 'pj_com_credito' ? 0 : g.rendimento, g.margem, g.tributo, g.credito_concedido].map((x) => escrever(x))]);
  const neutro = reajusteCom(c, 0).reajuste_neutro!;
  const reajustes = [0, neutro, PREMISSAS.iof].map((parte) => {
    const r = reajusteCom(c, parte);
    return [pct(Math.round(parte * 1e4) / 1e4), ...[r.companhia.apuracao.liquido, r.companhia.nova.dre.lucro, r.ganho_da_companhia, r.ganho_dos_clientes].map((x) => reais(x, 0))];
  });
  return [
    `Um ano da GCS Seguradora. As contas partem de demonstrações publicadas, e cada uma foi alterada por um fator. A carteira é dividida por fatores: ${pct(c.participacao_pj)} do prêmio vem de PJ, e ${pct(c.pj_com_credito)} desse prêmio é de quem toma crédito. Por real de prêmio, a PJ tem ${escrever(c.indenizacao_pj, 'num')} vez a indenização e ${escrever(c.comissao_pj, 'num')} vez a comissão da PF. É a soma das doze DeREs, sem a transição de março, para comparar um ano cheio com outro.`,
    tabela(['Cliente', 'Prêmio recebido', 'Indenização que reduz', 'Comissão', 'Rendimento na base', 'Margem, com o tributo dentro', 'IBS e CBS', 'Crédito do cliente'], linhas),
    `**Tributo da companhia.** Hoje são ${escrever(a.pis_cofins_hoje)} de PIS e Cofins. Na regra nova são ${escrever(a.tributo)} de IBS e CBS, menos ${escrever(a.credito_compras)} de crédito das compras, o que dá ${escrever(a.liquido)}. O IOF de ${escrever(a.iof_hoje)} não entra na comparação, porque é do segurado.`,
    `**Lucro com o mesmo prêmio.** O tributo que vem dentro do prêmio não é receita. Com IR e contribuição social em ${pct(PREMISSAS.ir_efetivo)}, o lucro vai de ${escrever(hoje.dre.lucro)} para ${escrever(nova.dre.lucro)}.`,
    '### Quanto o prêmio precisa subir',
    'Subir o prêmio aumenta a receita, a comissão e o tributo. O lucro anda em linha reta com o prêmio, então dois pontos da reta bastam para achar o reajuste que devolve o lucro de hoje. A última linha usa a alíquota do IOF: o cliente que não toma crédito pagaria o mesmo total de hoje.',
    tabela(['Reajuste do prêmio', 'IBS e CBS, já sem o crédito', 'Lucro do ano', 'Lucro a mais ou a menos', 'Economia dos clientes'], reajustes),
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
      'Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, nenhum de empresa real, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Contratos, Calcular um mês*. O balancete e os eventos de cada mês estão em *DeRE*.',
      '## A ideia central',
      [
        '- **Da competência para o caixa.** Hoje, PIS e Cofins contam o prêmio à medida que o risco corre. Na regra nova, IBS e CBS contam o que foi recebido e pago no mês.',
        '- **Base.** No seguro, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio inteiro.',
        '- **Tributo dentro do prêmio.** O cliente paga um total, com o tributo dentro. A soma é dividida por 1 mais a alíquota para achar a base. O tributo não é receita nem despesa e passa só pelo balanço.',
        '- **Duas bases.** Quem toma crédito fica em uma, sem deduzir a indenização. Quem não toma fica na outra. Uma não desconta a outra.',
        '- **IOF.** É do segurado. Ele aparece no preço do cliente e nunca no tributo da companhia.',
        '- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.',
        '- **Vida do contrato.** Cada exemplo soma as etapas, da contratação ao encerramento, com a alíquota do ano em que o dinheiro entra ou sai. Etapa que reduz a base aparece com sinal negativo, porque abate o tributo de outros contratos no total do mês.',
      ].join('\n'),
      '## Alíquotas',
      tabela(['Ano', 'Seguro', 'Redução da corretagem', 'Corretagem', 'ISS que resta'], ANOS.map((a) => [String(a), pct(aliquotaFinanceira(a).total), `${escrever(seis((aliquotaFinanceira(a).total - aliquotaCorretagem(a)) * 100), 'num')} p.p.`, pct(aliquotaCorretagem(a)), pct(fracaoIss(a))])),
      `Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão de 2027 é a do Ato Conjunto RFB/CGIBS 29, art. 5º: ${pct(aliquotaFinanceira(2027).cbs!)} de CBS e ${pct(aliquotaFinanceira(2027).ibs!)} de IBS no seguro, ${pct(aliquotaFinanceira(2027).cbs_com_iss!)} e ${pct(aliquotaFinanceira(2027).ibs_com_iss!)} na corretagem. A de 2028 ainda depende de ato, e a conta repete a de 2027. De 2029 em diante só existe a soma. Compras comuns seguem a alíquota geral de ${pct(total)}, sendo ${pct(cbs)} de CBS e ${pct(ibs)} de IBS.`,
      'Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.',
      '## Seguro e resseguro',
      vida(auto),
      exemplo('O mesmo contrato em um mês só', 'A tela de cálculo apura um mês. Aqui, a soma do contrato entra inteira em 2027, com o risco já corrido.', passosDaSeguradora(mesDaSeguradora(auto))),
      exemplo(`Resseguro, ${contrato.nome.toLowerCase()}`, `${contrato.quem}. Soma do contrato.`, passosDaResseguradora(mesDaResseguradora(contrato))),
      '## A DeRE da companhia',
      dere(),
      '## A companhia em um ano',
      companhia(),
      '## Corretagem',
      nota(),
      corretagem(`Um mês, ${NOMES_REGIME.presumido.toLowerCase()}`, 'Comissão de R$ 10.000,00, com ISS de 5%. A companhia soma o tributo.', {}),
      corretagem('O mesmo mês, com o tributo dentro do total', 'A companhia continua pagando R$ 10.000,00 no total.', { modo: 'dentro' }),
      corretagem('Um mês no Simples, tudo no DAS', 'Comissão de R$ 52.000,00. As companhias descontaram R$ 2.000,00 de apólices canceladas.', { regime: 'simples', comissao: 52_000, estorno: 2000 }),
      autonomo(),
      '## Arredondamento',
      'Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02.',
      'A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.',
      '## O que é estimativa',
      [
        '- **Rendimento das reservas.** Valor inventado em cada contrato de exemplo. Na companhia inteira, sai de quatro aplicações de exemplo, cada uma com os dias em que cobriu provisões.',
        '- **Ritmo do ano.** O mês em que cada prêmio entra, cada sinistro é pago e cada aplicação é resgatada é hipótese. A soma dos doze meses fecha com as contas do ano.',
        '- **Companhia inteira.** A divisão dos clientes, a parte de fornecedores regulares e o IR efetivo são hipóteses. Quem consulta pode mudar os fatores dos clientes.',
        '- **Preço dos contratos.** O prêmio é igual nas duas regras. Na regra nova, IBS e CBS estão dentro dele. A companhia pode reajustar, e a página mostra o reajuste que devolve o resultado.',
        '- **Tributo estimado na contratação.** Parte de uma margem inventada, porque o sinistro ainda não é conhecido. O fim da história mostra os dois valores. A diferença fica na conta estimada e ajusta as estimativas seguintes, como manda o manual da SUSEP.',
        '- **Comissão dos contratos.** Entra pelo mesmo total de hoje. Se a companhia somar o tributo do corretor, a dedução aumenta junto, porque a lei usa o total da nota.',
        '- **Conta auxiliar do tributo.** Não foi localizado exemplo oficial que junte o manual da DeRE e o da SUSEP. A página usa a conta de natureza 7 que o manual da DeRE admite.',
        '- **Provisão antiga.** O prêmio recebido antes de março e ainda na provisão pode não pagar nenhum dos tributos. A página não conta com esse ganho.',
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
        '- Na tela de cálculo, não separa a parcela de apólice antiga recebida depois de março. Pela lei ela segue a data do recebimento, então basta digitar o que entrou no mês. O prêmio que já pagou PIS e Cofins é separado só na DeRE de exemplo.',
        '- Não gera o arquivo da DeRE. Mostra o que cada evento leva e de que conta sai. Os contratos de quem toma crédito entram somados, e na declaração vão um a um.',
        '- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.',
      ].join('\n'),
      '## Como os números são conferidos',
      [
        '1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.',
        '2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.',
        '3. **Partidas dobradas.** Todo lançamento fecha. Na DeRE, o balancete de cada mês fecha, e o saldo de um mês é o ponto de partida do seguinte.',
        '4. **Exemplos oficiais.** Os exemplos resolvidos do manual da DeRE passam pelas mesmas funções e dão o mesmo valor.',
        '5. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.',
        '6. **Textos.** Todo valor em reais e toda porcentagem escritos nas áreas, nas respostas e nos exemplos saem de uma norma ou do motor. [`testes/test_textos.py`](../testes/test_textos.py) refaz cada um.',
        '7. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.',
      ].join('\n'),
      'O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).',
    ].join('\n\n') + '\n',
  );
}
