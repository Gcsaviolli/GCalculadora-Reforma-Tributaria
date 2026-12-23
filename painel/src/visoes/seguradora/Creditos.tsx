import creditos from '@regras/creditos.json';
import { useState } from 'react';
import { CampoProduto } from '../../componentes/Produtos';
import { CampoLista, CampoNumero, DeOndeVem, Destaques, Fontes, Guia, Linha, Origem, Secao, Selos, useNumero } from '../../componentes/ui';
import { r2 } from '../../motor/base';
import { simularContrato } from '../../motor/companhia';
import { produto, ramo, type Fonte, type Grau } from '../../comum/catalogos';
import { menos, reais } from '../../comum/formato';

interface Destino {
  tipo: string;
  texto: string;
  detalhe?: string;
}

function Celula({ destino, coluna }: { destino: Destino; coluna: string }) {
  return (
    <td data-c={coluna}>
      <span className={`destino ${destino.tipo}`}>{destino.texto}</span>
      {destino.detalhe && <small>{destino.detalhe}</small>}
    </td>
  );
}

interface LinhaTabela {
  situacao: string;
  detalhe?: string;
  destinos: Destino[];
  regra?: string;
  graus?: string[];
  fontes?: Fonte[];
}

function Tabela({ colunas, linhas, classe }: { colunas: string[]; linhas: LinhaTabela[]; classe: string }) {
  return (
    <table className={classe}>
      <thead><tr>{colunas.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.situacao + (l.detalhe ?? '')}>
            <th scope="row">{l.situacao}{l.detalhe && <small className="apoio">{l.detalhe}</small>}</th>
            {l.destinos.map((d, i) => <Celula key={i} destino={d} coluna={colunas[i + 1]} />)}
            {l.regra && (
              <td className="regra">
                {l.regra}
                <small><Selos graus={(l.graus ?? []) as Grau[]} /><Fontes fontes={l.fontes ?? []} /></small>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type SimNao = 'sim' | 'nao';

/** Contrato de exemplo do produto: prêmio, sinistro e comissão inventados. */
function contrato(codigo: string) {
  const { premio } = produto(codigo);
  const [sinistro, comissao] = ramo(codigo).cenarios.base;
  return { premio, sinistro: r2(premio * sinistro), comissao: r2(premio * comissao) };
}

function Simulador() {
  const [codigo, setCodigo] = useState('0118');
  const abertura = contrato(codigo);
  const premio = useNumero(abertura.premio);
  const sinistro = useNumero(abertura.sinistro);
  const comissao = useNumero(abertura.comissao);
  const [empresa, setEmpresa] = useState<SimNao>('sim');
  const [identificado, setIdentificado] = useState<SimNao>('sim');
  const [regular, setRegular] = useState<SimNao>('sim');
  const [reparo, setReparo] = useState<SimNao>('nao');
  const trocar = (c: string) => {
    const x = contrato(c);
    setCodigo(c);
    setEmpresa(ramo(c).publico === 'pf' ? 'nao' : 'sim');
    premio.mudar(String(x.premio));
    sinistro.mudar(String(x.sinistro));
    comissao.mudar(String(x.comissao));
  };
  const comCredito = empresa === 'sim';
  const x = simularContrato({ premio: premio.valor, sinistro: sinistro.valor, comissao: comissao.valor, segurado_com_credito: comCredito, identificado: identificado === 'sim', corretor_regular: regular === 'sim', reparo: reparo === 'sim' });
  const explicacao =
    x.margem < 0
      ? 'As deduções passam do prêmio. A base negativa abate meses seguintes por até cinco anos.'
      : !comCredito
        ? 'O tributo é custo final do segurado. Por isso a lei deduz comissão e sinistro, e nenhum dos dois gera crédito.'
        : identificado === 'sim'
          ? `O segurado recupera o tributo do prêmio e os ${reais(x.tributo_comissao)} pagos pelo corretor. A companhia deduz a comissão e não credita nada dela.`
          : `A comissão não deduz, a fatura sobe e o segurado recupera tudo. Os ${reais(x.tributo_comissao)} do corretor ficam como crédito da companhia, e não do segurado.`;
  const deducao = (nome: string, v: number) => <Linha nome={nome} valor={v ? menos(v) : 'não deduz'} nota={v ? 'deduz' : ''} />;
  return (
    <Secao id="cr-sim" titulo="Quem fica com o crédito em um contrato" intro="Valores de exemplo. Comissão e sinistro entram pelo total pago, já com o tributo de quem vendeu.">
      <div className="controles">
        <CampoProduto dica={`${produto(codigo).contexto}.`} valor={codigo} mudar={trocar} />
        <CampoNumero rotulo="Prêmio sem tributo (R$)" dica="Prêmio comercial, sem IOF nem CBS." campo={premio} min={1} />
        <CampoNumero rotulo="Sinistro pago (R$)" dica="Valor pago no contrato, sem salvados." campo={sinistro} />
        <CampoNumero rotulo="Comissão paga (R$)" dica="Total pago ao corretor." campo={comissao} />
      </div>
      <div className="controles">
        <CampoLista rotulo="Segurado" dica="Só empresa no regime regular toma crédito." largo valor={empresa} mudar={setEmpresa} opcoes={[['sim', 'Empresa com crédito'], ['nao', 'Sem crédito']]} />
        {comCredito && <CampoLista rotulo="Segurado na DeRE" dica="Informado na declaração mensal da companhia." largo valor={identificado} mudar={setIdentificado} opcoes={[['sim', 'Identificado'], ['nao', 'Contrato não permite identificar']]} />}
        <CampoLista rotulo="Corretor" dica="Está na nota que o corretor emite." largo valor={regular} mudar={setRegular} opcoes={[['sim', 'Regime regular ou Simples híbrido'], ['nao', 'Simples, tudo no DAS']]} />
        <CampoLista rotulo="Sinistro pago em" dica="Dinheiro ou serviço contratado." largo valor={reparo} mudar={setReparo} opcoes={[['nao', 'Dinheiro'], ['sim', 'Reparo contratado pela companhia']]} />
      </div>
      <Guia id="simulador" />
      {premio.valor > 0 ? (
        <>
          <Destaques
            itens={[
              { valor: reais(x.debito), texto: 'de IBS e CBS na fatura do segurado' },
              { valor: reais(x.credito_companhia), texto: 'de crédito para a companhia' },
              { valor: reais(x.segurado_credita), texto: 'de crédito para o segurado' },
              x.credito_reparo_em_discussao > 0 && { valor: `até ${reais(x.credito_reparo_em_discussao)}`, texto: 'de crédito em discussão, do reparo' },
            ]}
          />
          <p>{explicacao}</p>
          <div className="lado">
            <div>
              <h3>Companhia</h3>
              <dl>
                <Linha nome="Prêmio" valor={reais(premio.valor)} />
                {deducao('Comissão', x.deduz_comissao)}
                {deducao('Sinistro', x.deduz_sinistro)}
                <Linha nome="Margem tributada" valor={reais(x.base)} total />
                <Linha nome="IBS e CBS, 10,85%" valor={reais(x.debito)} graus={['norma']} nota="cobrados do segurado, fora da receita" />
                <Linha nome="Crédito da comissão" valor={x.credito_companhia ? menos(x.credito_companhia) : 'não há'} graus={['norma']} nota={x.deduz_comissao ? 'porque a comissão já deduziu' : ''} />
                <Linha nome={x.a_recolher < 0 ? 'Saldo credor' : 'A recolher'} valor={reais(Math.abs(x.a_recolher))} nota="sem créditos de outras compras" total />
                <Linha nome="Sobra para despesas e lucro" valor={reais(x.sobra)} nota="prêmio menos sinistro e comissão, mais o crédito" total />
                {x.credito_reparo_em_discussao > 0 && <Linha nome="Se o reparo gerar crédito" valor={reais(x.sobra + x.credito_reparo_em_discussao)} graus={['interpretacao']} nota="oficina e peças à alíquota geral de 10,5%" />}
              </dl>
            </div>
            <div>
              <h3>Segurado</h3>
              <dl>
                <Linha nome="Paga" valor={reais(x.segurado_paga)} nota="prêmio mais IBS e CBS" />
                <Linha nome="Crédito do prêmio" valor={comCredito ? menos(x.debito) : 'não há'} />
                <Linha nome="Crédito da corretagem" valor={comCredito && identificado === 'sim' ? menos(x.tributo_comissao) : 'não há'} graus={['norma']} nota={comCredito && identificado === 'nao' ? 'falta a identificação do segurado' : ''} />
                <Linha nome="Custo final do seguro" valor={reais(x.custo_segurado)} total />
              </dl>
            </div>
          </div>
        </>
      ) : (
        <p className="erro">Digite um prêmio maior que zero.</p>
      )}
    </Secao>
  );
}

const ATALHOS: [string, string][] = [['cr-sim', 'Simular um contrato'], ['cr-cor', 'Comissão'], ['cr-sin', 'Sinistro'], ['cr-seg', 'Segurado'], ['cr-com', 'Compras'], ['cr-par', 'Particularidades']];

export function Creditos() {
  return (
    <>
      <h2>O que deduz, o que gera crédito e o que não faz nada</h2>
      <p>Cada gasto da companhia tem um de três destinos: reduz a base, vira crédito ou não tem efeito. O mesmo valor nunca deduz e credita. O tipo de segurado decide quase tudo.</p>
      <Origem id="creditos" />
      <p className="atalhos">
        {ATALHOS.map(([id, nome]) => (
          <button type="button" className="elo" key={id} onClick={() => document.getElementById(id)?.scrollIntoView()}>{nome}</button>
        ))}
      </p>
      <Tabela classe="quadro matriz" {...creditos.matriz} />
      <p className="apoio">
        <Selos graus={['norma', 'estimativa']} />
        Valores de 2027 e 2028. Deduzir R$ 100 reduz o tributo em R$ 10,85 quando o preço acompanha a redução. Se o total cobrado do cliente já está fechado, a fórmula do regulamento devolve R$ 9,79. O crédito supõe ISS de 5% no corretor, fornecedor no regime regular e, no Simples, corretora de R$ 600 mil por ano.
      </p>
      <Simulador />
      {creditos.tabelas.map((t) => (
        <Secao key={t.id} id={`cr-${t.id}`} titulo={t.titulo} intro={t.introducao}>
          <Tabela classe={t.colunas.length === 3 ? 'quadro tres-colunas' : 'quadro'} colunas={t.colunas} linhas={t.linhas} />
        </Secao>
      ))}
      <Secao id="cr-par" titulo="Outras particularidades do seguro">
        <div className="colunas">
          {creditos.particularidades.map((p) => (
            <div key={p.titulo}>
              <h4>{p.titulo}</h4>
              <p>{p.texto}<small><Selos graus={p.graus as Grau[]} /><Fontes fontes={p.fontes} /></small></p>
            </div>
          ))}
        </div>
      </Secao>
      <DeOndeVem ids={['deduzir-ou-creditar', 'sinistro-conforme-segurado', 'comissao-de-quem-credita', 'credito-sobre-corretagem', 'estipulante', 'reparo-contratado', 'uso-pessoal', 'garantia-e-coletivo', 'salvados', 'resseguro-cedido', 'base-negativa', 'quando-nasce-o-credito', 'quanto-vale-deduzir', 'aliquota-geral', 'exportacao-e-carga', 'aliquota-do-seguro']} />
    </>
  );
}
