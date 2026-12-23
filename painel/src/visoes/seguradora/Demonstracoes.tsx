import dados from '@dados/gcs/seguradora.json';
import { useState } from 'react';
import { Cascata, Demonstracao, Pilha, type Passo } from '../../componentes/graficos';
import { CampoLista, DeOndeVem, Destaques, Guia, Marcar, Origem, Secao, Segmento } from '../../componentes/ui';
import { FAMILIAS, RAMOS } from '../../comum/catalogos';
import { milhoes } from '../../comum/formato';

const COLUNAS = {
  dre: ['2025', '2026', '2027, regra atual', '2027, com CBS'],
  bal: ['Dez/2025', 'Dez/2026', 'Dez/2027, com CBS'],
};
const PROJETADAS = { dre: [2, 3], bal: [2] };
const colunaProjetada = (qual: keyof typeof COLUNAS, i: number) => PROJETADAS[qual].includes(i);

/** As linhas são achadas pelo código da conta nos quadros da SUSEP. */
const linha = (tabela: { i: number; v: number[] }[], i: number) => tabela.find((r) => r.i === i)!.v;

const soma = (codigos: string[]) => {
  const linhas = dados.por_ramo.filter((x) => codigos.includes(x.ramo));
  const total = (f: (x: (typeof linhas)[number]) => number) => linhas.reduce((s, x) => s + f(x), 0);
  const [ganho, sinistro, comissao, resseguro, tributos] = [0, 1, 2, 3, 4].map((i) => total((x) => x.v[i]));
  const antes = ganho + sinistro + comissao + resseguro;
  return [ganho, sinistro, comissao, resseguro, tributos, antes + tributos, antes, total((x) => x.iof), total((x) => x.cbs)];
};
const COLUNAS_PRODUTO = ['Prêmio ganho', 'Sinistros', 'Comissão', 'Resseguro', 'PIS e Cofins', 'Sobra hoje', 'Sobra com CBS', 'IOF', 'IBS e CBS'];

/** A DRE de 2026 aberta por família e, com as subcontas, por ramo. */
function PorProduto({ sub }: { sub: boolean }) {
  const linhas = [
    ...FAMILIAS.flatMap((f) => {
      const ramos = RAMOS.filter((r) => r.familia === f);
      return [{ n: f, l: 1, v: soma(ramos.map((r) => r.codigo)) }, ...ramos.map((r) => ({ n: r.nome, l: 2, v: soma([r.codigo]) }))];
    }),
    { n: 'Total da carteira', l: 0, v: soma(RAMOS.map((r) => r.codigo)) },
  ];
  return (
    <Secao titulo="A DRE de 2026, produto a produto" intro="O mesmo prêmio ganho da DRE, aberto por família. Marque Abrir subcontas para ver os 41 ramos. As duas últimas colunas não passam pela DRE, porque são cobradas do cliente. IBS e CBS estão como se a regra nova valesse o ano inteiro.">
      <Demonstracao nome="Resultado de 2026 por produto" linhas={linhas} colunas={COLUNAS_PRODUTO} sub={sub} sombreadas={[6, 8]} />
    </Secao>
  );
}

