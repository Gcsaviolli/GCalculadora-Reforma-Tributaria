import { Lista } from '../../componentes/controles';
import { Numeros, tomDe } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { contasDaSeguradora, mesDaCompanhia, planilhaDoMes, sobraDoMes } from '../../comum/calculo';
import { useCenario, type Limites } from '../../comum/cenario';
import { planoDe } from '../../comum/contabil';
import { comSinal, reais } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { passosDaSeguradora } from '../../comum/passos';
import { mesDaSeguradora, produtosDe } from '../../comum/vidas';
import { calcularSeguradora, type EntradaSeguradora } from '../../motor/apuracao';
import { r2 } from '../../motor/base';
import { ANOS } from '../../motor/regras';
import { Campos, DuasContas, ParaConferir, type CampoDoMes, type PropsDoMes } from './Mes';

type Entrada = Required<EntradaSeguradora>;
type Campo = keyof Entrada;
const PLANO = planoDe('seguradora');
const PRODUTOS = produtosDe('seguradora');
/** Campos em porcentagem na tela. No motor, a mesma parte vai de 0 a 1. */
const PARTES: Campo[] = ['iof', 'fracao_sem_credito', 'fracao_regular'];
const PRINCIPAIS: CampoDoMes<Campo>[] = [
  { id: 'premios', nome: 'Prêmios recebidos', dica: 'Sem IOF, IBS nem CBS.', onde: ['apuracao', 'Prêmios recebidos'] },
  { id: 'comissoes', nome: 'Comissões com nota', dica: 'O total pago aos corretores.', onde: ['apuracao', 'Comissões com nota'] },
  { id: 'sinistros_sem_credito', nome: 'Indenizações a quem não toma crédito', dica: 'Pessoa física, Simples no DAS, condomínio.', onde: ['apuracao', 'Sinistros de quem não toma crédito'] },
  { id: 'sinistros_com_credito', nome: 'Indenizações a quem toma crédito', dica: 'Não reduzem a base nova.', onde: ['apuracao', 'Sinistros de quem toma crédito'] },
  { id: 'compras_pagas', nome: 'Compras com nota', dica: 'Fornecedores, já com o tributo.', onde: ['apuracao', 'Compras pagas'] },
  { id: 'iof', nome: 'IOF de hoje', dica: '7,38% na regra geral, 0,38% em vida e acidentes, zero em rural, garantia e SFH.', unidade: '%' },
];
const OUTROS: CampoDoMes<Campo>[] = [
  { id: 'resseguro_cedido', nome: 'Resseguro cedido', dica: 'Só reduz a conta de hoje.' },
  { id: 'recuperacao_resseguro', nome: 'Recuperação do resseguro', dica: 'Só entra na conta de hoje.' },
  { id: 'salvados', nome: 'Salvados vendidos', dica: 'De quem não toma crédito. Diminuem a indenização que reduz a base.' },
  { id: 'restituicoes', nome: 'Prêmios devolvidos', dica: 'Cancelamentos do mês.' },
  { id: 'cosseguro_cedido', nome: 'Cosseguro cedido', dica: 'A parte de outra companhia.' },
  { id: 'rendimento_reservas', nome: 'Rendimento das reservas', dica: 'O que foi resgatado ou liquidado no mês.', onde: ['apuracao', 'Rendimento das reservas'] },
  { id: 'fracao_sem_credito', nome: 'Prêmio de quem não toma crédito', dica: 'Define a parte do rendimento que entra na base.', unidade: '%' },
  { id: 'base_negativa_anterior', nome: 'Base negativa anterior', dica: 'O que sobrou de deduções de meses passados.', onde: ['apuracao', 'Base negativa de meses anteriores'] },
  { id: 'fracao_regular', nome: 'Fornecedores do regime regular', dica: 'São os que dão crédito cheio.', onde: ['apuracao', 'Fornecedores no regime regular'], unidade: '%' },
];
const LIMITES = { ...Object.fromEntries([...PRINCIPAIS, ...OUTROS].map((c) => [c.id, [0, c.unidade ? 100 : 1e12]])), ano: [ANOS[0], ANOS.at(-1)] } as unknown as Limites<Entrada>;

const converter = (e: Entrada, fator: number): Entrada => ({ ...e, ...Object.fromEntries(PARTES.map((k) => [k, Math.round(e[k] * fator * 1e6) / 1e6])) });

