import type { ReactNode } from 'react';
import { PassoAPasso } from '../../componentes/PassoAPasso';
import { ResultadoDoMes } from '../../componentes/ResultadoDoMes';
import { CampoLista, DeOndeVem, Guia } from '../../componentes/ui';
import type { GuiaId } from '../../comum/catalogos';
import { planoDe } from '../../comum/contabil';
import { produtosDe } from '../../comum/vidas';
import type { Passo } from '../../comum/passos';
import type { Lancamento } from '../../motor/base';
import type { Frente } from '../../motor/vida';

export interface PropsCalcular {
  item?: string;
  mudar: (id: string) => void;
}

/** Estrutura das três telas de cálculo: exemplo, campos principais, resultado e, para quem quiser, o detalhe. */
export function Calcular({ frente, perfil, exemplo, abrirExemplo, guia, campos, mais, children, passos, lancamentos, fundamentos }: { frente: Frente; perfil?: string; exemplo: string; abrirExemplo: (id: string) => void; guia: GuiaId; campos: ReactNode; mais: ReactNode; children: ReactNode; passos: Passo[]; lancamentos: Lancamento[]; fundamentos: string[] }) {
  return (
    <>
      <h2>Troque os valores pelos do seu mês</h2>
      <p>A lei apura o total do mês, pelo caixa. A tela abre com a soma de um contrato de exemplo, como se tudo tivesse ocorrido em um mês só.</p>
      <div className="controles">
        <CampoLista rotulo="Começar pelo exemplo" dica="Preenche os campos." largo valor={exemplo} mudar={abrirExemplo} opcoes={produtosDe(frente).map((p) => [p.id, p.nome] as const)} />
        {campos}
      </div>
      <details className="mais-campos">
        <summary>Mais campos</summary>
        <div className="controles">{mais}</div>
      </details>
      {children}
      <PassoAPasso passos={passos} />
      <details className="guia">
        <summary>Ver os lançamentos e o resultado do mês</summary>
        <ResultadoDoMes itens={lancamentos} plano={planoDe(frente, perfil)} />
      </details>
      <Guia id={guia} />
      <DeOndeVem ids={[...fundamentos, 'exemplos-ficticios']} />
    </>
  );
}
