import corretores from '@regras/verticais/corretores.json';
import { useState } from 'react';
import { DeOndeVem, Linha } from '../../componentes/ui';
import { r2, tributo } from '../../motor/base';
import { calcularNota } from '../../motor/corretor';
import { aliquotaCorretagem, aliquotaFinanceira, seis } from '../../motor/regras';
import type { Cenario } from '../../comum/comissao';
import { num, pct, reais } from '../../comum/formato';
import { produtosDe, somar } from '../../comum/vidas';

/** Uma nota por contrato: a primeira comissão de cada seguro da visão Seguradora. */
const INICIAIS = produtosDe('seguradora').map((p) => ({ id: p.id, nome: p.nome, quem: p.quem, comissao: String(p.id === 'habitacional' ? r2(somar(p)('comissao') / 82) : p.etapas.flatMap((e) => e.movimentos).find(([c]) => c === 'comissao')![1]) }));
const COLUNAS = ['iss', 'base', 'cbs', 'ibs', 'total'] as const;
const { nota_fiscal: CAMPOS } = corretores.parametros;
const IBS = aliquotaFinanceira(2027).ibs!;
const ALIQUOTA = aliquotaCorretagem(2027);

function Resumo({ c, notas, digitado }: { c: Cenario; notas: ReturnType<typeof calcularNota>[]; digitado: number }) {
  if (c.novo.destaque && c.modo === 'dentro') return <p>O valor digitado já contém o tributo. A página separa a comissão e o que é IBS e CBS.</p>;
  if (c.novo.destaque) {
    const soma = r2(notas.reduce((s, n) => s + n.cbs + n.ibs, 0));
    const base = r2(notas.reduce((s, n) => s + n.base, 0));
    const unica = r2(tributo(base, seis(ALIQUOTA - IBS)) + tributo(base, IBS));
    const centavos = Math.abs(Math.round((soma - unica) * 100));
    return (
      <p>
        As {notas.length} notas somam {reais(soma)} de tributo. Uma conta única sobre o total daria {reais(unica)}
        {centavos ? `, ${centavos} centavo${centavos > 1 ? 's' : ''} de diferença. Vale a soma das notas, que é a regra do código oficial.` : '. Aqui os dois batem, e em carteiras maiores podem diferir por centavos.'}
      </p>
    );
  }
  if (c.regime === 'simples') {
    const fracao = c.novo.credito_cliente / c.novo.valor;
    return <p>No Simples a nota não soma tributo ao preço. Ela informa o crédito do cliente: {pct(fracao, 2)} da comissão, ou {reais(digitado * fracao)} nestas {notas.length}.</p>;
  }
  return <p>Abaixo do limite, a pessoa física não destaca IBS nem CBS. A dispensa de CNPJ e nota já vale para a CBS, mas para o IBS só começa em 2029.</p>;
}

export function Nota({ c }: { c: Cenario }) {
  const [linhas, setLinhas] = useState(INICIAIS);
  const valores = linhas.map((x) => Math.max(0, Number(x.comissao) || 0));
  const iss = c.novo.iss_da_base;
  const notas = valores.map((comissao) => calcularNota({ comissao, regime: c.regime, modo: c.modo, iss_da_base: iss, destaca: c.novo.destaque > 0 }));
  const digitado = r2(valores.reduce((s, v) => s + v, 0));
  const noDas = c.regime === 'simples';
  return (
    <>
      <h2>A nota da comissão, preenchida</h2>
      <p>Cada negócio pede uma nota. As linhas abaixo são os contratos de exemplo. Troque pelas comissões do seu extrato. A página calcula cada nota de março de 2027 com o arredondamento do código aberto da Receita e os campos fiscais da corretagem.</p>
      <div className="rolavel" tabIndex={0} role="region" aria-label="Notas de comissão">
        <table className="lancamentos nota-linhas">
          <thead>
            <tr><th scope="col">Apólice</th><th scope="col">Comissão (R$)</th><th scope="col" className="valor">ISS</th><th scope="col" className="valor">Base</th><th scope="col" className="valor">CBS 8,75%</th><th scope="col" className="valor">IBS 0,10%</th><th scope="col" className="valor">Total da nota</th></tr>
          </thead>
          <tbody>
            {linhas.map(({ id, nome, quem, comissao }, i) => (
              <tr key={id}>
                <td>{nome}<small className="apoio">{quem}</small></td>
                <td><input type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Comissão, ${nome}`} value={comissao} onChange={(e) => setLinhas(linhas.map((x) => (x.id === id ? { ...x, comissao: e.target.value } : x)))} /></td>
                {COLUNAS.map((k) => <td key={k} className="valor">{num(notas[i][k], 2)}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td>Soma</td><td>{num(digitado, 2)}</td>{COLUNAS.map((k) => <td key={k} className="valor">{num(r2(notas.reduce((s, n) => s + n[k], 0)), 2)}</td>)}</tr>
          </tfoot>
        </table>
      </div>
      <Resumo c={c} notas={notas} digitado={digitado} />
      <div className="lado">
        <div>
          <h3>Campos da nota</h3>
          <dl>
            <Linha nome="Item do serviço" valor={CAMPOS.item_lc116} nota="corretagem de seguros, LC 116" />
            <Linha nome="NBS" valor={CAMPOS.nbs} nota="agenciamento e corretagem de seguros" />
            <Linha nome="Classificação tributária" valor={noDas ? 'informar crédito' : CAMPOS.classificacao_adotada} nota={noDas ? 'IBS e CBS seguem no DAS' : 'serviços financeiros, alíquota setorial'} />
            <Linha nome="Indicador da operação" valor={CAMPOS.indicador} nota="domicílio de quem adquire" />
            <Linha nome="Tomador" valor="Companhia" nota="quem paga a comissão" />
            <Linha nome="Destinatário" valor="Segurado" nota="um por nota" />
            <Linha nome="Seguro saúde" valor="1.0906.12.00" nota="outra classificação, 011003, fora desta conta" />
          </dl>
        </div>
        <div>
          <h3>Duas fontes oficiais, dois códigos</h3>
          <p>
            A base do <a href="https://github.com/ReceitaFederal/calculadora-rtc-regime-regular">código aberto da Receita</a>, de 26/11/2026, liga a corretagem de seguros ao código {CAMPOS.classificacao_base_receita}, tributação integral. O{' '}
            <a href="https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc/anexo_viii-tabela-correlacao-v01-02-00-20261026.xlsx/@@download/file">Anexo VIII da nota nacional</a>, de 26/10/2026, indica {CAMPOS.classificacao_adotada}, serviços financeiros.
          </p>
          <p>Esta página adota o {CAMPOS.classificacao_adotada}, porque a lei põe a corretagem entre os serviços financeiros e lhe dá a alíquota do seguro. Se o seu sistema copiar só a base do GitHub, ele pode aplicar a alíquota geral.</p>
        </div>
      </div>
      <DeOndeVem ids={['aliquota-da-corretagem', 'iss-fora-da-base', 'arredondamento', 'codigo-da-corretagem', 'uma-nota-por-negocio', 'documento-da-comissao', 'estorno-de-comissao', 'credito-de-quem-paga-comissao']} />
    </>
  );
}