export function Demonstracoes() {
  const [qual, setQual] = useState<'dre' | 'bal'>('dre');
  const [coluna, setColuna] = useState('3');
  const [sub, setSub] = useState(false);
  const nomes = COLUNAS[qual];
  const j = Math.min(Number(coluna), nomes.length - 1);
  const colunas = nomes.map((c, i) => <>{c}<small>{colunaProjetada(qual, i) ? 'projeção nossa' : 'exemplo ilustrativo'}</small></>);
  const d = (i: number) => linha(dados.dre, i)[j];
  const a = (i: number) => linha(dados.ativo, i)[j];
  const p = (i: number) => linha(dados.passivo, i)[j];
  const lucro = linha(dados.dre, 518);
  const passos: Passo[] = [
    ['Prêmio ganho', d(4027), true],
    ['Sinistros', d(11232)],
    ['Comissão e venda', d(11237)],
    ['Resseguro e outras', d(6202) + d(11238)],
    ['Despesas administrativas', d(4069)],
    ['Tributos', d(4070)],
    ['Resultado financeiro', d(6322)],
    ['IR e contribuição social', d(4081) + d(4080)],
    ['Participações', d(4083)],
    ['Lucro líquido', d(518), true],
  ];
  const aplicacoes = a(1480) + a(332);
  const diferida = a(11160);
  const provisoes = p(3228);
  return (
    <>
      <h2>DRE e balanço da GCS Seguradora, no formato da SUSEP</h2>
      <p>A GCS Seguradora é fictícia. Todos os valores foram inventados e saem de partidas dobradas, por isso a DRE, o balanço e os lançamentos fecham entre si. As colunas sombreadas são projeção desta página para 2027.</p>
      <Origem id="demonstracoes" />
      <div className="controles">
        <Segmento
          titulo="Demonstração"
          valor={qual}
          mudar={(q) => {
            setQual(q);
            setColuna(String(COLUNAS[q].length - 1));
          }}
          opcoes={[['dre', 'DRE'], ['bal', 'Balanço']]}
        />
        <CampoLista rotulo="Gráfico de" dica="Coluna que vira gráfico." largo valor={String(j)} mudar={setColuna} opcoes={nomes.map((n, i) => [String(i), n] as const)} />
        <Marcar rotulo="Abrir subcontas" valor={sub} mudar={setSub} />
      </div>
      <Guia id="demonstracoes" />
      {qual === 'dre' ? (
        <>
          <Destaques
            itens={[
              { valor: `${milhoes(lucro[2])} para ${milhoes(lucro[3])}`, texto: 'de lucro projetado em 2027, da regra atual para a CBS, se o prêmio não cair', grau: 'projecao' },
              { valor: milhoes(dados.k.pc), texto: 'de PIS e Cofins saem da despesa' },
              { valor: milhoes(dados.k.cbs), texto: 'de IBS e CBS passam só pelo balanço' },
            ]}
          />
          <h3 style={{ marginTop: 28 }}>Do prêmio ao lucro, {nomes[j]}</h3>
          <Cascata passos={passos.filter((x) => x[1])} />
          <p className="apoio">Em R$ mil.</p>
          <Demonstracao nome="Demonstração do resultado" linhas={dados.dre} colunas={colunas} sub={sub} sombreadas={PROJETADAS.dre} />
          <p className="apoio">A projeção repete o prêmio de 2026, sem crescimento. IBS e CBS não aparecem na DRE porque não são receita nem despesa da companhia.</p>
          <PorProduto sub={sub} />
        </>
      ) : (
        <>
          <Destaques
            itens={[
              { valor: milhoes(a(1039)), texto: 'de ativo, igual ao passivo mais patrimônio' },
              { valor: milhoes(p(3333)), texto: 'de patrimônio líquido' },
              { valor: milhoes(aplicacoes), texto: 'em aplicações' },
            ]}
          />
          <Pilha titulo={`Ativo, ${nomes[j]}`} itens={[['Aplicações', aplicacoes], ['Comissão diferida', diferida], ['Prêmios e créditos de seguro', a(3162)], ['Demais', a(1039) - aplicacoes - diferida - a(3162)]]} />
          <Pilha titulo={`Passivo e patrimônio, ${nomes[j]}`} itens={[['Provisões técnicas', provisoes], ['Patrimônio líquido', p(3333)], ['Contas a pagar', p(3205)], ['Demais', p(1600) - provisoes - p(3333) - p(3205)]]} />
          <h3 style={{ marginTop: 34 }}>Ativo</h3>
          <Demonstracao nome="Ativo" linhas={dados.ativo} colunas={colunas} sub={sub} sombreadas={PROJETADAS.bal} />
          <h3 style={{ marginTop: 34 }}>Passivo e patrimônio líquido</h3>
          <Demonstracao nome="Passivo e patrimônio líquido" linhas={dados.passivo} colunas={colunas} sub={sub} sombreadas={PROJETADAS.bal} />
          <p className="apoio">No balanço projetado, o lucro do ano soma ao patrimônio, menos metade do lucro do ano anterior, distribuída como dividendo. As duas linhas de CBS usam contas que a SUSEP propôs e ainda não criou.</p>
        </>
      )}
      <DeOndeVem ids={['gcs-seguradora', 'projecao-2027', 'pis-cofins-de-hoje', 'aliquota-do-seguro', 'base-e-a-margem', 'contas-susep', 'contas-da-cbs']} />
    </>
  );
}