export function CalcularSeguradora({ exemplo, comecarPor, troca, abrir }: PropsDoMes) {
  const contrato = PRODUTOS.find((p) => p.id === exemplo);
  const { valores, mudar, mudou, voltar } = useCenario<Entrada & Record<string, number>>(`mes-da-companhia-${contrato?.id ?? ''}`, { visao: 'contratos', aba: 'calcular' }, converter(contrato ? mesDaSeguradora(contrato) : mesDaCompanhia(), 100), LIMITES);
  const e = converter(valores, 0.01);
  const x = calcularSeguradora(e);
  const contas = contasDaSeguradora(e, x);
  const sobra = sobraDoMes(x.lancamentos, PLANO, x.credito_compras, x.pis_cofins_hoje);
  const curto = (v: number) => reais(v, Math.max(e.premios, x.hoje) >= 100_000 ? 0 : 2);
  const premio = r2(e.premios - e.restituicoes);
  const [antes, depois] = [r2(premio + x.iof_hoje), r2(premio + x.tributo)];
  const verbo = Math.abs(x.a_recolher - x.hoje) < 0.005 ? 'fica em' : `${x.a_recolher < x.hoje ? 'cai' : 'sobe'} de ${curto(x.hoje)} para`;
  const titulo = x.margem < 0 ? `A margem ficou negativa: ${curto(-x.margem)} reduzem os próximos meses` : `O tributo do mês ${verbo} ${curto(x.a_recolher)}`;
  const baixar = () => baixarCsv('mes-da-companhia', planilhaDoMes([...[...PRINCIPAIS, ...OUTROS].map((c) => [c.unidade ? `${c.nome} (%)` : c.nome, valores[c.id]] as const), ['Ano da regra nova', e.ano]], contas, x.lancamentos, PLANO));
  return (
    <Pagina
      troca={troca}
      titulo={titulo}
      guia={`${contrato ? `Os campos abrem com a soma do contrato ${contrato.nome}, como se tudo tivesse ocorrido em um mês só.` : 'Os campos abrem com um mês médio da GCS Seguradora, que é fictícia.'} Troque pelos valores do seu mês. A lei apura o mês inteiro, pelo dinheiro que entrou e saiu.`}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="A apuração do mês na companhia" /></>}
    >
      <Numeros
        className="do-topo"
        itens={[
          { rotulo: 'A recolher no mês', antes: x.hoje, depois: x.a_recolher, formato: curto, tom: tomDe(x.a_recolher - x.hoje), diferenca: comSinal(x.a_recolher - x.hoje, curto), nota: x.saldo_credor ? `E sobram ${curto(x.saldo_credor)} de crédito para os próximos meses.` : 'IOF, PIS e Cofins hoje. IBS e CBS na regra nova.' },
          { rotulo: 'Os clientes pagam', antes, depois, formato: curto, tom: tomDe(depois - antes), diferenca: comSinal(depois - antes, curto), nota: 'Prêmio com o tributo. Quem toma crédito ainda recupera uma parte.' },
          { rotulo: 'Sobra para a companhia', antes: sobra.hoje, depois: sobra.nova, formato: curto, tom: tomDe(sobra.nova - sobra.hoje, false), diferenca: comSinal(sobra.nova - sobra.hoje, curto), nota: 'Antes de pessoal, outras despesas e IR.' },
        ]}
      />
      <div className="mesa">
        <Painel titulo="Os valores do mês" mudou={mudou} voltar={voltar} aoVivo={[['Hoje', curto(x.hoje)], ['Regra nova', curto(x.a_recolher)]]}>
          <div className="campos">
            <Lista rotulo="Começar por" valor={contrato?.id ?? ''} mudar={(id) => comecarPor(id || undefined)} opcoes={[['', 'GCS Seguradora, um mês'], ...PRODUTOS.map((p) => [p.id, p.nome] as const)]} />
            <Lista rotulo="Ano da regra nova" valor={e.ano} mudar={(ano) => mudar({ ano })} opcoes={ANOS.map((a) => [a, a === 2027 ? '2027, de março em diante' : String(a)] as const)} />
          </div>
          <Campos lista={PRINCIPAIS} valores={valores} mudar={mudar} />
          <Dobra titulo="Mais campos" nota="Resseguro, salvados, rendimento e saldo anterior"><Campos lista={OUTROS} valores={valores} mudar={mudar} /></Dobra>
        </Painel>
        <Bloco titulo="A conta do mês" intro="Hoje o tributo incide sobre o prêmio e sobre o prêmio retido. Na regra nova, incide sobre a margem.">
          <DuasContas contas={contas} tituloNovo={`Pela regra nova, em ${e.ano}`} />
        </Bloco>
        <ParaConferir
          passos={passosDaSeguradora(e)}
          lancamentos={x.lancamentos}
          notaDosLancamentos="Com os códigos do elenco da SUSEP"
          plano={PLANO}
          baixar={baixar}
          regras={['base-e-a-margem', 'aliquota-do-seguro', 'sinistro-conforme-segurado', 'comissao-deduzida-com-tributo', 'rendimento-das-reservas', 'base-negativa', 'resseguro-cedido', 'aliquota-geral', 'cbs-so-abate-cbs', 'divisao-ate-2028', 'contas-da-cbs', 'estimar-e-aferir', 'leitura-das-contas', 'iof-de-hoje', 'pis-cofins-de-hoje', 'comissao-nao-reduz-pis-cofins', contrato ? 'exemplos-ficticios' : 'companhia-gcs']}
        />
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'colaborador/seguradora/fiscal', nome: 'A rotina do Fiscal', texto: 'O que entregar, até quando e quem manda cada número desta conta.' },
          { para: 'contratos/creditos', texto: 'Dúvida sobre um pagamento? Ache se ele reduz a base ou dá crédito.' },
          { para: 'executivo/impacto/seguradora', nome: 'O ano inteiro da companhia', texto: 'Tributo, lucro, preço e caixa, com o que muda por cliente.' },
        ]}
      />
    </Pagina>
  );
}
