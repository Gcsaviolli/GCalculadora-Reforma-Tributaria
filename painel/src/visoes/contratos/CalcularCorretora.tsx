import contas from '@regras/contas.json';
import { Digitar, Escolher, Lista } from '../../componentes/controles';
import { Numeros, tomDe } from '../../componentes/dados';
import { Aviso, Bloco, BotaoCompartilhar, BotaoImprimir, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { linhasDoCorretor, planilhaDoMes, type Contas } from '../../comum/calculo';
import { useCenario, type Limites } from '../../comum/cenario';
import { FAIXAS, noSimples, NOMES_REGIME, tomaCredito } from '../../comum/comissao';
import type { ContaDoPlano } from '../../comum/contabil';
import { comSinal, reais, taxa } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { passosDoCorretor } from '../../comum/passos';
import { creditoDeCompras } from '../../motor/apuracao';
import { calcularCorretor, REGIMES, type EntradaCorretor, type Regime } from '../../motor/corretor';
import { ANOS } from '../../motor/regras';
import { DuasContas, OndeAchar, ParaConferir, type PropsDoMes } from './Mes';

const PLANO = contas.corretor as Record<string, ContaDoPlano>;
const INICIO = { regime: REGIMES.indexOf('simples'), comissao: 50_000, estorno: 0, iss: 5, dentro: 0, compras: 0, pis: 0, ano: 2027 };
const LIMITES: Limites<typeof INICIO> = { regime: [0, REGIMES.length - 1], comissao: [1, 1e8], estorno: [0, 1e8], iss: [0, 5], dentro: [0, 1], compras: [0, 1e8], pis: [0, 1e8], ano: [ANOS[0], ANOS.at(-1)!] };

const MUDA: Record<Regime, string> = {
  pf: 'Hoje a pessoa física não paga PIS nem Cofins. Desde março ela paga IBS e CBS, com qualquer receita, porque a corretagem não está na lista do MEI.',
  simples: 'IBS e CBS ocupam o lugar de PIS e Cofins dentro do DAS. A guia não muda, e a nota passa a informar um crédito pequeno.',
  hibrido: 'IBS e CBS saem do DAS e vão destacados na nota. A próxima opção abre em março, com efeito em julho.',
  presumido: 'Saem 3,65% de PIS e Cofins e entram 8,85% de IBS e CBS. O que decide é se a companhia soma o tributo à comissão.',
  real: 'Saem 9,25% de PIS e Cofins e entram 8,85% de IBS e CBS. A comparação muda com os créditos de cada lado.',
};
const REGRAS: Record<Regime, string[]> = {
  pf: ['corretor-pf-e-contribuinte', 'pessoa-fisica-hoje', 'cnpj-da-pessoa-fisica'],
  simples: ['simples-aliquota', 'simples-iss-retido', 'simples-nao-credita'],
  hibrido: ['simples-aliquota', 'janelas-do-hibrido', 'creditos-das-compras', 'simples-iss-retido'],
  presumido: ['pis-cofins-presumido', 'presumido-sem-credito-hoje', 'creditos-das-compras'],
  real: ['pis-cofins-real', 'creditos-das-compras'],
};
const REGRAS_DE_TODOS = ['corretor-nao-e-mei', 'estorno-de-comissao', 'inicio-em-marco', 'credito-de-quem-paga-comissao', 'prazo-de-pagamento'];
const REGRAS_DO_DESTAQUE = ['aliquota-da-corretagem', 'iss-fora-da-base', 'iss-diminui', 'somado-ou-contido', 'divisao-ate-2028'];

export function CalcularCorretora({ exemplo, troca, abrir }: PropsDoMes) {
  // "iss-2.5" chega da lista de municípios. Fora do Simples a alíquota da cidade entra na conta.
  const daCidade = exemplo?.startsWith('iss-') ? Number(exemplo.slice(4)) : NaN;
  const inicio = Number.isFinite(daCidade) ? { ...INICIO, iss: Math.min(5, Math.max(0, daCidade)), regime: REGIMES.indexOf('presumido') } : INICIO;
  const { valores: v, mudar, mudou, voltar } = useCenario(`mes-da-corretora-${exemplo ?? ''}`, { visao: 'contratos', aba: 'calcular' }, inicio, LIMITES);
  const regime = REGIMES[v.regime];
  const destaca = regime !== 'simples';
  const ano = noSimples(regime) ? 2027 : v.ano;
  const compras = tomaCredito(regime) ? v.compras : 0;
  const entrada: Required<EntradaCorretor> = {
    comissao: v.comissao,
    regime,
    ano,
    aliquota_iss: v.iss / 100,
    modo: v.dentro ? 'dentro' : 'fora',
    credito_compras: creditoDeCompras({ compras_pagas: compras, fracao_regular: 1 }).total,
    credito_pis_cofins: regime === 'real' ? v.pis : 0,
    // Quem devolveu a comissão inteira não tem mês para calcular.
    estorno: Math.min(v.estorno, v.comissao - 0.01),
  };
  const hoje = calcularCorretor({ ...entrada, ano: 2026 });
  const nova = calcularCorretor(entrada);
  // Na sexta faixa do Simples, o ISS é pago à cidade, fora do DAS.
  const pagaIss = !noSimples(regime) || hoje?.faixa === FAIXAS.length;
  const curto = (x: number) => reais(x, v.comissao >= 100_000 ? 0 : 2);
  const painel = (
    <Painel titulo="Os valores do mês" mudou={mudou} voltar={voltar} aoVivo={hoje && nova ? [['Hoje', curto(hoje.liquido)], ['Regra nova', curto(nova.liquido)]] : []}>
      <div><Escolher titulo="Regime" className="de-um" valor={v.regime} opcoes={REGIMES.map((r, i) => [i, NOMES_REGIME[r]] as const)} mudar={(r) => mudar({ regime: r })} /></div>
      <div className="campos">
        <Digitar rotulo="Comissão do mês" dica={<>O total bruto do extrato. <OndeAchar de={['corretor', 'Comissão por mês']} /></>} valor={v.comissao} max={1e8} mudar={(comissao) => mudar({ comissao: Math.max(1, comissao) })} />
        <Digitar rotulo="Comissão devolvida" dica={<>O estorno de apólice cancelada. <OndeAchar de={['corretor', 'Comissão devolvida']} /></>} valor={entrada.estorno} max={1e8} mudar={(estorno) => mudar({ estorno })} />
        {pagaIss && <Digitar rotulo="ISS da cidade" dica={<>De 2% a 5%. <Ir para="geral/iss" abrir={abrir} className="elo">Procurar a cidade</Ir></>} unidade="%" valor={v.iss} max={5} mudar={(iss) => mudar({ iss })} />}
        {tomaCredito(regime) && <Digitar rotulo="Compras com nota" dica={<>Sistema, contador, aluguel de empresa. <OndeAchar de={['corretor', 'Compras com nota']} /></>} valor={v.compras} max={1e8} mudar={(c) => mudar({ compras: c })} />}
        {regime === 'real' && <Digitar rotulo="Crédito de PIS e Cofins hoje" dica={<>O que a empresa já desconta. <OndeAchar de={['corretor', 'Crédito de PIS e Cofins hoje']} /></>} valor={v.pis} max={1e8} mudar={(pis) => mudar({ pis })} />}
        {!noSimples(regime) && <Lista rotulo="Ano da regra nova" valor={v.ano} mudar={(a) => mudar({ ano: a })} opcoes={ANOS.map((a) => [a, a === 2027 ? '2027, de março em diante' : String(a)] as const)} />}
      </div>
      {destaca && <div><Escolher titulo="A companhia" valor={v.dentro} opcoes={[[0, 'Soma o tributo'], [1, 'Mantém o total']]} mudar={(dentro) => mudar({ dentro })} /></div>}
    </Painel>
  );
  if (!hoje || !nova)
    return (
      <Pagina troca={troca} titulo="Essa receita não cabe no Simples" guia="O teto é de R$ 4,8 milhões por ano. Diminua a comissão ou escolha outro regime.">
        <div className="mesa">{painel}</div>
      </Pagina>
    );
  const muda = nova.liquido - hoje.liquido;
  const duas: Contas = [linhasDoCorretor(hoje, entrada.aliquota_iss), linhasDoCorretor(nova, entrada.aliquota_iss)];
  const campos: [string, number | string][] = [['Regime', NOMES_REGIME[regime]], ['Comissão do mês', v.comissao], ['Comissão devolvida', entrada.estorno], ...(pagaIss ? [['ISS (%)', v.iss] as [string, number]] : []), ...(tomaCredito(regime) ? [['Compras com nota', v.compras] as [string, number]] : []), ...(destaca ? [['A companhia', v.dentro ? 'Mantém o total' : 'Soma o tributo'] as [string, string]] : []), ['Ano da regra nova', ano]];
  return (
    <Pagina
      troca={troca}
      titulo={`Ficam ${curto(nova.liquido)} no mês${Math.abs(muda) < 0.005 ? ', o mesmo de hoje' : `, ${curto(Math.abs(muda))} a ${muda > 0 ? 'mais' : 'menos'}`}`}
      guia={`${Number.isFinite(daCidade) && !mudou ? `A conta abre com o ISS de ${taxa(v.iss / 100)} da cidade escolhida e lucro presumido. ` : ''}${MUDA[regime]}`}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="A apuração do mês na corretora" /></>}
    >
      <Numeros
        className="do-topo"
        itens={[
          { rotulo: regime === 'pf' ? 'Fica com o corretor' : 'Fica na corretora', antes: hoje.liquido, depois: nova.liquido, formato: curto, tom: tomDe(muda, false), diferenca: comSinal(muda, curto), nota: duas[1].at(-1)!.nota!.replace(/^a/, 'A') + '.' },
          { rotulo: 'A companhia paga', antes: hoje.total_pago, depois: nova.total_pago, formato: curto, tom: tomDe(nova.total_pago - hoje.total_pago), diferenca: comSinal(nova.total_pago - hoje.total_pago, curto), nota: destaca ? (v.dentro ? 'O mesmo total, com o tributo dentro.' : 'A comissão e o tributo somado.') : 'O total das notas.' },
          { rotulo: 'O cliente empresa credita', antes: 0, depois: nova.credito_cliente, formato: curto, tom: tomDe(nova.credito_cliente, false), diferenca: 'Novo argumento', nota: 'Só quem está no regime regular e aparece na nota.' },
        ]}
      />
      <div className="mesa">
        {painel}
        <Bloco titulo="A conta do mês" intro={noSimples(regime) ? 'O DAS já inclui IR, contribuição social e INSS da empresa. Não compare o valor final com o de outro regime.' : 'IBS e CBS da nota entram e saem. O que muda o valor final é quem paga por eles.'}>
          <DuasContas contas={duas} tituloNovo={`Pela regra nova, ${ano === 2027 ? 'desde março de 2027' : `em ${ano}`}`} />
        </Bloco>
        <ParaConferir
          passos={passosDoCorretor(entrada)}
          lancamentos={nova.lancamentos}
          notaDosLancamentos="Da nota ao pagamento da guia"
          plano={PLANO}
          baixar={() => baixarCsv('mes-da-corretora', planilhaDoMes(campos, duas, nova.lancamentos, PLANO))}
          regras={[...REGRAS[regime], ...(destaca ? REGRAS_DO_DESTAQUE : []), ...REGRAS_DE_TODOS]}
        />
        <Aviso titulo="Corretor de seguros não pode ser MEI"><p>A atividade não está na lista de ocupações permitidas. Quem começa escolhe entre a pessoa física e a empresa no Simples. Veja <Ir para="autonomo/regime" abrir={abrir}>qual delas deixa mais</Ir>.</p></Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'executivo/impacto/corretora', nome: 'Os regimes e os anos', texto: 'O mesmo mês em cada regime, e ano a ano até 2033.' },
          { para: 'autonomo/quanto', texto: 'Com INSS, IR e contador: o que sobra de verdade.' },
          { para: 'colaborador/corretora', nome: 'O que cada área precisa fazer', texto: 'Notas, financeiro, comercial e contador.' },
        ]}
      />
    </Pagina>
  );
}
