// Escreve docs/METODOLOGIA.md a partir das mesmas funções que a página usa.
// Para atualizar o arquivo depois de mudar uma regra: npm --prefix painel run metodologia
import { companhiaCom, CLIENTES_INICIAIS, NOMES_GRUPO, PREMISSAS } from '../comum/companhia';
import { fundamento, GRAUS } from '../comum/catalogos';
import { NOMES_REGIME } from '../comum/comissao';
import { escrever, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, REGRAS, type Passo } from '../comum/passos';
import { escolher, mesDaResseguradora, mesDaSeguradora, produtosDe, vidaDe, type Produto } from '../comum/vidas';
import type { Regime } from '../motor/corretor';
import { textoPuro } from '../comum/tipografia';
import { MOVIMENTOS } from '../motor/vida';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, ANOS, fracaoIss, seis } from '../motor/regras';

const pct = (x: number) => escrever(x, 'pct');
/** Espaço comum no lugar do espaço fixo, para o texto quebrar bem no GitHub. */
const limpar = textoPuro;

function emTexto(p: Passo, i: number): string {
  const conta = p.termos.map((t, j) => `${j > 0 || t.sinal === '−' ? `${t.sinal} ` : ''}${escrever(t.valor, t.formato)} (${t.nome})`).join(' ');
  const { fontes } = fundamento(p.fundamento);
  const origem = fontes.map((f) => `[${f.nome}](${f.url})`).join(', ');
  return [`${i + 1}. **${p.titulo}.** ${p.explica}`, '', `   ${conta} = **${escrever(p.resultado, p.formato)}**`, '', `   <sub>${GRAUS[p.grau].rotulo}: ${origem || 'sem fonte externa'}</sub>`].join('\n');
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
    x.etapas[i].movimentos.map((m) => `| ${e.quando} | ${MOVIMENTOS.seguradora.movimentos[m.classe].nome} | ${escrever(m.valor)} | ${escrever(m.pis_cofins + m.iof)} | ${escrever(m.novo - m.credito)} |`),
  );
  return [`### Do início ao fim, ${p.nome.toLowerCase()}`, `${p.quem}. ${p.licao}`, ['| Quando | Movimento | Valor | Efeito hoje | Efeito na regra nova |', '|---|---|---|---|---|', ...linhas, `| **Fim** | **Vida inteira** | | **${escrever(x.hoje)}** | **${escrever(x.liquido)}** |`].join('\n')].join('\n\n');
}

/** A companhia inteira, por tipo de cliente. */
function companhia(): string {
  const c = CLIENTES_INICIAIS;
  const { carteira, apuracao: a, hoje, nova } = companhiaCom(c);
  const linhas = carteira.grupos.map((g) => `| ${NOMES_GRUPO[g.grupo][0]} | ${escrever(g.premio)} | ${escrever(g.sinistro_dedutivel)} | ${escrever(g.comissao)} | ${escrever(g.rendimento)} | ${escrever(g.base)} | ${escrever(g.tributo)} | ${escrever(g.credito_concedido)} |`);
  return [
    '### A companhia inteira, com clientes PF e PJ',
    `Um ano da GCS Seguradora. As contas partem de demonstrações publicadas, e cada uma foi alterada por um fator. A carteira é dividida por fatores: ${pct(c.participacao_pj)} do prêmio vem de PJ, e ${pct(c.pj_com_credito)} desse prêmio é de quem toma crédito. Por real de prêmio, a PJ tem ${escrever(c.indenizacao_pj, 'num')} vez a indenização e ${escrever(c.comissao_pj, 'num')} vez a comissão da PF.`,
    ['| Cliente | Prêmio | Indenização que reduz | Comissão | Rendimento na base | Base | IBS e CBS | Crédito do cliente |', '|---|---|---|---|---|---|---|---|', ...linhas].join('\n'),
    `Base é prêmio menos indenização que reduz, menos comissão, mais o rendimento. No cliente que toma crédito, nem a indenização nem o rendimento entram, e o tributo volta para ele. A soma das bases é ${escrever(a.base)}, e o tributo do ano é ${escrever(a.tributo)}.`,
    `**Crédito tomado.** Compras de ${escrever(-hoje.dre.compras)} × ${pct(PREMISSAS.fracao_regular)} de fornecedores regulares × 10,5% ÷ 1,105 = **${escrever(a.credito_compras)}**. A guia do ano fica em ${escrever(a.a_recolher)}, contra ${escrever(a.hoje)} hoje.`,
    `**Lucro.** Saem ${escrever(a.pis_cofins_hoje)} de PIS e Cofins da despesa e entra o crédito das compras. Com IR e contribuição social em ${pct(PREMISSAS.ir_efetivo)}, o lucro vai de ${escrever(hoje.dre.lucro)} para ${escrever(nova.dre.lucro)}.`,
  ].join('\n\n');
}

