import { useState } from 'react';
import { BlocoApuracao, Comparacao } from '../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../componentes/ui';
import { calcularPrevidencia } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { ANOS } from '../motor/regras';
import { linhasDePrevidencia, PLANOS } from '../comum/exemplos';
import { passosDaPrevidencia } from '../comum/passos';
import { menos, opcoesDeAno, reais } from '../comum/formato';
import { VisaoVertical } from './Vertical';

const LINHAS = linhasDePrevidencia();
const OPCOES = PLANOS.map((e) => [e.id, e.nome] as const);
const LISTA_ANOS = opcoesDeAno(ANOS);
const INICIAL = PLANOS[0];
const exemplo = calcularPrevidencia(INICIAL);
const porMil = (v: number) => (v / INICIAL.contribuicoes) * 1000;

export function Previdencia({ aba, ir }: { aba: string; ir: (id: string) => void }) {
  const [id, setId] = useState(INICIAL.id);
  const exemploAtual = PLANOS.find((e) => e.id === id)!;
  const { modalidade } = exemploAtual;
  const [ano, setAno] = useState('2027');
  const contribuicoes = useNumero(INICIAL.contribuicoes);
  const provisao = useNumero(INICIAL.fracao_provisao * 100, { max: 100 });
  const encargo = useNumero(INICIAL.encargo_fundo);
  const reversao = useNumero(0);
  const beneficios = useNumero(0);
  const restituicoes = useNumero(0);
  const intermediacao = useNumero(INICIAL.intermediacao);
  const compras = useNumero(INICIAL.compras_pagas);
  const regulares = useNumero(80, { max: 100 });
  const abrir = (novo: string) => {
    const e = PLANOS.find((p) => p.id === novo)!;
    setId(novo);
    contribuicoes.mudar(String(e.contribuicoes));
    provisao.mudar(String(r2(e.fracao_provisao * 100)));
    encargo.mudar(String(e.encargo_fundo));
    reversao.mudar(String(e.reversao_retida));
    beneficios.mudar(String(e.beneficios_risco));
    restituicoes.mudar(String(e.restituicoes));
    intermediacao.mudar(String(e.intermediacao));
    compras.mudar(String(e.compras_pagas));
  };
  const entrada = {
    contribuicoes: contribuicoes.valor,
    fracao_provisao: provisao.valor / 100,
    encargo_fundo: encargo.valor,
    reversao_retida: reversao.valor,
    beneficios_risco: beneficios.valor,
    restituicoes: restituicoes.valor,
    intermediacao: intermediacao.valor,
    compras_pagas: compras.valor,
    fracao_regular: regulares.valor / 100,
    modalidade,
    ano: Number(ano),
  };
  const x = calcularPrevidencia(entrada);
  return (
    <VisaoVertical
      vertical="previdencia_eapc"
      visao="previdencia"
      entidade="GCS Previdência"
      titulo="Na previdência, o tributo recai sobre a taxa, e não sobre a reserva do participante."
      resumo="A parte da contribuição que vira provisão sai da base, e o rendimento das aplicações fica fora. Sobram o carregamento e o encargo do fundo. O cliente não toma crédito, nem quando é empresa."
      abertura={{ nome: `${INICIAL.nome}, exemplo`, antes: porMil(exemplo.hoje), depois: porMil(exemplo.tributo), piora: exemplo.tributo > exemplo.hoje }}
      notaAbertura="PIS e Cofins ou IBS e CBS a cada R$ 1.000 de contribuição, no exemplo desta página, antes do crédito das compras."
      guia="previdencia"
      exemplo={exemploAtual}
      produtos={{ linhas: LINHAS, entrada: 'Contribuições', abrir }}
      aba={aba}
      ir={ir}
      passos={passosDaPrevidencia(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['base-da-previdencia', 'previdencia-rendimento', 'previdencia-sem-credito', 'aliquota-do-seguro', 'pis-cofins-supervisionadas', 'intermediacao-hoje', 'percentuais-das-modalidades', 'cbs-so-abate-cbs', 'aliquota-geral', 'quando-nasce-o-credito', 'divisao-ate-2028']}
      campos={
        <>
          <CampoLista rotulo="Plano de exemplo" dica="Preenche os campos e define a dedução de risco." largo valor={id} mudar={abrir} opcoes={OPCOES} />
          <CampoNumero rotulo="Contribuições e prêmios (R$)" dica="O que entrou no caixa." campo={contribuicoes} />
          <CampoNumero rotulo="Vai para provisão (%)" dica="Total menos o carregamento." campo={provisao} max={100} />
          <CampoNumero rotulo="Encargo do fundo (R$)" dica="Só a parte da entidade." campo={encargo} />
          <CampoNumero rotulo="Reversão retida (R$)" dica="Provisão que virou receita." campo={reversao} />
          <CampoNumero rotulo="Benefícios de risco pagos (R$)" dica="Pecúlio, pensão e invalidez." campo={beneficios} />
          <CampoNumero rotulo="Restituições (R$)" dica="Devolvido ao participante." campo={restituicoes} />
          <CampoNumero rotulo="Intermediação paga (R$)" dica="Com nota." campo={intermediacao} />
          <CampoNumero rotulo="Compras pagas (R$)" dica="Fornecedores, já com o tributo." campo={compras} />
          <CampoNumero rotulo="Fornecedores regulares (%)" dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
          <CampoLista rotulo="Ano" dica="Define a alíquota." largo valor={ano} mudar={setAno} opcoes={LISTA_ANOS} />
        </>
      }
      apuracao={
        <>
          <Comparacao antes={x.hoje} depois={x.efeito_liquido} diferenca={x.diferenca} textoDepois="de IBS e CBS, menos o crédito das compras" />
          <div className="lado">
            <div>
              <h3>Regra atual</h3>
              <dl>
                <Linha nome="Contribuições, encargo e reversão" valor={reais(x.receitas)} />
                <Linha nome="Constituição de provisão" valor={menos(x.provisao)} graus={['norma']} />
                <Linha nome="Restituições" valor={menos(restituicoes.valor)} />
                <Linha nome="PIS e Cofins, 4,65%" valor={reais(x.hoje)} graus={['interpretacao']} nota="intermediação e benefício não deduzem nesta leitura" total />
              </dl>
            </div>
            <BlocoApuracao
              a={x}
              ano={Number(ano)}
              soma={[{ nome: 'Contribuições e prêmios', valor: contribuicoes.valor }, { nome: 'Encargo do fundo', valor: encargo.valor }, { nome: 'Reversão retida', valor: reversao.valor }]}
              deduz={[
                { nome: 'Parcela que vai para provisão', valor: x.provisao },
                { nome: 'Benefícios de risco', valor: x.beneficio_dedutivel },
                { nome: 'Restituições', valor: restituicoes.valor },
                { nome: 'Intermediação', valor: intermediacao.valor },
              ]}
              nota={
                <p className="apoio">
                  {beneficios.valor > 0 && modalidade === 'vgbl' && 'O benefício de risco só deduz em previdência complementar, e por isso ficou fora no VGBL. '}
                  O participante não toma crédito, nem quando é empresa.
                </p>
              }
            />
          </div>
        </>
      }
    />
  );
}
