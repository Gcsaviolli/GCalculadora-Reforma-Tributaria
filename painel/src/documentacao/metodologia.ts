// Escreve docs/METODOLOGIA.md a partir das mesmas funções que a página usa.
// Para atualizar o arquivo depois de mudar uma regra: npm --prefix painel run metodologia
import { fundamento, GRAUS, produto, ramo } from '../comum/catalogos';
import { NOMES_REGIME } from '../comum/comissao';
import { PLANOS, RESSEGUROS, TITULOS } from '../comum/exemplos';
import { escrever, passosDaCapitalizacao, passosDaPrevidencia, passosDaResseguradora, passosDaSeguradora, passosDoCorretor, REGRAS, type Passo } from '../comum/passos';
import { mesDoProduto } from '../comum/ramos';
import type { Regime } from '../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira, ANOS, fracaoIss, seis } from '../motor/regras';

const pct = (x: number) => escrever(x, 'pct');
/** Espaço comum no lugar do espaço fixo, para o texto quebrar bem no GitHub. */
const limpar = (t: string) => t.replace(/\u00a0/g, ' ');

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

/** fracao_regular é a parte das compras que vem de fornecedor no regime regular. */
const comuns = { fracao_regular: 0.8, ano: 2027 };

export function metodologia(): string {
  const [auto, plano, titulo, contrato] = ['0531', PLANOS[0], TITULOS[0], RESSEGUROS[0]] as const;
  const corretor = (regime: Regime) =>
    exemplo(`Corretagem, ${NOMES_REGIME[regime]}`, 'Comissão de R$ 10.000,00 no mês, com ISS de 5%.', passosDoCorretor({ comissao: 10_000, regime, ano: 2027, aliquota_iss: 0.05, modo: 'fora', credito_compras: 0, credito_pis_cofins: 0 }));
  const { cbs, ibs, total } = ALIQUOTAS.aliquota_geral;
  return limpar(
    [
      '# Metodologia',
      '> Este arquivo é escrito pelo próprio código, com as mesmas funções que a página usa. Um teste falha se o texto e a conta se separarem. Para atualizar: `npm --prefix painel run metodologia`.',
      'Cada conta desta plataforma cabe em poucos passos. Eles estão aqui com números de exemplo, todos inventados, e com a fonte de cada regra. Na página, os mesmos passos aparecem com os números de quem consulta, em *Comece aqui*, *A conta, passo a passo*.',
      '## A ideia central',
      '- **Base.** No seguro, na previdência e na capitalização, IBS e CBS incidem sobre a margem: o que entrou menos o que a lei deixa deduzir. Não incidem sobre o prêmio.',
      '- **Por fora.** O tributo se soma ao preço. Não é receita nem despesa e passa só pelo balanço.',
      '- **Caixa.** Conta o que foi recebido e pago no mês, e não o que foi emitido.',
      '- **Dedução ou crédito.** O mesmo gasto nunca faz as duas coisas.',
      '## Alíquotas',
      '| Ano | Seguro | Redução da corretagem | Corretagem | ISS que resta |\n|---|---|---|---|---|\n' +
        ANOS.map((a) => `| ${a} | ${pct(aliquotaFinanceira(a).total)} | ${escrever(seis((aliquotaFinanceira(a).total - aliquotaCorretagem(a)) * 100), 'num')} p.p. | ${pct(aliquotaCorretagem(a))} | ${pct(fracaoIss(a))} |`).join('\n'),
      `Fonte: LC 214, art. 233 e § 10, na redação da LC 227. A divisão entre CBS e IBS só está definida para 2027 e 2028: ${pct(aliquotaFinanceira(2027).cbs!)} e ${pct(aliquotaFinanceira(2027).ibs!)} no seguro. Compras comuns seguem a alíquota geral de ${pct(total)}, sendo ${pct(cbs)} de CBS e ${pct(ibs)} de IBS.`,
      'Os valores ficam em [`regras/aliquotas.json`](../regras/aliquotas.json). Nenhum deles está escrito dentro do código.',
      '## As contas, com exemplo',
      exemplo(`Seguro, ${ramo(auto).nome.toLowerCase()}`, `${produto(auto).contexto}. Um mês da GCS Seguradora neste ramo.`, passosDaSeguradora({ ...mesDoProduto(auto), cosseguro_cedido: 0, base_negativa_anterior: 0, iof: seis(ramo(auto).iof / 100), ...comuns })),
      corretor('presumido'),
      corretor('simples'),
      exemplo(`Previdência, ${plano.nome}`, `${plano.contexto}.`, passosDaPrevidencia({ ...plano, ...comuns })),
      exemplo(`Capitalização, ${titulo.nome.toLowerCase()}`, `${titulo.contexto}.`, passosDaCapitalizacao({ ...titulo, ...comuns })),
      exemplo(`Resseguro, ${contrato.nome.toLowerCase()}`, `${contrato.contexto}.`, passosDaResseguradora({ ...contrato, fracao_regular: comuns.fracao_regular })),
      '## Arredondamento',
      'Cada valor em reais fecha em centavos. Metade exata vai para o centavo par, como no código aberto da Receita: 2,005 vira 2,00 e 2,015 vira 2,02. Em rateio, os centavos que sobram vão um a um para as primeiras parcelas.',
      'A nota fiscal arredonda CBS e IBS em separado. A apuração arredonda a soma. Por isso podem diferir em um centavo.',
      '## O que é estimativa',
      `- Rendimento das reservas: ${pct(ALIQUOTAS.estimativas.rendimento_anual_das_reservas)} ao ano, inventado.`,
      `- Fornecedores no regime regular: ${pct(comuns.fracao_regular)} das compras.`,
      `- Corretora no Simples: receita de ${escrever(ALIQUOTAS.estimativas.receita_anual_corretora_simples)} por ano, usada para estimar o crédito que vem do DAS.`,
      '- Alíquota geral depois de 2027: repete a de 2027, porque a dos anos seguintes não foi localizada.',
      '- Imposto de renda e INSS da pessoa física em 2027: repetem as tabelas de 2026.',
      '## O que a conta não faz',
      '- Não calcula IRPJ e CSLL da companhia.',
      '- Não soma multa, juros nem obrigação acessória.',
      '- Não trata parcela emitida antes da virada como regra fechada. Há duas leituras e a página mostra as duas.',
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
