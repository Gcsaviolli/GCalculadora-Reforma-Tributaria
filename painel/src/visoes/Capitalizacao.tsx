import { useState } from 'react';
import { BlocoApuracao, Comparacao } from '../componentes/Apuracao';
import { CampoLista, CampoNumero, Linha, useNumero } from '../componentes/ui';
import { calcularCapitalizacao } from '../motor/apuracao';
import { r2 } from '../motor/base';
import { ANOS } from '../motor/regras';
import { linhasDeCapitalizacao, TITULOS } from '../comum/exemplos';
import { passosDaCapitalizacao } from '../comum/passos';
import { menos, opcoesDeAno, reais } from '../comum/formato';
import { VisaoVertical } from './Vertical';

const LINHAS = linhasDeCapitalizacao();
const OPCOES = TITULOS.map((e) => [e.id, e.nome] as const);
const LISTA_ANOS = opcoesDeAno(ANOS);
const INICIAL = TITULOS[0];
const exemplo = calcularCapitalizacao(INICIAL);
const porMil = (v: number) => (v / INICIAL.arrecadacao) * 1000;

export function Capitalizacao({ aba, ir }: { aba: string; ir: (id: string) => void }) {
  const [id, setId] = useState(INICIAL.id);
  const [cliente, setCliente] = useState<'sem' | 'com'>('sem');
  const [ano, setAno] = useState('2027');
  const arrecadacao = useNumero(INICIAL.arrecadacao);
  const capitalizacao = useNumero(INICIAL.cota_capitalizacao * 100, { max: 100 });
  // As duas cotas somadas nunca passam do valor do título.
  const sorteio = useNumero(INICIAL.cota_sorteio * 100, { max: 100 - capitalizacao.valor });
  const proprias = useNumero(INICIAL.prescricao_penalidades);
  const reversao = useNumero(0);
  const cancelamentos = useNumero(INICIAL.cancelamentos);
  const intermediacao = useNumero(INICIAL.intermediacao);
  const compras = useNumero(INICIAL.compras_pagas);
  const regulares = useNumero(80, { max: 100 });
  const abrir = (novo: string) => {
    const e = TITULOS.find((t) => t.id === novo)!;
    setId(novo);
    setCliente(e.cliente_com_credito ? 'com' : 'sem');
    arrecadacao.mudar(String(e.arrecadacao));
    capitalizacao.mudar(String(r2(e.cota_capitalizacao * 100)));
    sorteio.mudar(String(r2(e.cota_sorteio * 100)));
    proprias.mudar(String(e.prescricao_penalidades));
    reversao.mudar(String(e.reversao_retida));
    cancelamentos.mudar(String(e.cancelamentos));
    intermediacao.mudar(String(e.intermediacao));
    compras.mudar(String(e.compras_pagas));
  };
  const entrada = {
    arrecadacao: arrecadacao.valor,
    cota_capitalizacao: capitalizacao.valor / 100,
    cota_sorteio: sorteio.valor / 100,
    prescricao_penalidades: proprias.valor,
    reversao_retida: reversao.valor,
    cancelamentos: cancelamentos.valor,
    intermediacao: intermediacao.valor,
    compras_pagas: compras.valor,
    fracao_regular: regulares.valor / 100,
    cliente_com_credito: cliente === 'com',
    ano: Number(ano),
  };
  const x = calcularCapitalizacao(entrada);
  const excede = Number(sorteio.texto) > sorteio.valor;
  return (
    <VisaoVertical
      vertical="capitalizacao"
      visao="capitalizacao"
      entidade="GCS Capitalização"
      titulo="Na capitalização, resgate e sorteio saem da base. O tributo fica no carregamento."
      resumo="As parcelas que formam as provisões de resgate e de sorteio deduzem, e o rendimento das aplicações fica fora. Prescrição e penalidade entram. Empresa no regime regular recupera o tributo do título."
      abertura={{ nome: `${INICIAL.nome}, exemplo`, antes: porMil(exemplo.hoje), depois: porMil(exemplo.tributo), piora: exemplo.tributo > exemplo.hoje }}
      notaAbertura="PIS e Cofins ou IBS e CBS a cada R$ 1.000 arrecadados, no exemplo desta página, antes do crédito das compras."
      guia="capitalizacao"
      exemplo={TITULOS.find((t) => t.id === id)!}
      produtos={{ linhas: LINHAS, entrada: 'Arrecadação', abrir }}
      aba={aba}
      ir={ir}
      passos={passosDaCapitalizacao(entrada)}
      lancamentos={x.lancamentos}
      fundamentos={['base-da-capitalizacao', 'capitalizacao-rendimento', 'capitalizacao-com-credito', 'aliquota-do-seguro', 'pis-cofins-supervisionadas', 'intermediacao-hoje', 'percentuais-das-modalidades', 'cbs-so-abate-cbs', 'aliquota-geral', 'quando-nasce-o-credito', 'divisao-ate-2028']}
      campos={
        <>
          <CampoLista rotulo="Título de exemplo" dica="Preenche os campos abaixo." largo valor={id} mudar={abrir} opcoes={OPCOES} />
          <CampoNumero rotulo="Arrecadação (R$)" dica="O que entrou no caixa." campo={arrecadacao} />
          <CampoNumero rotulo="Cota de capitalização (%)" dica="Forma a reserva de resgate." campo={capitalizacao} max={100} />
          <CampoNumero rotulo="Cota de sorteio (%)" dica={excede ? `Passa de 100% com a outra cota. A conta usa ${sorteio.valor}%.` : 'Forma a reserva de prêmios.'} campo={sorteio} max={100 - capitalizacao.valor} />
          <CampoNumero rotulo="Prescrição e penalidade (R$)" dica="Ficou com a sociedade." campo={proprias} />
          <CampoNumero rotulo="Reversão retida (R$)" dica="Provisão que virou receita." campo={reversao} />
          <CampoNumero rotulo="Cancelamentos (R$)" dica="Devolvido ao cliente." campo={cancelamentos} />
          <CampoNumero rotulo="Intermediação paga (R$)" dica="Com nota." campo={intermediacao} />
          <CampoNumero rotulo="Compras pagas (R$)" dica="Fornecedores, já com o tributo." campo={compras} />
          <CampoNumero rotulo="Fornecedores regulares (%)" dica="Parte com nota de crédito cheio." campo={regulares} max={100} />
          <CampoLista rotulo="Cliente" dica="Só empresa no regime regular credita." largo valor={cliente} mudar={setCliente} opcoes={[['sem', 'Sem crédito'], ['com', 'Empresa com crédito']]} />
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
                <Linha nome="Arrecadação e receitas próprias" valor={reais(x.receitas)} />
                <Linha nome="Constituição de provisões" valor={menos(x.provisao)} graus={['norma']} />
                <Linha nome="Cancelamentos" valor={menos(cancelamentos.valor)} />
                <Linha nome="PIS e Cofins, 4,65%" valor={reais(x.hoje)} graus={['interpretacao']} nota="intermediação não deduz nesta leitura" total />
              </dl>
            </div>
            <BlocoApuracao
              a={x}
              ano={Number(ano)}
              soma={[{ nome: 'Arrecadação', valor: arrecadacao.valor }, { nome: 'Prescrição e penalidade', valor: proprias.valor }, { nome: 'Reversão retida', valor: reversao.valor }]}
              deduz={[
                { nome: 'Provisão de resgate', valor: x.resgate },
                { nome: 'Provisão de sorteio', valor: x.sorteio },
                { nome: 'Cancelamentos', valor: cancelamentos.valor },
                { nome: 'Intermediação', valor: intermediacao.valor },
              ]}
              nota={<p className="apoio">{cliente === 'com' ? `O cliente empresa recupera ${reais(x.credito_cliente)} como crédito, se for identificado.` : 'Sem crédito, o tributo é custo final do cliente.'}</p>}
            />
          </div>
        </>
      }
    />
  );
}
