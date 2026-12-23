import contas from '@regras/contas.json';
import { useState } from 'react';
import { Diario } from '../../componentes/graficos';
import { DeOndeVem, Destaques, Guia, Linha, Origem, Segmento } from '../../componentes/ui';
import { CampoProduto } from '../../componentes/Produtos';
import { r2 } from '../../motor/base';
import { NOMES_REGIME, noSimples, type Cenario } from '../../comum/comissao';
import { comissaoDaApolice, produto, ramo } from '../../comum/catalogos';
import { escalarDiario, saldoDe } from '../../comum/contabil';
import { menos, reais } from '../../comum/formato';

const conta = (k: string) => contas.corretor[k as keyof typeof contas.corretor];

function LivroCaixa({ c }: { c: Cenario }) {
  return (
    <>
      <p>Pessoa física não mantém contabilidade por débito e crédito. O controle é o livro-caixa, com entradas e saídas do mês.</p>
      <Origem id="corretor-lancamentos" />
      <div className="lado">
        {[c.hoje, c.novo].map((x) => (
          <div key={x.ano}>
            <h3>Livro-caixa, {x.ano < 2027 ? 'até fevereiro de 2027' : 'de março em diante'}</h3>
            <dl>
              <Linha nome="Comissão recebida" valor={reais(x.total_pago)} />
              <Linha nome="ISS" valor={menos(x.iss)} />
              {x.recolhe > 0 && <Linha nome="IBS e CBS" valor={menos(x.recolhe)} />}
              <Linha nome="Sobra antes de IR, INSS e despesas" valor={reais(x.liquido)} total />
            </dl>
          </div>
        ))}
      </div>
      <DeOndeVem ids={['pessoa-fisica-hoje', 'nanoempreendedor', 'aliquota-da-corretagem', 'iss-fora-da-base']} />
    </>
  );
}

export function Lancamentos({ c }: { c: Cenario }) {
  const [regra, setRegra] = useState<'hoje' | 'novo'>('novo');
  const [codigo, setCodigo] = useState('mes');
  const titulo = <h2>Um mês de lançamentos da GCS Corretora</h2>;
  if (c.regime === 'pf') return <>{titulo}<LivroCaixa c={c} /></>;
  const comissao = codigo === 'mes' ? c.comissao : comissaoDaApolice(codigo);
  const itens = codigo === 'mes' ? c[regra].lancamentos : escalarDiario(c[regra].lancamentos, comissao / c.comissao);
  const receita = saldoDe(itens, 'sv');
  const deducoes = ['dv', 'ds', 'di', 'dp'].reduce((s, k) => s + saldoDe(itens, k), 0);
  const tributo = itens.flatMap((l) => l.creditos).filter(([k]) => k === 'ib' || k === 'cb').reduce((s, [, v]) => s + v, 0);
  const estornado = itens.find((l) => l.evento === 'Estorno de comissão')?.debitos.filter(([k]) => k !== 'dv').reduce((s, [, v]) => s + v, 0) ?? 0;
  return (
    <>
      {titulo}
      <p>{NOMES_REGIME[c.regime]}, comissão de {reais(comissao)} {codigo === 'mes' ? 'no mês' : `em ${ramo(codigo).nome.toLowerCase()}: ${produto(codigo).contexto.toLowerCase()}`}. A GCS Corretora é fictícia. O corretor não usa o plano de contas da SUSEP. As contas são do plano sugerido pelo CFC para empresas pequenas.</p>
      <Origem id="corretor-lancamentos" />
      <div className="controles"><CampoProduto rotulo="O que lançar" dica="O mês inteiro ou a comissão de uma apólice de exemplo." valor={codigo} mudar={setCodigo} extra={['mes', 'O mês inteiro']} /><Segmento titulo="Regra" valor={regra} mudar={setRegra} opcoes={[['hoje', 'Até fevereiro de 2027'], ['novo', 'De março em diante']]} /></div>
      <Guia id="corretor-lancamentos" />
      <Diario itens={itens} conta={conta} />
      <Destaques
        itens={[
          { valor: reais(-receita), texto: 'de receita bruta' },
          { valor: reais(r2(-receita - deducoes)), texto: 'de receita líquida' },
          { valor: reais(r2(tributo - estornado)), texto: 'de IBS e CBS que só passam pelo balanço' },
        ]}
      />
      <DeOndeVem ids={['contas-do-corretor', ...(noSimples(c.regime) ? ['simples-aliquota'] : regra === 'novo' ? ['aliquota-da-corretagem'] : [c.regime === 'real' ? 'pis-cofins-real' : 'pis-cofins-presumido']), 'iss-fora-da-base', 'estorno-de-comissao', 'creditos-das-compras']} />
    </>
  );
}
