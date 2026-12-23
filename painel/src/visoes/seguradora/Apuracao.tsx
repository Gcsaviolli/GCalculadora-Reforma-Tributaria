import { useState } from 'react';
import { BlocoApuracao, Comparacao } from '../../componentes/Apuracao';
import { PassoAPasso } from '../../componentes/PassoAPasso';
import { ResultadoDoMes } from '../../componentes/ResultadoDoMes';
import { CampoProduto } from '../../componentes/Produtos';
import { CampoLista, CampoNumero, DeOndeVem, Guia, Linha, Origem, Secao, useNumero } from '../../componentes/ui';
import { r2 } from '../../motor/base';
import { ANOS, seis } from '../../motor/regras';
import { ramo } from '../../comum/catalogos';
import { passosDaSeguradora } from '../../comum/passos';
import { mesDoProduto, TODOS } from '../../comum/ramos';
import { calcularSeguradora } from '../../motor/apuracao';
import { opcoesDeAno, pct, reais } from '../../comum/formato';

const LISTA_ANOS = opcoesDeAno(ANOS);
const IOF = [['0.0738', 'Geral, 7,38%'], ['0.0038', 'Vida e acidentes, 0,38%'], ['0', 'Rural, garantia e SFH, zero']] as const;
const IOF_CARTEIRA = String(seis(mesDoProduto(TODOS).iof));
const ABERTURA = mesDoProduto('0531');

export function ApuracaoSeguradora() {
  const [codigo, setCodigo] = useState('0531');
  const premios = useNumero(ABERTURA.premios);
  const semCredito = useNumero(ABERTURA.sinistros_sem_credito);
  const comCredito = useNumero(ABERTURA.sinistros_com_credito);
  const salvados = useNumero(ABERTURA.salvados);
  const comissoes = useNumero(ABERTURA.comissoes);
  const restituicoes = useNumero(ABERTURA.restituicoes);
  const cosseguro = useNumero(0);
  const resseguro = useNumero(ABERTURA.resseguro_cedido);
  const recuperacao = useNumero(ABERTURA.recuperacao_resseguro);
  const rendimento = useNumero(ABERTURA.rendimento_reservas);
  const fracao = useNumero(ABERTURA.fracao_sem_credito * 100, { max: 100 });
  const negativa = useNumero(0);
  const compras = useNumero(ABERTURA.compras_pagas);
  const regulares = useNumero(80, { max: 100 });
  const [iof, setIof] = useState<string>('0.0738');
  const [ano, setAno] = useState('2027');
  const trocar = (c: string) => {
    const m = mesDoProduto(c);
    setCodigo(c);
    premios.mudar(String(m.premios));
    semCredito.mudar(String(m.sinistros_sem_credito));
    comCredito.mudar(String(m.sinistros_com_credito));
    salvados.mudar(String(m.salvados));
    comissoes.mudar(String(m.comissoes));
    restituicoes.mudar(String(m.restituicoes));
    cosseguro.mudar('0');
    resseguro.mudar(String(m.resseguro_cedido));
    recuperacao.mudar(String(m.recuperacao_resseguro));
    rendimento.mudar(String(m.rendimento_reservas));
    fracao.mudar(String(r2(m.fracao_sem_credito * 100)));
    negativa.mudar('0');
    compras.mudar(String(m.compras_pagas));
    setIof(c === TODOS ? IOF_CARTEIRA : String(seis(ramo(c).iof / 100)));
  };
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
    <>
      <h2>A apuração do mês, do caixa ao recolhimento</h2>
      <p>A lei apura a margem no total do mês da companhia, pelo que entrou e saiu do caixa. Escolha um produto para ver um mês dele, ou a carteira inteira da GCS Seguradora. Os valores são inventados. Troque pelos do seu mês.</p>
      <Origem id="apuracao" />
      <div className="controles">
        <CampoProduto dica="Preenche os campos com um mês de exemplo." valor={codigo} mudar={trocar} extra={[TODOS, 'Carteira inteira, 41 ramos']} />
        <CampoNumero rotulo="Prêmios recebidos (R$)" dica="Sem IOF nem CBS." campo={premios} />
        <CampoNumero rotulo="Sinistros, sem crédito (R$)" dica="De quem não toma crédito." campo={semCredito} />
        <CampoNumero rotulo="Sinistros, com crédito (R$)" dica="De empresa que toma crédito." campo={comCredito} />
        <CampoNumero rotulo="Salvados vendidos (R$)" dica="Reduz o sinistro dedutível." campo={salvados} />
        <CampoNumero rotulo="Comissões com nota (R$)" dica="Total pago aos corretores." campo={comissoes} />
        <CampoNumero rotulo="Prêmios restituídos (R$)" dica="Cancelamentos do mês." campo={restituicoes} />
        <CampoNumero rotulo="Cosseguro cedido (R$)" dica="Parte de outra companhia." campo={cosseguro} />
        <CampoNumero rotulo="Resseguro cedido (R$)" dica="Só reduz a base de hoje." campo={resseguro} />
        <CampoNumero rotulo="Recuperação do resseguro (R$)" dica="Só afeta a base de hoje." campo={recuperacao} />
        <CampoNumero rotulo="Rendimento das reservas (R$)" dica="Realizado no mês." campo={rendimento} />
        <CampoNumero rotulo="Prêmio de quem não credita (%)" dica="Define a parte do rendimento que entra." campo={fracao} max={100} />
        <CampoNumero rotulo="Base negativa anterior (R$)" dica="Sobra de meses passados." campo={negativa} />
        <CampoNumero rotulo="Compras pagas (R$)" dica="Fornecedores, já com o tributo." campo={compras} />
        <CampoNumero rotulo="Fornecedores regulares (%)" dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
        <CampoLista rotulo="IOF de hoje" dica="Depende do ramo." largo valor={iof} mudar={setIof} opcoes={iof === IOF_CARTEIRA ? [...IOF, [IOF_CARTEIRA, `Média da carteira, ${pct(Number(IOF_CARTEIRA), 2)}`] as const] : IOF} />
        <CampoLista rotulo="Ano" dica="Define a alíquota." largo valor={ano} mudar={setAno} opcoes={LISTA_ANOS} />
      </div>
      <Guia id="apuracao" />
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
      <PassoAPasso passos={passosDaSeguradora(entrada)} />
      <Secao titulo="Os lançamentos e o resultado do mês" intro="Valores de exemplo da GCS Seguradora, com nomes de contas em vez de códigos.">
        <ResultadoDoMes itens={x.lancamentos} />
      </Secao>
      <DeOndeVem ids={['base-e-a-margem', 'aliquota-do-seguro', 'sinistro-conforme-segurado', 'rendimento-das-reservas', 'salvados', 'resseguro-cedido', 'base-negativa', 'cbs-so-abate-cbs', 'quando-nasce-o-credito', 'aliquota-geral', 'iof-de-hoje', 'pis-cofins-de-hoje', 'comissao-nao-reduz-pis-cofins', 'lancamentos-sem-codigo', 'divisao-ate-2028']} />
    </>
  );
}
