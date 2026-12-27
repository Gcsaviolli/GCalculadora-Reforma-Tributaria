import { useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { AntesDepois } from '../../componentes/graficos';
import { CampoDeslizante, CampoLista, DeOndeVem, Destaques, Linha, Secao, Selo, useNumero } from '../../componentes/ui';
import { AVISO_COMPANHIA, CLIENTES_INICIAIS, companhiaCom, LINHAS_ATIVO, LINHAS_DRE, LINHAS_PASSIVO, NOMES_GRUPO, PREMISSAS } from '../../comum/companhia';
import { comSinal, milhares, num, opcoesDeAno, pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { aliquotaFinanceira, ANOS } from '../../motor/regras';

const LISTA_ANOS = opcoesDeAno(ANOS);
const milhoes = (x: number) => `${reais(x / 1e6, 1)} milhões`;
const soma = (o: Record<string, number>) => Object.values(o).reduce((s, x) => s + x, 0);

type LinhaDeTabela = { nome: string; valores: number[]; total?: boolean };

/** Demonstração em R$ mil, com a diferença entre as duas regras na última coluna. */
function Tabela({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: LinhaDeTabela[] }) {
  return (
    <table className="demonstracao">
      <caption>{titulo}, em R$ mil</caption>
      <thead><tr><th scope="col">Conta</th>{[...colunas, 'Muda'].map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {linhas.filter((l) => l.valores.some((v) => v !== 0)).map((l) => {
          const muda = Math.round((l.valores.at(-1)! - l.valores.at(-2)!) / 1000) * 1000;
          return (
            <tr key={l.nome} className={l.total ? 'total' : undefined}>
              <th scope="row">{l.nome}</th>
              {l.valores.map((v, i) => <td key={colunas[i]}>{milhares(v)}</td>)}
              <td>{muda ? <b>{comSinal(muda, milhares)}</b> : <span aria-label="Não muda">=</span>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Companhia({ abrir }: { abrir: Abrir }) {
  const inicial = CLIENTES_INICIAIS;
  const pj = useNumero(Math.round(inicial.participacao_pj * 100), { max: 100 });
  const credita = useNumero(Math.round(inicial.pj_com_credito * 100), { max: 100 });
  const indenizacao = useNumero(Math.round(inicial.indenizacao_pj * 100), { min: 1, max: 300 });
  const comissao = useNumero(Math.round(inicial.comissao_pj * 100), { min: 1, max: 300 });
  const [ano, setAno] = useState('2027');
  const fatores = { participacao_pj: pj.valor / 100, pj_com_credito: credita.valor / 100, indenizacao_pj: indenizacao.valor / 100, comissao_pj: comissao.valor / 100 };
  const x = companhiaCom(fatores, Number(ano));
  const ninguem = companhiaCom({ ...fatores, pj_com_credito: 0 }, Number(ano));
  const { apuracao: a, carteira } = x;
  const extra = a.tributo - ninguem.apuracao.tributo;
  const aliquota = pct(aliquotaFinanceira(Number(ano)).total, 2);
  const lucro = [x.hoje.dre.lucro, x.nova.dre.lucro];
  const colunas = ['Começo', 'Fim, hoje', 'Fim, nova'];
  const lado = (qual: 'ativo' | 'passivo', nomes: readonly (readonly [string, string])[], total: string): LinhaDeTabela[] => {
    const saldos = [x.inicio, x.hoje.balanco, x.nova.balanco].map((b) => b[qual] as Record<string, number>);
    return [...nomes.map(([k, nome]) => ({ nome, valores: saldos.map((s) => s[k]) })), { nome: total, valores: saldos.map(soma), total: true }];
  };
  return (
    <>
      <h2>Uma seguradora inteira, em um ano</h2>
      <p><Texto>A GCS Seguradora vende seguro de automóvel para pessoas e empresas. São as mesmas operações nas duas regras. Mude os clientes e veja o tributo, o crédito, o resultado e o balanço.</Texto></p>
      <p className="apoio"><Selo grau="exemplo" />{AVISO_COMPANHIA}</p>

      <Secao titulo="Quem são os clientes">
        <div className="controles">
          <CampoDeslizante rotulo="Prêmio vindo de PJ (%)" dica="O resto vem de pessoa física." campo={pj} max={100} passo={5} />
          <CampoDeslizante rotulo="PJ que toma crédito (%)" dica="Do prêmio de PJ, a parte no regime regular." campo={credita} max={100} passo={5} />
          <CampoDeslizante rotulo="Indenização da PJ (PF = 100)" dica="115 é 15% a mais que a PF, por real de prêmio." campo={indenizacao} max={200} passo={5} />
          <CampoDeslizante rotulo="Comissão da PJ (PF = 100)" dica="85 é 15% a menos que a PF, por real de prêmio." campo={comissao} max={200} passo={5} />
          <CampoLista rotulo="Ano da regra nova" dica="Define a alíquota." largo valor={ano} mudar={setAno} opcoes={LISTA_ANOS} />
        </div>
        <Destaques
          itens={[
            { valor: milhoes(a.credito_usado), texto: 'de crédito que a companhia toma nas compras' },
            { valor: milhoes(carteira.credito_concedido), texto: 'de crédito que ela concede aos clientes PJ' },
          ]}
        />
        <AntesDepois itens={[{ nome: 'Tributo do ano, menos o crédito das compras', antes: a.hoje, depois: a.a_recolher, piora: a.a_recolher > a.hoje }]} nota={`Hoje são ${milhoes(a.iof_hoje)} de IOF e ${milhoes(a.pis_cofins_hoje)} de PIS e Cofins.`} />
      </Secao>

      <Secao titulo="O crédito nos dois sentidos" intro="O que a companhia toma diminui a guia dela. O que ela concede diminui a guia do cliente.">
        <div className="lado">
          <div>
            <h4>A companhia toma</h4>
            <dl>
              <Linha nome="Compras do ano" valor={milhoes(-x.hoje.dre.compras)} nota="serviços de terceiros, instalações e publicidade" />
              <Linha nome="De fornecedor no regime regular" valor={pct(PREMISSAS.fracao_regular, 0)} graus={['estimativa']} nota="o resto não dá o crédito cheio, e a conta deixa de fora" />
              <Linha nome="Crédito tomado" valor={milhoes(a.credito_compras)} total />
            </dl>
            <p className="apoio">Pessoal não gera crédito. As despesas diversas ficaram fora por cautela. A comissão reduz a base e por isso não credita.</p>
          </div>
          <div>
            <h4>A companhia concede</h4>
            <dl>
              <Linha nome="Margem dos clientes PJ com crédito" valor={milhoes(carteira.grupos[2].base)} graus={['norma']} nota="prêmio menos comissão. A indenização não reduz" />
              <Linha nome={`IBS e CBS, ${aliquota}`} valor={milhoes(carteira.grupos[2].tributo)} graus={['norma']} />
              <Linha nome="Crédito concedido" valor={milhoes(carteira.credito_concedido)} total />
            </dl>
            <p className="apoio">{extra > 0 ? `Se nenhum cliente tomasse crédito, o tributo da companhia seria ${milhoes(extra)} menor, porque toda indenização reduziria a base.` : 'Sem cliente que toma crédito, toda indenização reduz a base.'} A corretagem dá outro crédito ao cliente, que vem da nota da corretora.</p>
          </div>
        </div>
        <button type="button" onClick={() => abrir({ visao: 'geral', aba: 'credito' })}>Ver os 13 perfis de quem toma crédito</button>
      </Secao>

      <Secao titulo="Cada tipo de cliente" intro="Valores do ano, em R$ mil. As duas últimas colunas mostram o que o cliente gasta a cada R$ 100 de prêmio, depois do crédito.">
        <table className="quadro clientes">
          <thead><tr><th scope="col">Cliente</th>{['Prêmio', 'Indenização', 'Comissão', 'IBS e CBS', 'Crédito dele', 'Custa hoje', 'Vai custar'].map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {carteira.grupos.map((g) => {
              const cada = (v: number) => (g.premio > 0 ? reais((100 * v) / g.premio) : 'Sem cliente');
              return (
                <tr key={g.grupo}>
                  <th scope="row">{NOMES_GRUPO[g.grupo][0]}<small>{NOMES_GRUPO[g.grupo][1]}</small></th>
                  <td data-c="Prêmio">{milhares(g.premio)}</td>
                  <td data-c="Indenização">{milhares(g.sinistro)}</td>
                  <td data-c="Comissão">{milhares(g.comissao)}</td>
                  <td data-c="IBS e CBS">{milhares(g.tributo)}</td>
                  <td data-c="Crédito dele">{milhares(g.credito_concedido)}</td>
                  <td data-c="Custa hoje">{cada(g.custo_hoje)}</td>
                  <td data-c="Vai custar"><b>{cada(g.custo_novo)}</b></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Secao>

      <Secao titulo="O resultado do ano" intro={`O lucro vai de ${milhoes(lucro[0])} para ${milhoes(lucro[1])}, se o prêmio sem tributo não cair. PIS e Cofins saem da despesa, e o crédito barateia as compras. IBS e CBS não aparecem aqui, porque não são receita nem despesa.`}>
        <Tabela titulo="Demonstração do resultado" colunas={['Hoje', 'Nova']} linhas={LINHAS_DRE.map(([k, nome]) => ({ nome, valores: [x.hoje.dre[k], x.nova.dre[k]], total: k === 'antes_do_ir' || k === 'lucro' }))} />
      </Secao>
      <Secao titulo="O balanço" intro="As aplicações recebem o caixa que sobrou no ano. Um doze avos do tributo fica a recolher no fim.">
        <Tabela titulo="Ativo" colunas={colunas} linhas={lado('ativo', LINHAS_ATIVO, 'Total do ativo')} />
        <Tabela titulo="Passivo e patrimônio" colunas={colunas} linhas={lado('passivo', LINHAS_PASSIVO, 'Total do passivo e do patrimônio')} />
        <p className="apoio"><Selo grau="estimativa" />{`IR e contribuição social em ${num(PREMISSAS.ir_efetivo * 100)}% do resultado, nas duas regras. De cada R$ 100 de receita financeira, R$ ${num(PREMISSAS.fracao_do_rendimento * 100)} vêm das reservas. O ano novo tem doze meses de IBS e CBS, sem a virada de março.`}</p>
      </Secao>
      <DeOndeVem ids={['companhia-gcs', 'base-e-a-margem', 'aliquota-do-seguro', 'sinistro-conforme-segurado', 'credito-do-segurado', 'comissao-de-quem-credita', 'credito-sobre-corretagem', 'deduzir-ou-creditar', 'aliquota-geral', 'simples-nao-credita', 'quem-nao-e-contribuinte', 'imune-anula-credito', 'rendimento-das-reservas', 'salvados', 'resseguro-cedido', 'contas-da-cbs', 'iof-de-hoje', 'pis-cofins-de-hoje', 'comissao-nao-reduz-pis-cofins']} />
    </>
  );
}
