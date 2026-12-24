import { useState } from 'react';
import { BlocoApuracao, Comparacao } from '../../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../../componentes/ui';
import { menos, opcoesDeAno, reais } from '../../comum/formato';
import { passosDaPrevidencia } from '../../comum/passos';
import { escolher, mesDaPrevidencia, produtosDe } from '../../comum/vidas';
import { calcularPrevidencia } from '../../motor/apuracao';
import { r2 } from '../../motor/base';
import { ANOS } from '../../motor/regras';
import { Calcular, type PropsCalcular } from './comum';

const LISTA_ANOS = opcoesDeAno(ANOS);

function Formulario({ id, mudar }: { id: string; mudar: (id: string) => void }) {
  const [inicial] = useState(() => mesDaPrevidencia(escolher(produtosDe('previdencia'), id)));
  const { modalidade } = inicial;
  const [ano, setAno] = useState('2027');
  const contribuicoes = useNumero(inicial.contribuicoes);
  const provisao = useNumero(r2(inicial.fracao_provisao * 100), { max: 100 });
  const encargo = useNumero(inicial.encargo_fundo);
  const reversao = useNumero(inicial.reversao_retida);
  const beneficios = useNumero(inicial.beneficios_risco);
  const restituicoes = useNumero(0);
  const intermediacao = useNumero(inicial.intermediacao);
  const compras = useNumero(inicial.compras_pagas);
  const regulares = useNumero(100, { max: 100 });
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
    <Calcular
      frente="previdencia"
      perfil={modalidade}
      exemplo={id}
      abrirExemplo={mudar}
      passos={passosDaPrevidencia(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['base-da-previdencia', 'previdencia-rendimento', 'previdencia-sem-credito', 'aliquota-do-seguro', 'pis-cofins-supervisionadas', 'intermediacao-hoje', 'cbs-so-abate-cbs', 'aliquota-geral', 'quando-nasce-o-credito', 'divisao-ate-2028', 'contas-da-cbs', 'estimar-e-aferir', 'leitura-das-contas']}
      campos={
        <>
          <CampoNumero rotulo="Contribuições (R$)" ajuda={['previdencia', 'Contribuições e prêmios']} dica="O que entrou no caixa." campo={contribuicoes} />
          <CampoNumero rotulo="Vai para provisão (%)" ajuda={['previdencia', 'Parcela que vai para provisão']} dica="Total menos o carregamento." campo={provisao} max={100} />
          <CampoNumero rotulo="Encargo do fundo (R$)" ajuda={['previdencia', 'Encargo do fundo']} dica="Só a parte da entidade." campo={encargo} />
          <CampoNumero rotulo="Benefícios de risco pagos (R$)" dica="Pecúlio, pensão e invalidez." campo={beneficios} />
          <CampoLista rotulo="Ano" ajuda={['previdencia', 'Ano']} dica="Define a alíquota." largo valor={ano} mudar={setAno} opcoes={LISTA_ANOS} />
        </>
      }
      mais={
        <>
          <CampoNumero rotulo="Reversão retida (R$)" ajuda={['previdencia', 'Reversão retida']} dica="Provisão que virou receita." campo={reversao} />
          <CampoNumero rotulo="Restituições (R$)" dica="Devolvido ao participante." campo={restituicoes} />
          <CampoNumero rotulo="Intermediação paga (R$)" dica="Com nota." campo={intermediacao} />
          <CampoNumero rotulo="Compras pagas (R$)" ajuda={['previdencia', 'Compras pagas']} dica="Fornecedores, já com o tributo." campo={compras} />
          <CampoNumero rotulo="Fornecedores regulares (%)" ajuda={['previdencia', 'Fornecedores no regime regular']} dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
        </>
      }
    >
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
    </Calcular>
  );
}

/** Trocar o exemplo monta o formulário de novo, com os valores dele. */
export function CalcularPrevidencia({ item, mudar }: PropsCalcular) {
  const { id } = escolher(produtosDe('previdencia'), item);
  return <Formulario key={id} id={id} mudar={mudar} />;
}
