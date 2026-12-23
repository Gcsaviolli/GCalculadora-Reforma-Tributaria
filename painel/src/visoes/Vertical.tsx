import type { ReactNode } from 'react';
import { Abas } from '../componentes/Abas';
import { AntesDepois } from '../componentes/graficos';
import { PassoAPasso } from '../componentes/PassoAPasso';
import { Impactos } from '../componentes/Impactos';
import { TabelaDeProdutos } from '../componentes/Produtos';
import { Regras } from '../componentes/Regras';
import { ResultadoDoMes } from '../componentes/ResultadoDoMes';
import { DeOndeVem, Guia, Legenda, Origem } from '../componentes/ui';
import type { Lancamento } from '../motor/base';
import type { LinhaProduto } from '../comum/exemplos';
import type { GuiaId, Vertical as VerticalId } from '../comum/catalogos';
import type { Passo } from '../comum/passos';
import type { VisaoId } from '../comum/rotas';

export interface PropsVertical {
  vertical: VerticalId;
  visao: VisaoId;
  entidade: string;
  titulo: string;
  resumo: string;
  abertura: { nome: string; antes: number; depois: number; piora: boolean };
  notaAbertura: string;
  guia: GuiaId;
  campos: ReactNode;
  /** Produto que está nos campos e contexto dele, para o texto da apuração. */
  exemplo: { id: string; nome: string; contexto: string };
  produtos: { linhas: LinhaProduto[]; entrada: string; abrir: (id: string) => void };
  apuracao: ReactNode;
  passos: Passo[];
  lancamentos: Lancamento[];
  fundamentos: string[];
  aba: string;
  ir: (id: string) => void;
}

export function VisaoVertical(v: PropsVertical) {
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div><h1>{v.titulo}</h1><p>{v.resumo}</p></div>
          <AntesDepois itens={[v.abertura]} nota={v.notaAbertura} />
        </div>
      </header>
      <div className="ajustes">
        <div className="miolo">
          <div className="controles">{v.campos}</div>
          <Guia id={v.guia} />
          <Legenda />
        </div>
      </div>
      <Abas
        visao={v.visao}
        ativa={v.aba}
        ir={v.ir}
        conteudo={{
          apuracao: (
            <>
              <h2>A apuração do mês</h2>
              <p><b>{v.exemplo.nome}.</b> {v.exemplo.contexto}. Valores inventados da {v.entidade}, que é fictícia. Troque o produto ou os valores nos campos acima.</p>
              <Origem id="demais-verticais" />
              {v.apuracao}
              <PassoAPasso passos={v.passos} />
              <DeOndeVem ids={v.fundamentos} />
            </>
          ),
          produtos: (
            <>
              <h2>Todos os produtos, lado a lado</h2>
              <p>Um exemplo concreto para cada tipo de produto da {v.entidade}. Abra um deles para ver a apuração, os lançamentos e o resultado.</p>
              <Origem id="demais-verticais" />
              <TabelaDeProdutos
                {...v.produtos}
                escolhido={v.exemplo.id}
                abrir={(produto) => {
                  v.produtos.abrir(produto);
                  v.ir('apuracao');
                  document.getElementById(`t-${v.visao}-apuracao`)?.scrollIntoView({ block: 'start' });
                }}
              />
              <DeOndeVem ids={v.fundamentos} />
            </>
          ),
          lancamentos: (
            <>
              <h2>Os lançamentos e o resultado do mês</h2>
              <p>{v.exemplo.nome}, com os mesmos valores da apuração. As contas aparecem pelo nome, porque a SUSEP ainda não criou os códigos de IBS e CBS.</p>
              <Origem id="demais-verticais" />
              <ResultadoDoMes itens={v.lancamentos} />
              <DeOndeVem ids={['lancamentos-sem-codigo', 'cbs-so-abate-cbs', 'quando-nasce-o-credito']} />
            </>
          ),
          impactos: <><h2>O que muda, ponto a ponto</h2><p>Toque para abrir.</p><Impactos vertical={v.vertical} /></>,
          fontes: <Regras vertical={v.vertical} titulo="De onde vem cada conta" />,
        }}
      />
    </>
  );
}
