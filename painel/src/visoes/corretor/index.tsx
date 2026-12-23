import paginas from '@regras/paginas.json';
import { useState } from 'react';
import { Abas } from '../../componentes/Abas';
import { AntesDepois } from '../../componentes/graficos';
import { Impactos } from '../../componentes/Impactos';
import { CodigoDaReceita, Regras } from '../../componentes/Regras';
import { CampoLista, CampoNumero, Guia, Legenda, Lista, Origem, Segmento, useNumero } from '../../componentes/ui';
import { calcularCorretor, simplesNacional, type Modo, type Regime } from '../../motor/corretor';
import { montarCenario, noSimples, tomaCredito, type Cenario } from '../../comum/comissao';
import { Demonstracoes } from './Demonstracoes';
import { Lancamentos } from './Lancamentos';
import { Nota } from './Nota';
import { Produtos } from './Produtos';
import { SeuRegime } from './SeuRegime';

const COMISSAO_INICIAL: Record<Regime, number> = { pf: 3000, simples: 50000, hibrido: 50000, presumido: 50000, real: 400000 };
const FILTRO: Record<Regime, string> = { pf: 'Pessoa', simples: 'Simples', hibrido: 'Híbrido', presumido: 'Presumido', real: 'Real' };

const cargaPorMil = (regime: Regime, ano: number) => calcularCorretor({ comissao: 1000, regime, ano })!.carga;
const ABERTURA = [
  { nome: 'Lucro presumido', antes: cargaPorMil('presumido', 2026), depois: cargaPorMil('presumido', 2027), piora: true },
  { nome: 'Lucro real', antes: cargaPorMil('real', 2026), depois: cargaPorMil('real', 2027), piora: false },
];

export function Corretor({ aba, ir }: { aba: string; ir: (id: string) => void }) {
  const [regime, setRegime] = useState<Regime>('simples');
  const [modo, setModo] = useState<Modo>('fora');
  const comissao = useNumero(COMISSAO_INICIAL.simples);
  const iss = useNumero(5, { max: 5 });
  const creditoCompras = useNumero(0);
  const creditoPisCofins = useNumero(0);

  const trocarRegime = (novo: Regime) => {
    // O exemplo de abertura acompanha o regime. Valor digitado pela pessoa fica como está.
    if (comissao.valor === COMISSAO_INICIAL[regime]) comissao.mudar(String(COMISSAO_INICIAL[novo]));
    setRegime(novo);
  };

  const cenario = montarCenario({ regime, comissao: comissao.valor, iss: iss.valor / 100, modo, creditoCompras: creditoCompras.valor, creditoPisCofins: creditoPisCofins.valor });
  const erro = 'erro' in cenario ? cenario.erro : null;
  const issFora = !noSimples(regime) || !!simplesNacional({ receita_anual: 12 * comissao.valor, ano: 2027 })?.iss_fora;
  const comCenario = (f: (c: Cenario) => React.ReactNode) => ('erro' in cenario ? <p className="erro">{cenario.erro}</p> : f(cenario));

  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div>
            <h1>No Simples a comissão paga quase o mesmo. No lucro presumido, bem mais.</h1>
            <p>Em 1º de março, PIS e Cofins saem da comissão e entram IBS e CBS. O efeito depende do regime do corretor. Escolha o seu abaixo e a página inteira se ajusta.</p>
          </div>
          <AntesDepois itens={ABERTURA} nota="ISS de 5% mais PIS e Cofins ou IBS e CBS, a cada R$ 1.000 de comissão, sem créditos de compras." />
        </div>
      </header>
      <div className="ajustes">
        <div className="miolo">
          <div className="controles">
            <Segmento
              titulo="Regime tributário"
              dica="Quem define é o cadastro na Receita, não o tamanho."
              quebra
              valor={regime}
              mudar={trocarRegime}
              opcoes={[['pf', 'Pessoa física'], ['simples', 'Simples'], ['hibrido', 'Simples híbrido'], ['presumido', 'Lucro presumido'], ['real', 'Lucro real']]}
            />
            <CampoNumero rotulo="Comissão por mês (R$)" dica="Valor bruto, antes de ISS e estornos." campo={comissao} min={1} />
            {issFora && <CampoNumero rotulo="Alíquota de ISS (%)" dica="De 2% a 5%. Veja na sua nota de serviço." campo={iss} max={5} />}
            {(erro || !('erro' in cenario) && cenario.novo.destaque > 0) && (
              <CampoLista rotulo="O tributo novo" dica="Leia o contrato de corretagem ou pergunte à companhia." largo valor={modo} mudar={setModo} opcoes={[['fora', 'Somado à comissão'], ['dentro', 'Dentro da comissão atual']]} />
            )}
            {tomaCredito(regime) && <CampoNumero rotulo="Crédito das compras em 2027 (R$)" dica="Some o IBS e a CBS destacados nas notas do mês." campo={creditoCompras} />}
            {regime === 'real' && <CampoNumero rotulo="Crédito de PIS e Cofins hoje (R$)" dica="Só no lucro real. Está na apuração do mês." campo={creditoPisCofins} />}
          </div>
          <Guia id="corretor" />
          <Legenda />
        </div>
      </div>
      <Abas
        visao="corretor"
        ativa={aba}
        ir={ir}
        conteudo={{
          regime: comCenario((c) => <SeuRegime c={c} />),
          produtos: comCenario((c) => <Produtos c={c} />),
          nota: comCenario((c) => <Nota c={c} />),
          lancamentos: comCenario((c) => <Lancamentos c={c} />),
          demonstracoes: comCenario((c) => <Demonstracoes c={c} />),
          impactos: (
            <>
              <h2>O que muda para o corretor, ponto a ponto</h2>
              <p>Só aparecem os pontos que valem para o regime escolhido no topo. Toque para abrir.</p>
              <Origem id="corretor-impactos" />
              <Impactos vertical="corretores" filtro={FILTRO[regime]} />
            </>
          ),
          fontes: (
            <Regras vertical="corretores" titulo="De onde vem cada conta do corretor">
              <CodigoDaReceita />
              <div className="grupo">
                <h3>O que ficou de fora</h3>
                <Lista itens={paginas.fora_corretor} />
              </div>
            </Regras>
          ),
        }}
      />
    </>
  );
}
