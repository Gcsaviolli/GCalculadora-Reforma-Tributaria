import corretores from '@regras/verticais/corretores.json';
import { useState } from 'react';
import { CampoLista, CampoNumero, DeOndeVem, Guia, Linha, Origem, useNumero } from '../../componentes/ui';
import { dividir, r2, tributo } from '../../motor/base';
import { calcularEstorno, calcularNota } from '../../motor/corretor';
import { aliquotaCorretagem, aliquotaFinanceira, seis } from '../../motor/regras';
import { comissaoDaApolice, FAMILIAS, produto, RAMOS } from '../../comum/catalogos';
import type { Cenario } from '../../comum/comissao';
import { num, pct, reais } from '../../comum/formato';

const daFamilia = (familia: string) => RAMOS.filter((r) => r.familia === familia).map((r) => ({ codigo: r.codigo, nome: r.nome, comissao: String(comissaoDaApolice(r.codigo)) }));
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

function Rateio({ iss }: { iss: number }) {
  const comissao = useNumero(1000);
  const segurados = useNumero(7, { min: 1, max: 60 });
  const partes = Math.floor(segurados.valor);
  const base = r2(comissao.valor - tributo(comissao.valor, iss));
  const total = tributo(base, ALIQUOTA);
  const parcelas = dividir(total, partes);
  const grupos = [...new Set(parcelas)].map((v) => `${parcelas.filter((x) => x === v).length} de ${reais(v)}`);
  return (
    <div>
      <h3>Dividir uma comissão entre segurados</h3>
      <div className="formulario" style={{ marginTop: 12 }}>
        <CampoNumero rotulo="Comissão do contrato (R$)" dica="Total do contrato coletivo." campo={comissao} min={1} />
        <CampoNumero rotulo="Segurados" dica="De 1 a 60 nesta tela." campo={segurados} min={1} max={60} passo="1" />
      </div>
      {comissao.valor > 0 && (
        <div aria-live="polite">
          <dl>
            <Linha nome="IBS e CBS do contrato" valor={reais(total)} nota={`8,85% de ${reais(base)}, sem o ISS`} />
            <Linha nome="Parcelas" valor={grupos.join(' e ')} nota="os centavos que sobram vão uma a uma" />
            <Linha nome="Soma das parcelas" valor={reais(r2(parcelas.reduce((s, x) => s + x, 0)))} total />
          </dl>
          <p className="apoio">Dividir {reais(total)} por {partes} e arredondar cada parte daria {reais(r2(total / partes) * partes)}.</p>
        </div>
      )}
    </div>
  );
}

function Cancelamento({ iss }: { iss: number }) {
  const comissao = useNumero(1000);
  const meses = useNumero(4, { max: 12 });
  const x = calcularEstorno({ comissao: comissao.valor, meses_de_vigencia: meses.valor, iss_da_base: iss });
  return (
    <div>
      <h3>Apólice cancelada no meio</h3>
      <div className="formulario" style={{ marginTop: 12 }}>
        <CampoNumero rotulo="Comissão recebida (R$)" dica="Comissão cheia da apólice." campo={comissao} min={1} />
        <CampoNumero rotulo="Meses de vigência até cancelar" dica="De 0 a 12." campo={meses} max={12} passo="1" />
      </div>
      {comissao.valor > 0 && (
        <div aria-live="polite">
          <dl>
            <Linha nome="Comissão devolvida" valor={reais(x.comissao_devolvida)} nota={`${num(12 - meses.valor)} de 12 meses`} />
            <Linha nome="IBS e CBS da nota original" valor={reais(x.tributo_original)} />
            <Linha nome="IBS e CBS da comissão que ficou" valor={reais(x.tributo_restante)} />
            <Linha nome="Pago a mais até haver ajuste" valor={reais(x.pago_a_mais)} total />
          </dl>
          <p className="apoio">Conta para quem destaca IBS e CBS. Sem ISS e com 4 meses, o exemplo da Fenacor chega a R$ 88,50 e R$ 29,50.</p>
        </div>
      )}
    </div>
  );
}

export function Nota({ c }: { c: Cenario }) {
  const [familia, setFamilia] = useState(FAMILIAS[0]);
  const [linhas, setLinhas] = useState(() => daFamilia(FAMILIAS[0]));
  const valores = linhas.map((x) => Math.max(0, Number(x.comissao) || 0));
  const trocar = (nova: string) => {
    setFamilia(nova);
    setLinhas(daFamilia(nova));
  };
  const iss = c.novo.iss_da_base;
  const notas = valores.map((comissao) => calcularNota({ comissao, regime: c.regime, modo: c.modo, iss_da_base: iss, destaca: c.novo.destaque > 0 }));
  const digitado = r2(valores.reduce((s, v) => s + v, 0));
  const noDas = c.regime === 'simples';
  return (
    <>
      <h2>A nota da comissão, preenchida</h2>
      <p>Digite as comissões do extrato. A página calcula cada nota de março de 2027 com o arredondamento do código aberto da Receita e os campos fiscais da corretagem.</p>
      <Origem id="nota" />
      <div className="controles"><CampoLista rotulo="Tipo de seguro" dica="Uma nota de exemplo para cada produto." largo valor={familia} mudar={trocar} opcoes={FAMILIAS.map((x) => [x, x] as const)} /></div>
      <Guia id="nota" />
      <div className="rolavel" tabIndex={0} role="region" aria-label="Notas de comissão">
        <table className="lancamentos nota-linhas">
          <thead>
            <tr><th scope="col">Apólice</th><th scope="col">Comissão (R$)</th><th scope="col" className="valor">ISS</th><th scope="col" className="valor">Base</th><th scope="col" className="valor">CBS 8,75%</th><th scope="col" className="valor">IBS 0,10%</th><th scope="col" className="valor">Total da nota</th></tr>
          </thead>
          <tbody>
            {linhas.map(({ codigo, nome, comissao }, i) => (
              <tr key={codigo}>
                <td>{nome}<small className="apoio">{produto(codigo).contexto}</small></td>
                <td><input type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Comissão, ${nome}`} value={comissao} onChange={(e) => setLinhas(linhas.map((x) => (x.codigo === codigo ? { ...x, comissao: e.target.value } : x)))} /></td>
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
      <div className="lado secao">
        <Rateio iss={iss} />
        <Cancelamento iss={iss} />
      </div>
      <DeOndeVem ids={['aliquota-da-corretagem', 'iss-fora-da-base', 'arredondamento', 'codigo-da-corretagem', 'uma-nota-por-negocio', 'estorno-de-comissao', 'credito-de-quem-paga-comissao']} />
    </>
  );
}