export function metodologia(): string {
  const auto = escolher(produtosDe('seguradora'), 'automovel');
  const contrato = escolher(produtosDe('resseguradora'), 'quota-parte');
  const corretor = (regime: Regime) =>
    exemplo(`Corretagem, ${NOMES_REGIME[regime]}`, 'Comissão de R$ 10.000,00 no mês, com ISS de 5%.', passosDoCorretor({ comissao: 10_000, regime, ano: 2027, aliquota_iss: 0.05, modo: 'fora', credito_compras: 0, credito_pis_cofins: 0 }));
  const { cbs, ibs, total } = ALIQUOTAS.aliquota_geral;
  return limpar(
    [
      '# Metodologia',
      '> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. A conferência falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.',
      'Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, nenhum de empresa real, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Calcular um mês*.',
      '## A ideia central',
      '- **Base.** No seguro, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio.',
      '- **Por fora.** O tributo se soma ao preço. Não é receita nem despesa e passa só pelo balanço.',
      '- **Caixa.** Conta o que foi recebido e pago no mês, e não o que foi emitido.',
      '- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.',
      '- **Vida do contrato.** Cada exemplo soma as etapas, da contratação ao encerramento, com a alíquota do ano em que o dinheiro entra ou sai. Etapa que reduz a base aparece com sinal negativo, porque abate o tributo de outros contratos no total do mês.',
      '## Alíquotas',
      '| Ano | Seguro | Redução da corretagem | Corretagem | ISS que resta |\n|---|---|---|---|---|\n' +
        ANOS.map((a) => `| ${a} | ${pct(aliquotaFinanceira(a).total)} | ${escrever(seis((aliquotaFinanceira(a).total - aliquotaCorretagem(a)) * 100), 'num')} p.p. | ${pct(aliquotaCorretagem(a))} | ${pct(fracaoIss(a))} |`).join('\n'),
      `Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão entre CBS e IBS só está definida para 2027 e 2028: ${pct(aliquotaFinanceira(2027).cbs!)} e ${pct(aliquotaFinanceira(2027).ibs!)} no seguro. Compras comuns seguem a alíquota geral de ${pct(total)}, sendo ${pct(cbs)} de CBS e ${pct(ibs)} de IBS.`,
      'Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.',
      '## As contas, com exemplo',
      vida(auto),
      exemplo('Seguro, o mesmo contrato em um mês só', 'As telas de cálculo apuram um mês. Aqui, a soma do contrato entra inteira em 2027.', passosDaSeguradora(mesDaSeguradora(auto))),
      corretor('presumido'),
      corretor('simples'),
      exemplo(`Resseguro, ${contrato.nome.toLowerCase()}`, `${contrato.quem}. Soma do contrato.`, passosDaResseguradora(mesDaResseguradora(contrato))),
      companhia(),
      '## Arredondamento',
      'Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02. ',
      'A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.',
      '## O que é estimativa',
      '- Rendimento das reservas: valor inventado em cada contrato de exemplo. Na companhia inteira, é uma parte da receita financeira.',
      '- Companhia inteira: a divisão dos clientes, a parte de fornecedores regulares, o IR efetivo e a parte do rendimento que vem das reservas são hipóteses.',
      '- Preço: o prêmio sem tributo é igual nas duas regras. A companhia pode reprecificar, e o exemplo não prevê isso.',
      '- Tributo cobrado do cliente na contratação: uma parte inventada do prêmio, porque o sinistro ainda não é conhecido. O fim da história mostra os dois valores. A diferença fica na conta estimada e ajusta as estimativas seguintes, como manda o manual da SUSEP.',
      '- Fornecedores: os contratos de exemplo supõem todos no regime regular.',
      `- Corretora no Simples: receita de ${escrever(ALIQUOTAS.estimativas.receita_anual_corretora_simples)} por ano, usada para estimar o crédito que vem do DAS.`,
      '- Alíquota geral depois de 2027: repete a de 2027, porque a dos anos seguintes não foi localizada.',
      '## O que a conta não faz',
      '- Não calcula IRPJ e CSLL da companhia.',
      '- Não soma multa, juros nem obrigação acessória.',
      '- Não trata a parcela emitida antes da virada e recebida depois. SUSEP e CFC leem o caso de modo diferente.',
      '- Não substitui a calculadora oficial da Receita nem o parecer de um profissional.',
      '## Como os números são conferidos',
      '1. **Casos feitos à mão.** [`testes/casos.json`](../testes/casos.json) traz a aritmética escrita de cada um, e todas as contas do motor têm pelo menos um.',
      '2. **Dois motores.** A mesma regra está escrita em Python e em TypeScript, e milhares de casos são comparados campo a campo.',
      '3. **Partidas dobradas.** Todo lançamento fecha, e as demonstrações são a soma dos lançamentos.',
      '4. **Passo a passo.** Os passos mostrados na tela são refeitos com os números escritos neles e comparados com o motor.',
      '5. **Tela.** Todas as abas são abertas em um navegador, no computador e no celular, com regras de acessibilidade.',
      'O que foi lido na fonte e o que ainda está em aberto está em [`FONTES.md`](FONTES.md).',
    ].join('\n\n') + '\n',
  );
}
