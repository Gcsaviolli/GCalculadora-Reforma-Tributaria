import lancamentos from '@dados/gcs/lancamentos_seguradora.json';
import classificacao from '@dados/classificacao_receita.json';
import { useState } from 'react';
import { Cascata, Diario } from '../../componentes/graficos';
import { CampoProduto } from '../../componentes/Produtos';
import { CampoNumero, DeOndeVem, Destaques, Guia, Linha, Origem, Secao, Selo, useNumero } from '../../componentes/ui';
import { calcularApolice } from '../../motor/companhia';
import { produto as produtoDe, ramo } from '../../comum/catalogos';
import { mais, menos, num, pct, reais } from '../../comum/formato';

const CONTAS = lancamentos.contas as Record<string, string>;
export const contaSusep = (codigo: string) => ({ codigo, nome: codigo === '2125111' ? 'Comissões a pagar' : CONTAS[codigo] });
const CLASSE = classificacao.classes['010002'].nome;

export function Produtos() {
  const [codigo, setCodigo] = useState('0531');
  const premio = useNumero(produtoDe('0531').premio);
  const produto = produtoDe(codigo);
  const r = ramo(codigo);
  const indices = r.cenarios.base;
  const credito = r.publico === 'pj';
  const p = premio.valor;
  const x = calcularApolice({ premio: p, indices, iof: r.iof / 100, credito });
  return (
    <>
      <h2>Uma apólice de cada produto, do prêmio ao tributo</h2>
      <p>São 41 apólices inventadas da GCS Seguradora, uma por ramo. Sinistro, comissão, resseguro e reserva também são de exemplo. Escolha o produto e troque o prêmio para testar outra apólice.</p>
      <Origem id="apolice" />
      <div className="controles">
        <CampoProduto
          dica="Quarenta e um ramos, um exemplo em cada."
          valor={codigo}
          mudar={(c) => {
            setCodigo(c);
            premio.mudar(String(produtoDe(c).premio));
          }}
        />
        <CampoNumero rotulo="Prêmio sem tributos (R$)" dica="Prêmio líquido da proposta." campo={premio} min={1} />
      </div>
      <Guia id="apolice" />
      {p > 0 ? (
        <>
          <Destaques
            itens={[
              { valor: `${reais(p + x.iof)} para ${reais(p + x.tributo)}`, texto: 'na fatura do cliente, se o prêmio não mudar' },
              { valor: `${reais(x.iof + x.pis_cofins)} para ${reais(x.tributo)}`, texto: 'de tributo ao todo' },
              credito && { valor: reais(x.tributo), texto: 'voltam como crédito para a empresa' },
            ]}
          />
          <p><b>{r.nome}.</b> {produto.contexto}.</p>
          <div className="lado">
            <div>
              <h3>Até fevereiro de 2027</h3>
              <dl>
                <Linha nome="Prêmio" valor={reais(p)} graus={['exemplo']} />
                <Linha nome={`IOF, ${num(r.iof, 2)}%`} valor={reais(x.iof)} graus={['norma']} nota="cobrado do cliente" />
                <Linha nome="Cliente paga" valor={reais(p + x.iof)} total />
                <Linha nome="Sinistros" valor={menos(x.sinistro)} graus={['exemplo']} nota={`${pct(indices[0])} do prêmio neste exemplo`} />
                <Linha nome="Comissão e venda" valor={menos(x.comissao)} graus={['exemplo']} nota={`${pct(indices[1])} do prêmio neste exemplo`} />
                <Linha nome="Custo líquido do resseguro" valor={reais(-x.resseguro_liquido)} graus={['exemplo']} nota="cessão menos recuperação" />
                <Linha nome="PIS e Cofins, 4,65%" valor={menos(x.pis_cofins)} graus={['norma']} nota="sobre prêmio retido menos sinistro retido" />
                <Linha nome="Sobra para despesas e lucro" valor={reais(x.sobra_hoje)} total />
              </dl>
            </div>
            <div>
              <h3>De março em diante</h3>
              <dl>
                <Linha nome="Prêmio" valor={reais(p)} />
                <Linha nome="Rendimento das reservas" valor={mais(x.rendimento)} graus={credito ? [] : ['estimativa']} nota={credito ? 'não calculado para segurado com crédito' : 'entra na base'} />
                <Linha nome="Sinistros" valor={credito ? 'não deduz' : menos(x.sinistro)} graus={['norma']} nota={credito ? 'porque o segurado toma crédito' : ''} />
                <Linha nome="Comissão e venda" valor={menos(x.comissao)} />
                <Linha nome="Margem tributada" valor={reais(x.base)} total />
                <Linha nome="IBS e CBS, 10,85%" valor={reais(x.tributo)} graus={['norma']} nota="cobrados do cliente, fora da receita" />
                <Linha nome="Cliente paga" valor={reais(p + x.tributo)} total />
                <Linha nome="Sobra para despesas e lucro" valor={reais(x.sobra_nova)} nota="sem PIS e Cofins" total />
              </dl>
            </div>
          </div>
          <Secao titulo="Para onde vai o prêmio em 2027">
            <Cascata formato={(v) => num(v, 2).replace('-', '− ')} passos={[['Cliente paga', p + x.tributo, true], ['IBS e CBS', -x.tributo], ['Sinistros', -x.sinistro], ['Comissão e venda', -x.comissao], ['Resseguro líquido', -x.resseguro_liquido], ['Sobra para despesas e lucro', x.sobra_nova, true]]} />
            <p className="apoio">
              Código da operação na tabela da Receita: 010002, {CLASSE.toLowerCase()}. Serviço na nomenclatura: {produto.nbs.replace(/^(.)(....)(..)(..)$/, '$1.$2.$3.$4')}, {produto.nbs_nome.toLowerCase()}. <Selo grau="interpretacao" />A ligação entre este ramo e a nomenclatura.
            </p>
          </Secao>
          <Secao titulo="Os lançamentos desta apólice em 2027" intro="Vigência inteira somada, com o sinistro de exemplo do ramo. Contas do plano da SUSEP.">
            <Diario itens={x.lancamentos} conta={contaSusep} />
          </Secao>
        </>
      ) : (
        <p className="erro">Digite um prêmio maior que zero.</p>
      )}
      <DeOndeVem ids={['indices-dos-ramos', 'iof-de-hoje', 'pis-cofins-de-hoje', 'premio-e-faturamento', 'comissao-nao-reduz-pis-cofins', 'base-e-a-margem', 'aliquota-do-seguro', 'sinistro-ocorrido', 'rendimento-das-reservas', ...(credito ? ['credito-do-segurado'] : []), 'codigo-do-seguro', 'contas-susep', 'contas-da-cbs', 'inicio-em-marco']} />
    </>
  );
}
