import { useState, type ReactNode } from 'react';
import { Abas } from '../../componentes/Abas';
import { Abertura } from '../../componentes/Abertura';
import { CampoLista, CampoNumero, Segmento, useNumero } from '../../componentes/ui';
import { montarCenario, noSimples, tomaCredito, type Cenario } from '../../comum/comissao';
import type { PropsVisao } from '../../comum/rotas';
import { simplesNacional, type Modo, type Regime } from '../../motor/corretor';
import { Nota } from './Nota';
import { SeuRegime } from './SeuRegime';
import { VidaDoCorretor } from './Vida';

const COMISSAO_INICIAL: Record<Regime, number> = { pf: 3000, simples: 50000, hibrido: 50000, presumido: 50000, real: 400000 };

export function Corretor({ aba, ir, item, escolher, abrir }: PropsVisao) {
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

  // A lista de ISS por município abre esta tela com a alíquota escolhida: #corretor/calcular/iss-2.5.
  const doMunicipio = item('calcular')?.match(/^iss-(\d(?:\.\d+)?)$/)?.[1];
  const [aplicada, setAplicada] = useState<string>();
  if (doMunicipio !== aplicada) {
    setAplicada(doMunicipio);
    if (doMunicipio) {
      iss.mudar(doMunicipio);
      if (noSimples(regime)) trocarRegime('presumido');
    }
  }

  const cenario = montarCenario({ regime, comissao: comissao.valor, iss: iss.valor / 100, modo, creditoCompras: creditoCompras.valor, creditoPisCofins: creditoPisCofins.valor });
  const issFora = !noSimples(regime) || !!simplesNacional({ receita_anual: 12 * comissao.valor, ano: 2027 })?.iss_fora;
  /** Os mesmos campos servem à nota e ao mês. O que muda em uma aba vale na outra. */
  const comCampos = (f: (c: Cenario) => ReactNode) => (
    <>
      <h2 className="so-leitor">Dados do corretor</h2>
      <div className="controles">
        <Segmento
          titulo="Regime tributário" ajuda={['corretor', 'Regime tributário']}
          dica="Quem define é o cadastro na Receita, não o tamanho."
          quebra
          valor={regime}
          mudar={trocarRegime}
          opcoes={[['pf', 'Pessoa física'], ['simples', 'Simples'], ['hibrido', 'Simples híbrido'], ['presumido', 'Lucro presumido'], ['real', 'Lucro real']]}
        />
        <CampoNumero rotulo="Comissão por mês (R$)" ajuda={['corretor', 'Comissão por mês']} dica="Valor bruto, antes de ISS e estornos." campo={comissao} min={1} />
        {issFora && (
          <div>
            <CampoNumero rotulo="Alíquota de ISS (%)" ajuda={['corretor', 'Alíquota de ISS (%)']} dica="De 2% a 5%, conforme o município." campo={iss} max={5} />
            <button type="button" className="elo" onClick={() => abrir({ visao: 'geral', aba: 'iss' })}>Achar o meu município</button>
          </div>
        )}
        {('erro' in cenario || cenario.novo.destaque > 0) && (
          <CampoLista rotulo="O tributo novo" ajuda={['corretor', 'O tributo novo']} dica="Leia o contrato de corretagem ou pergunte à companhia." largo valor={modo} mudar={setModo} opcoes={[['fora', 'Somado à comissão'], ['dentro', 'Dentro da comissão atual']]} />
        )}
        {tomaCredito(regime) && <CampoNumero rotulo="Crédito das compras em 2027 (R$)" ajuda={['corretor', 'Crédito das compras em 2027']} dica="Some o IBS e a CBS destacados nas notas do mês." campo={creditoCompras} />}
        {regime === 'real' && <CampoNumero rotulo="Crédito de PIS e Cofins hoje (R$)" ajuda={['corretor', 'Crédito de PIS e Cofins hoje']} dica="Só no lucro real. Está na apuração do mês." campo={creditoPisCofins} />}
      </div>
      <div className="secao">{'erro' in cenario ? <p className="erro">{cenario.erro}</p> : f(cenario)}</div>
    </>
  );

  return (
    <>
      <Abertura titulo="A nota do corretor passa a valer dinheiro para os outros" normas={['lc-214', 'lc-227', 'receita-perguntas', 'nfse-anexo8', 'lc-123']} abrir={abrir}>
        {'PIS e Cofins saem da comissão e entram IBS e CBS. O que o corretor paga depende do regime dele. Sem a nota, a companhia não reduz a base. Sem o segurado na nota, a empresa cliente perde crédito.'}
      </Abertura>
      <Abas
        visao="corretor"
        ativa={aba}
        ir={ir}
        conteudo={{
          vida: <VidaDoCorretor item={item('vida')} mudar={(id) => escolher('vida', id)} abrir={abrir} />,
          nota: comCampos((c) => <Nota c={c} />),
          calcular: comCampos((c) => <SeuRegime c={c} />),
        }}
      />
    </>
  );
}
