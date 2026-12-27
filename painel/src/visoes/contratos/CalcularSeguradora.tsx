import { useState } from 'react';
import { BlocoApuracao, Comparacao } from '../../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../../componentes/ui';
import { opcoesDeAno, pct, reais } from '../../comum/formato';
import { passosDaSeguradora } from '../../comum/passos';
import { escolher, mesDaSeguradora, produtosDe } from '../../comum/vidas';
import { calcularSeguradora } from '../../motor/apuracao';
import { ANOS } from '../../motor/regras';
import { Calcular, type PropsCalcular } from './Calcular';

const LISTA_ANOS = opcoesDeAno(ANOS);
const IOF = [['0.0738', 'Geral, 7,38%'], ['0.0038', 'Vida e acidentes, 0,38%'], ['0', 'Rural, garantia e SFH, zero']] as const;

function Formulario({ id, mudar }: { id: string; mudar: (id: string) => void }) {
  const [inicial] = useState(() => mesDaSeguradora(escolher(produtosDe('seguradora'), id)));
  const premios = useNumero(inicial.premios);
  const semCredito = useNumero(inicial.sinistros_sem_credito);
  const comCredito = useNumero(inicial.sinistros_com_credito);
  const salvados = useNumero(inicial.salvados);
  const comissoes = useNumero(inicial.comissoes);
  const restituicoes = useNumero(inicial.restituicoes);
  const cosseguro = useNumero(0);
  const resseguro = useNumero(inicial.resseguro_cedido);
  const recuperacao = useNumero(inicial.recuperacao_resseguro);
  const rendimento = useNumero(inicial.rendimento_reservas);
  const fracao = useNumero(inicial.fracao_sem_credito * 100, { max: 100 });
  const negativa = useNumero(0);
  const compras = useNumero(inicial.compras_pagas);
  const regulares = useNumero(100, { max: 100 });
  const [iof, setIof] = useState(String(inicial.iof));
  const [ano, setAno] = useState('2027');
  const entrada = {
    premios: premios.valor,
    sinistros_sem_credito: semCredito.valor,
    sinistros_com_credito: comCredito.valor,
    salvados: salvados.valor,
    comissoes: comissoes.valor,
    restituicoes: restituicoes.valor,
    cosseguro_cedido: cosseguro.valor,
    resseguro_cedido: resseguro.valor,
    recuperacao_resseguro: recuperacao.valor,
    rendimento_reservas: rendimento.valor,
    fracao_sem_credito: fracao.valor / 100,
    base_negativa_anterior: negativa.valor,
    compras_pagas: compras.valor,
    fracao_regular: regulares.valor / 100,
    iof: Number(iof),
    ano: Number(ano),
  };
  const x = calcularSeguradora(entrada);
  return (
    <Calcular
      frente="seguradora"
      exemplo={id}
      abrirExemplo={mudar}
      passos={passosDaSeguradora(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['base-e-a-margem', 'aliquota-do-seguro', 'sinistro-conforme-segurado', 'rendimento-das-reservas', 'base-negativa', 'resseguro-cedido', 'aliquota-geral', 'cbs-so-abate-cbs', 'divisao-ate-2028', 'contas-da-cbs', 'estimar-e-aferir', 'leitura-das-contas', 'iof-de-hoje', 'pis-cofins-de-hoje', 'comissao-nao-reduz-pis-cofins']}
      campos={
        <>
          <CampoNumero rotulo="Prêmios recebidos (R$)" ajuda={['apuracao', 'Prêmios recebidos']} dica="Sem IOF nem CBS." campo={premios} />
          <CampoNumero rotulo="Comissões com nota (R$)" ajuda={['apuracao', 'Comissões com nota']} dica="Total pago aos corretores." campo={comissoes} />
          <CampoNumero rotulo="Sinistros, sem crédito (R$)" ajuda={['apuracao', 'Sinistros de quem não toma crédito']} dica="De quem não toma crédito." campo={semCredito} />
          <CampoNumero rotulo="Sinistros, com crédito (R$)" ajuda={['apuracao', 'Sinistros de quem toma crédito']} dica="De empresa que toma crédito." campo={comCredito} />
          <CampoLista rotulo="IOF de hoje" dica="Depende do ramo." largo valor={iof} mudar={setIof} opcoes={IOF} />
          <CampoLista rotulo="Ano" ajuda={['apuracao', 'Ano']} dica="Define a alíquota." largo valor={ano} mudar={setAno} opcoes={LISTA_ANOS} />
        </>
      }
      mais={
        <>
          <CampoNumero rotulo="Salvados vendidos (R$)" dica="Reduz o sinistro dedutível." campo={salvados} />
          <CampoNumero rotulo="Prêmios restituídos (R$)" dica="Cancelamentos do mês." campo={restituicoes} />
          <CampoNumero rotulo="Cosseguro cedido (R$)" dica="Parte de outra companhia." campo={cosseguro} />
          <CampoNumero rotulo="Resseguro cedido (R$)" dica="Só reduz a base de hoje." campo={resseguro} />
          <CampoNumero rotulo="Recuperação do resseguro (R$)" dica="Só afeta a base de hoje." campo={recuperacao} />
          <CampoNumero rotulo="Rendimento das reservas (R$)" ajuda={['apuracao', 'Rendimento das reservas']} dica="Realizado no mês." campo={rendimento} />
          <CampoNumero rotulo="Prêmio de quem não credita (%)" dica="Define a parte do rendimento que entra." campo={fracao} max={100} />
          <CampoNumero rotulo="Base negativa anterior (R$)" ajuda={['apuracao', 'Base negativa de meses anteriores']} dica="Sobra de meses passados." campo={negativa} />
          <CampoNumero rotulo="Compras pagas (R$)" ajuda={['apuracao', 'Compras pagas']} dica="Fornecedores, já com o tributo." campo={compras} />
          <CampoNumero rotulo="Fornecedores regulares (%)" ajuda={['apuracao', 'Fornecedores no regime regular']} dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
        </>
      }
    >
      <Comparacao antes={x.hoje} depois={x.efeito_liquido} diferenca={x.diferenca} textoDepois="de IBS e CBS, menos o crédito das compras" />
      <div className="lado">
        <div>
          <h3>Regra atual</h3>
          <dl>
            <Linha nome="IOF" valor={reais(x.iof_hoje)} graus={['norma']} nota={`${pct(Number(iof), 2)} do prêmio, menos restituições`} />
            <Linha nome="PIS e Cofins, 4,65%" valor={reais(x.pis_cofins_hoje)} graus={['norma']} nota="sobre prêmio retido menos sinistro retido, sem deduzir comissão" />
            <Linha nome="Tributo do mês" valor={reais(x.hoje)} total />
          </dl>
          <p className="apoio">Hoje PIS e Cofins são cumulativos. As compras não geram crédito.</p>
        </div>
        <BlocoApuracao
          a={x}
          ano={Number(ano)}
          soma={[{ nome: 'Prêmios recebidos', valor: premios.valor }, { nome: 'Rendimento das reservas', valor: x.rendimento_tributavel, nota: `${pct(fracao.valor / 100, 0)} do rendimento` }]}
          deduz={[
            { nome: 'Sinistros, menos salvados', valor: x.sinistro_dedutivel, nota: 'só de quem não toma crédito' },
            { nome: 'Comissões', valor: comissoes.valor },
            { nome: 'Prêmios restituídos', valor: restituicoes.valor },
            { nome: 'Cosseguro cedido', valor: cosseguro.valor },
            { nome: 'Base negativa anterior', valor: negativa.valor },
          ]}
        />
      </div>
    </Calcular>
  );
}

/** Trocar o exemplo monta o formulário de novo, com os valores dele. */
export function CalcularSeguradora({ item, mudar }: PropsCalcular) {
  const { id } = escolher(produtosDe('seguradora'), item);
  return <Formulario key={id} id={id} mudar={mudar} />;
}
