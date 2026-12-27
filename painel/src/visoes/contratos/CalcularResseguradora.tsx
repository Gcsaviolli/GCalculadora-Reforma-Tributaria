import { useState } from 'react';
import { Comparacao } from '../../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../../componentes/ui';
import { menos, reais } from '../../comum/formato';
import { passosDaResseguradora } from '../../comum/passos';
import { escolher, mesDaResseguradora, produtosDe } from '../../comum/vidas';
import { calcularResseguradora, TIPOS_RESSEGURADORA, type TipoResseguradora } from '../../motor/apuracao';
import { Calcular, type PropsCalcular } from './Calcular';

const TIPOS = Object.entries(TIPOS_RESSEGURADORA).map(([k, t]) => [k as TipoResseguradora, t.nome] as const);

function Formulario({ id, mudar }: { id: string; mudar: (id: string) => void }) {
  const [inicial] = useState(() => mesDaResseguradora(escolher(produtosDe('resseguradora'), id)));
  const [tipo, setTipo] = useState(inicial.tipo);
  const premios = useNumero(inicial.premios_aceitos);
  const retrocessao = useNumero(inicial.retrocessao);
  const sinistros = useNumero(inicial.sinistros);
  const comissoes = useNumero(inicial.comissoes);
  const compras = useNumero(inicial.compras_pagas);
  const regulares = useNumero(100, { max: 100 });
  const entrada = { premios_aceitos: premios.valor, retrocessao: retrocessao.valor, sinistros: sinistros.valor, comissoes: comissoes.valor, compras_pagas: compras.valor, fracao_regular: regulares.valor / 100, tipo };
  const x = calcularResseguradora(entrada);
  const local = TIPOS_RESSEGURADORA[tipo].credito_no_pais;
  return (
    <Calcular
      frente="resseguradora"
      exemplo={id}
      abrirExemplo={mudar}
      passos={passosDaResseguradora(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['resseguro-aliquota-zero', 'resseguro-mantem-credito', 'resseguro-sem-credito-ao-comprador', 'tipos-de-resseguradora', 'pis-cofins-supervisionadas', 'intermediacao-hoje', 'aliquota-geral', 'quando-nasce-o-credito', 'contas-da-cbs', 'leitura-das-contas']}
      campos={
        <>
          <CampoLista rotulo="Tipo de resseguradora" ajuda={['resseguradora', 'Tipo de resseguradora']} dica="Está no cadastro da SUSEP." largo valor={tipo} mudar={setTipo} opcoes={TIPOS} />
          <CampoNumero rotulo="Prêmio aceito (R$)" ajuda={['resseguradora', 'Prêmio aceito e retrocessão']} dica="Vem das cedentes." campo={premios} />
          <CampoNumero rotulo="Sinistros pagos (R$)" dica="Parte da resseguradora." campo={sinistros} />
          <CampoNumero rotulo="Compras pagas (R$)" ajuda={['resseguradora', 'Compras pagas']} dica="Fornecedores, já com o tributo." campo={compras} />
        </>
      }
      mais={
        <>
          <CampoNumero rotulo="Retrocessão (R$)" ajuda={['resseguradora', 'Prêmio aceito e retrocessão']} dica="Repassado a outra resseguradora." campo={retrocessao} />
          <CampoNumero rotulo="Comissão às cedentes (R$)" dica="Prevista no contrato." campo={comissoes} />
          <CampoNumero rotulo="Fornecedores regulares (%)" ajuda={['resseguradora', 'Fornecedores no regime regular']} dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
        </>
      }
    >
      <Comparacao antes={x.hoje} depois={x.saldo_credor} diferenca={x.diferenca} textoDepois="de crédito das compras, a favor da resseguradora" />
      <div className="lado">
        <div>
          <h3>Regra atual</h3>
          <dl>
            <Linha nome="Prêmio aceito" valor={reais(premios.valor)} />
            <Linha nome="Retrocessão" valor={menos(retrocessao.valor)} />
            <Linha nome="Sinistros" valor={menos(sinistros.valor)} />
            <Linha nome="PIS e Cofins" valor={reais(x.hoje)} graus={['interpretacao']} nota={local ? '4,65% sobre o retido menos sinistro, sem deduzir comissão' : 'esta página não calcula PIS e Cofins para quem opera do exterior'} total />
          </dl>
        </div>
        <div>
          <h3>Regra nova, 2027</h3>
          <dl>
            <Linha nome="IBS e CBS sobre o prêmio" valor={reais(0)} graus={['norma']} nota="alíquota zero, art. 223, § 4º" />
            <Linha nome="Crédito das compras" valor={reais(x.credito_compras)} graus={[local ? 'norma' : 'interpretacao']} nota={local ? 'mantido pelo art. 52' : 'a conta não dá crédito a este tipo'} />
            <Linha nome="Saldo credor" valor={reais(x.saldo_credor)} total />
            <Linha nome="Resultado técnico" valor={reais(x.resultado_tecnico)} nota="prêmio retido menos sinistro e comissão" />
          </dl>
          <p className="apoio">A conta não supõe prazo para a devolução do saldo. A cedente não toma crédito do resseguro, porque não houve tributo.</p>
        </div>
      </div>
    </Calcular>
  );
}

/** Trocar o exemplo monta o formulário de novo, com os valores dele. */
export function CalcularResseguradora({ item, mudar }: PropsCalcular) {
  const { id } = escolher(produtosDe('resseguradora'), item);
  return <Formulario key={id} id={id} mudar={mudar} />;
}
