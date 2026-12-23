import { useState } from 'react';
import { Comparacao } from '../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../componentes/ui';
import { calcularResseguradora, TIPOS_RESSEGURADORA, type TipoResseguradora } from '../motor/apuracao';
import { linhasDeResseguro, RESSEGUROS } from '../comum/exemplos';
import { passosDaResseguradora } from '../comum/passos';
import { menos, reais } from '../comum/formato';
import { VisaoVertical } from './Vertical';

const TIPOS = Object.entries(TIPOS_RESSEGURADORA).map(([k, t]) => [k as TipoResseguradora, t.nome] as const);
const LINHAS = linhasDeResseguro();
const OPCOES = RESSEGUROS.map((e) => [e.id, e.nome] as const);
const INICIAL = RESSEGUROS[0];
const exemplo = calcularResseguradora(INICIAL);
const porMil = (v: number) => Math.round((v / INICIAL.premios_aceitos) * 1000);

export function Resseguradora({ aba, ir }: { aba: string; ir: (id: string) => void }) {
  const [tipo, setTipo] = useState<TipoResseguradora>(INICIAL.tipo);
  const [id, setId] = useState(INICIAL.id);
  const premios = useNumero(INICIAL.premios_aceitos);
  const retrocessao = useNumero(INICIAL.retrocessao);
  const sinistros = useNumero(INICIAL.sinistros);
  const comissoes = useNumero(INICIAL.comissoes);
  const compras = useNumero(INICIAL.compras_pagas);
  const regulares = useNumero(80, { max: 100 });
  const entrada = { premios_aceitos: premios.valor, retrocessao: retrocessao.valor, sinistros: sinistros.valor, comissoes: comissoes.valor, compras_pagas: compras.valor, fracao_regular: regulares.valor / 100, tipo };
  const x = calcularResseguradora(entrada);
  const abrir = (novo: string) => {
    const e = RESSEGUROS.find((r) => r.id === novo)!;
    setId(novo);
    setTipo(e.tipo);
    premios.mudar(String(e.premios_aceitos));
    retrocessao.mudar(String(e.retrocessao));
    sinistros.mudar(String(e.sinistros));
    comissoes.mudar(String(e.comissoes));
    compras.mudar(String(e.compras_pagas));
  };
  const local = TIPOS_RESSEGURADORA[tipo].credito_no_pais;
  return (
    <VisaoVertical
      vertical="resseguradoras"
      visao="resseguradora"
      entidade="GCS Resseguradora"
      titulo="Resseguro não paga IBS nem CBS, e a resseguradora local ainda acumula crédito."
      resumo="Resseguro e retrocessão têm alíquota zero, inclusive quando o prêmio vai para o exterior. Alíquota zero não é isenção: o crédito das compras continua. O que era PIS e Cofins vira direito a receber."
      abertura={{ nome: `${INICIAL.nome}, exemplo`, antes: porMil(exemplo.hoje), depois: 0, piora: false }}
      notaAbertura="Tributo sobre o resseguro a cada R$ 1.000 de prêmio aceito, no exemplo desta página."
      guia="resseguradora"
      exemplo={RESSEGUROS.find((r) => r.id === id)!}
      produtos={{ linhas: LINHAS, entrada: 'Prêmio aceito', abrir }}
      aba={aba}
      ir={ir}
      passos={passosDaResseguradora(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['resseguro-aliquota-zero', 'resseguro-mantem-credito', 'resseguro-sem-credito-ao-comprador', 'tipos-de-resseguradora', 'pis-cofins-supervisionadas', 'intermediacao-hoje', 'aliquota-geral', 'quando-nasce-o-credito']}
      campos={
        <>
          <CampoLista rotulo="Contrato de exemplo" dica="Preenche os campos abaixo." largo valor={id} mudar={abrir} opcoes={OPCOES} />
          <CampoLista rotulo="Tipo de resseguradora" dica="Está no cadastro da SUSEP." largo valor={tipo} mudar={setTipo} opcoes={TIPOS} />
          <CampoNumero rotulo="Prêmio aceito (R$)" dica="Vem das cedentes." campo={premios} />
          <CampoNumero rotulo="Retrocessão (R$)" dica="Repassado a outra resseguradora." campo={retrocessao} />
          <CampoNumero rotulo="Sinistros pagos (R$)" dica="Parte da resseguradora." campo={sinistros} />
          <CampoNumero rotulo="Comissão às cedentes (R$)" dica="Prevista no contrato." campo={comissoes} />
          <CampoNumero rotulo="Compras pagas (R$)" dica="Fornecedores, já com o tributo." campo={compras} />
          <CampoNumero rotulo="Fornecedores regulares (%)" dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
        </>
      }
      apuracao={
        <>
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
        </>
      }
    />
  );
}
