import dados from '@dados/gcs/corretora.json';
import exemplos from '@dados/exemplos.json';
import { Cascata, Demonstracao, type LinhaDemonstracao, type Passo } from '../../componentes/graficos';
import { DeOndeVem, Destaques, Linha, Origem, Secao } from '../../componentes/ui';
import { calcularMesPessoaFisica, type Regime } from '../../motor/corretor';
import { NOMES_REGIME, type Cenario } from '../../comum/comissao';
import { ramo } from '../../comum/catalogos';
import { comSinal, milhoes, num, pct, reais } from '../../comum/formato';

const inteiro = (x: number) => (x < 0 && Math.round(x) !== 0 ? '− ' : '') + num(Math.abs(x));
const centavos = (x: number) => (x < 0 ? '− ' : '') + num(Math.abs(x), 2);

function PessoaFisica({ c }: { c: Cenario }) {
  const mes = (ano: number, modo: 'fora' | 'dentro') => calcularMesPessoaFisica({ comissao: c.comissao, ano, aliquota_iss: c.iss, modo });
  const casos = [mes(2026, 'fora'), mes(2027, 'fora'), ...(c.novo.nano ? [] : [mes(2027, 'dentro')])];
  const linhas: [string, (x: (typeof casos)[number]) => number][] = [
    ['Recebido da companhia', (x) => x.recebido],
    [`ISS de ${pct(c.iss, 2)}`, (x) => -x.iss],
    ['IBS e CBS', (x) => -x.ibs_cbs],
    ['INSS, 11%', (x) => -x.inss],
    ['Imposto de renda retido', (x) => -x.ir],
    ['Sobra no mês, antes de despesas', (x) => x.sobra],
  ];
  const escolhido = casos[c.modo === 'dentro' && casos[2] ? 2 : 1];
  return (
    <>
      <h2>O mês da pessoa física, do recebido ao que sobra</h2>
      <p>Pessoa física não publica balanço nem DRE. A conta usa a comissão e o ISS do topo, com as retenções de INSS e imposto de renda.</p>
      <Origem id="corretor-demonstracoes" />
      <Demonstracao nome="Do recebido ao que sobra" unidade="R$" formato={centavos} linhas={linhas.map(([n, f], i) => ({ n, l: i > 0 && i < 5 ? 1 : 0, v: casos.map(f) }))} colunas={['Hoje', c.novo.nano ? '2027' : '2027, tributo somado', '2027, tributo dentro'].slice(0, casos.length)} />
      <Secao titulo="Do recebido ao que sobra em 2027">
        <Cascata formato={centavos} passos={linhas.map(([n, f], i): Passo => [n, f(escolhido), i === 0 || i === 5])} />
        <p className="apoio">INSS e imposto de renda usam as tabelas de 2026, porque as de 2027 não foram localizadas. O livro-caixa pode reduzir o imposto e não entra na conta. Muitos municípios cobram ISS fixo do autônomo, menor que 5%.</p>
      </Secao>
      <DeOndeVem ids={['pessoa-fisica-hoje', 'nanoempreendedor', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido']} />
    </>
  );
}

const OUTROS = dados.demais_regimes;
const MISTURA = exemplos.mistura_da_corretora;
const linhaDe = (tabela: LinhaDemonstracao[], nome: string) => {
  const r = tabela.find((x) => x.n === nome);
  if (!r) throw new Error(`Linha ${nome} não está na demonstração`);
  return r.v;
};
const COLUNA: Record<Exclude<Regime, 'pf' | 'real'>, number> = { simples: 1, hibrido: 2, presumido: 4 };

/** Divide a receita do ano entre os produtos vendidos. A proporção é inventada e o tributo segue a receita. */
function PorProduto({ receita, hoje, novo }: { receita: number; hoje: number; novo: number }) {
  const linhas = MISTURA.map(({ ramo: codigo, parte }) => ({ n: ramo(codigo).nome, l: 1, v: [receita * parte, -hoje * parte, (receita - hoje) * parte, -novo * parte, (receita - novo) * parte] }));
  const total = linhas[0].v.map((_, i) => linhas.reduce((s, x) => s + x.v[i], 0));
  return (
    <Secao titulo="A receita do ano, produto a produto" intro="Uma mistura inventada de dez seguros. O tributo da corretora incide sobre a comissão e não muda de um seguro para outro. O que muda é quanto cada um traz de receita.">
      <Demonstracao nome="Receita do ano por produto" unidade="R$" formato={inteiro} linhas={[...linhas, { n: 'Total', l: 0, v: total }]} colunas={['Comissão líquida', 'Tributos, 2026', 'Fica, 2026', 'Tributos, 2027', 'Fica, 2027']} sombreadas={[3, 4]} />
    </Secao>
  );
}

function Construida({ regime }: { regime: keyof typeof COLUNA }) {
  const j = COLUNA[regime];
  const v = (n: string) => linhaDe(OUTROS.dre, n)[j];
  const balanco = OUTROS.bal[regime];
  const abertas = ['Salários, encargos e benefícios', 'Pró-labore', 'Repasse a parceiros'].reduce((s, n) => s + v(n), 0);
  return (
    <>
      <h2>DRE e balanço da GCS Corretora, regime a regime</h2>
      <p>A GCS Corretora é fictícia. Aqui ela fatura R$ 612 mil por ano, no modelo do CFC, com valores inventados. Receita e despesas são iguais em todas as colunas. Com IR, CSLL e INSS incluídos, aqui os regimes podem ser comparados. A coluna sombreada é o regime escolhido. O ISS é de 5%.</p>
      <Origem id="corretor-demonstracoes" />
      <Destaques
        itens={[
          { valor: reais(linhaDe(OUTROS.dre, 'Lucro líquido')[1]), texto: 'de lucro no Simples em 2027, igual ao de 2026', grau: 'projecao' },
          { valor: reais(OUTROS.lucro_absorvendo[2]), texto: 'no Simples híbrido, se a corretora absorver o tributo', grau: 'projecao' },
          { valor: reais(OUTROS.lucro_absorvendo[4]), texto: 'no presumido em 2027, se absorver o tributo', grau: 'projecao' },
        ]}
      />
      <Secao titulo={`Da comissão ao lucro, ${OUTROS.cols[j]}`}>
        <Cascata
          formato={inteiro}
          passos={[
            ['Comissões', v('Comissões'), true],
            ['Estornos', v('Estornos de comissão')],
            ['Tributos sobre a receita', v('Tributos sobre a receita')],
            ['Pessoal e pró-labore', v('Salários, encargos e benefícios') + v('Pró-labore')],
            ['Repasse a parceiros', v('Repasse a parceiros')],
            ['Outras despesas', v('Despesas') - abertas],
            ...(v('IRPJ e CSLL') ? [['IRPJ e CSLL', v('IRPJ e CSLL')] as Passo] : []),
            ['Lucro líquido', v('Lucro líquido'), true],
          ]}
        />
      </Secao>
      <Secao titulo="Demonstração do resultado">
        <Demonstracao nome="Demonstração do resultado" unidade="R$" formato={inteiro} linhas={OUTROS.dre} colunas={OUTROS.cols} sombreadas={[j]} />
        <p className="apoio">Nas colunas com tributo por fora, a DRE supõe que a companhia o paga além da comissão. São R$ {num(OUTROS.por_fora[2])} por ano no Simples híbrido e R$ {num(OUTROS.por_fora[4])} no presumido. Colunas de 2027 supõem doze meses de regra nova, sem créditos de compras.</p>
      </Secao>
      <PorProduto receita={v('Comissões') + v('Estornos de comissão')} hoje={-linhaDe(OUTROS.dre, 'Tributos sobre a receita')[regime === 'presumido' ? 3 : 0]} novo={-v('Tributos sobre a receita')} />
      <Secao titulo={`Balanço patrimonial, ${NOMES_REGIME[regime]}`}>
        <Balanco {...balanco} colunas={['Dez/2026', 'Dez/2027']} unidade="R$" formato={inteiro} />
        <p className="apoio">Supõe R$ {num(balanco.dist)} de lucro distribuído em 2027 e pagamento de R$ 8 mil do empréstimo.{OUTROS.por_fora[j] ? ' A comissão a receber e o tributo a recolher incluem IBS e CBS cobrados por fora.' : ''}</p>
      </Secao>
      <DeOndeVem ids={['gcs-corretora-pequena', 'simples-aliquota', 'pis-cofins-presumido', 'aliquota-da-corretagem', 'iss-fora-da-base', 'contas-do-corretor']} />
    </>
  );
}

function Balanco({ ativo, passivo, colunas, unidade, formato }: { ativo: LinhaDemonstracao[]; passivo: LinhaDemonstracao[]; colunas: string[]; unidade?: string; formato?: (x: number) => string }) {
  return (
    <div className="lado">
      <div><h4 style={{ margin: 0 }}>Ativo</h4><Demonstracao nome="Ativo" linhas={ativo} colunas={colunas} unidade={unidade} formato={formato} /></div>
      <div><h4 style={{ margin: 0 }}>Passivo e patrimônio</h4><Demonstracao nome="Passivo e patrimônio" linhas={passivo} colunas={colunas} unidade={unidade} formato={formato} /></div>
    </div>
  );
}

function LucroReal() {
  const g = dados.lucro_real;
  const x = g.ef;
  const v = (n: string) => linhaDe(g.dre, n)[1];
  const abertas = ['Pessoal, encargos e benefícios', 'Serviços de terceiros', 'Repasse de comissão', 'Depreciação e amortização'].map((n): Passo => [n, v(n)]);
  return (
    <>
      <h2>DRE e balanço da GCS Corretora no lucro real</h2>
      <p>A GCS Corretora é fictícia. Neste regime ela é maior, com receita inventada de R$ 96 milhões no ano 2.</p>
      <Origem id="corretor-demonstracoes" />
      <Destaques
        itens={[
          { valor: milhoes(x.rec), texto: 'de receita no ano', grau: 'exemplo' },
          { valor: pct(x.trib / x.rec, 2), texto: 'da receita em tributos sobre serviços' },
          { valor: milhoes(v('Lucro líquido')), texto: 'de lucro no ano' },
        ]}
      />
      <Secao titulo="Da comissão ao lucro, ano 2">
        <Cascata
          passos={[
            ['Receita de serviços', v('Receita de serviços, líquida de cancelamentos'), true],
            ['Tributos sobre serviços', v('Tributos sobre serviços')],
            ...abertas,
            ['Outras, líquidas', v('Custos e despesas operacionais') - abertas.reduce((s, p) => s + p[1], 0)],
            ['Resultado financeiro', v('Resultado financeiro')],
            ['IR e contribuição social', v('Imposto de renda e contribuição social')],
            ['Lucro líquido', v('Lucro líquido'), true],
          ]}
        />
        <p className="apoio">Em R$ mil.</p>
      </Secao>
      <Secao titulo="O efeito da virada nesta corretora" intro="O ano 2 foi recalculado com a alíquota de 2027. No exemplo, os tributos da DRE são 9,25% de PIS e Cofins e 4% de ISS.">
        <dl style={{ maxWidth: 640 }}>
          <Linha nome="Receita do ano" valor={milhoes(x.rec)} graus={['exemplo']} />
          <Linha nome="ISS" valor={milhoes(x.iss)} graus={['exemplo']} nota={`${pct(x.iss / x.rec, 2)} da receita, não muda até 2028`} />
          <Linha nome="PIS e Cofins, 9,25%" valor={milhoes(x.pc)} graus={['exemplo']} nota="sem créditos" />
          <Linha nome="IBS e CBS, 8,85% sem o ISS" valor={milhoes(x.novo)} graus={['projecao']} nota="sem créditos de compras" />
          <Linha nome="Diferença" valor={comSinal(x.novo - x.pc, milhoes)} total />
        </dl>
        <p className="apoio">Parte da queda vem de tirar o ISS da base, o que o STF já garante para PIS e Cofins. No lucro presumido o efeito seria o oposto.</p>
      </Secao>
      <Secao titulo="Demonstração do resultado">
        <Demonstracao nome="Demonstração do resultado" linhas={g.dre} colunas={['Ano 1', 'Ano 2'].map((c) => <>{c}<small>exemplo ilustrativo</small></>)} />
      </Secao>
      <PorProduto receita={x.rec} hoje={x.trib} novo={x.iss + x.novo} />
      <Secao titulo="Balanço patrimonial"><Balanco {...g} colunas={['Ano 1', 'Ano 2']} /></Secao>
      <DeOndeVem ids={['gcs-corretora-lucro-real', 'efeito-na-gcs-corretora', 'pis-cofins-real', 'iss-fora-da-base', 'aliquota-da-corretagem']} />
    </>
  );
}

export function Demonstracoes({ c }: { c: Cenario }) {
  if (c.regime === 'pf') return <PessoaFisica c={c} />;
  return c.regime === 'real' ? <LucroReal /> : <Construida regime={c.regime} />;
}
