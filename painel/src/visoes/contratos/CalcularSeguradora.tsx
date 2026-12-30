import { Lista } from '../../componentes/controles';
import { Numeros, tomDe } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { contasDaSeguradora, mesDaCompanhia, planilhaDoMes } from '../../comum/calculo';
import { useCenario, type Limites } from '../../comum/cenario';
import { comSinal, reais } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { passosDaSeguradora } from '../../comum/passos';
import { mesDaSeguradora, produtosDe, type MesDaCompanhia } from '../../comum/vidas';
import { calcularSeguradora } from '../../motor/apuracao';
import { ANOS } from '../../motor/regras';
import { Campos, DuasContas, ParaConferir, type CampoDoMes, type PropsDoMes } from './Mes';

type Campo = keyof MesDaCompanhia;
const PRODUTOS = produtosDe('seguradora');
/** Campos em porcentagem na tela. No motor, a mesma parte vai de 0 a 1. */
const PARTES: Campo[] = ['parte_com_credito', 'fracao_regular'];
const CAIXA: CampoDoMes<Campo>[] = [
  { id: 'premios_recebidos', nome: 'Prêmios recebidos', dica: 'O total que entrou, com o tributo dentro.', onde: ['apuracao', 'Prêmios recebidos'] },
  { id: 'parte_com_credito', nome: 'Parte de quem toma crédito', dica: 'Empresa no regime regular.', onde: ['apuracao', 'Prêmio de quem toma crédito'], unidade: '%' },
  { id: 'sinistros_sem_credito', nome: 'Indenizações a quem não toma crédito', dica: 'Pessoa física, Simples no DAS, condomínio.', onde: ['apuracao', 'Sinistros de quem não toma crédito'] },
  { id: 'sinistros_com_credito', nome: 'Indenizações a quem toma crédito', dica: 'Só reduzem a conta de hoje.', onde: ['apuracao', 'Sinistros de quem toma crédito'] },
  { id: 'comissoes', nome: 'Comissões pagas com nota', dica: 'O total pago aos corretores.', onde: ['apuracao', 'Comissões com nota'] },
];
const COMPETENCIA: CampoDoMes<Campo>[] = [
  { id: 'premios_emitidos', nome: 'Prêmios emitidos', dica: 'Mesmo sem receber.', onde: ['apuracao', 'Prêmios emitidos'] },
  { id: 'aumento_ppng', nome: 'Parte que foi para a provisão', dica: 'O risco que ainda vai correr.', onde: ['apuracao', 'Parte que foi para a provisão'] },
];
const OUTROS: CampoDoMes<Campo>[] = [
  { id: 'compras_pagas', nome: 'Compras com nota', dica: 'Fornecedores, já com o tributo.', onde: ['apuracao', 'Compras pagas'] },
  { id: 'fracao_regular', nome: 'Fornecedores do regime regular', dica: 'São os que dão crédito cheio.', onde: ['apuracao', 'Fornecedores no regime regular'], unidade: '%' },
  { id: 'rendimento_reservas', nome: 'Rendimento das reservas', dica: 'O que foi resgatado ou liquidado no mês.', onde: ['apuracao', 'Rendimento das reservas'] },
  { id: 'salvados', nome: 'Salvados vendidos', dica: 'De quem não toma crédito. Voltam para a base.' },
  { id: 'restituicoes', nome: 'Prêmios devolvidos', dica: 'Cancelamentos do mês.' },
  { id: 'base_negativa_anterior', nome: 'Base negativa anterior', dica: 'De quem não toma crédito.', onde: ['apuracao', 'Base negativa de meses anteriores'] },
  { id: 'cosseguro_cedido', nome: 'Cosseguro cedido', dica: 'A parte de outra companhia.' },
  { id: 'resseguro_cedido', nome: 'Resseguro cedido', dica: 'Só reduz a conta de hoje.' },
  { id: 'recuperacao_resseguro', nome: 'Recuperação do resseguro', dica: 'Só entra na conta de hoje, com os salvados de quem toma crédito.' },
];
const CAMPOS = [...CAIXA, ...COMPETENCIA, ...OUTROS];
const LIMITES = { ...Object.fromEntries(CAMPOS.map((c) => [c.id, [0, c.unidade ? 100 : 1e12]])), ano: [ANOS[0], ANOS.at(-1), 1] } as unknown as Limites<MesDaCompanhia>;

const converter = (e: MesDaCompanhia, fator: number): MesDaCompanhia => ({ ...e, ...Object.fromEntries(PARTES.map((k) => [k, Math.round(e[k] * fator * 1e6) / 1e6])) });

export function CalcularSeguradora({ exemplo, comecarPor, troca, abrir }: PropsDoMes) {
  const contrato = PRODUTOS.find((p) => p.id === exemplo);
  const { valores, mudar, mudou, voltar } = useCenario<MesDaCompanhia>(`mes-da-companhia-${contrato?.id ?? ''}`, { visao: 'contratos', aba: 'calcular' }, converter(contrato ? mesDaSeguradora(contrato) : mesDaCompanhia(), 100), LIMITES);
  const e = converter(valores, 0.01);
  const x = calcularSeguradora(e);
  const contas = contasDaSeguradora(e, x);
  const hoje = x.hoje.tributo;
  const curto = (v: number) => reais(v, Math.max(e.premios_recebidos, e.premios_emitidos) >= 100_000 ? 0 : 2);
  const negativa = Math.min(x.sem_credito.base_cbs, x.com_credito.base_cbs, 0);
  const verbo = Math.abs(x.a_recolher - hoje) < 0.005 ? 'fica em' : `${x.a_recolher < hoje ? 'cai' : 'sobe'} de ${curto(hoje)} para`;
  const titulo = negativa && !x.tributo ? `A base ficou negativa: ${curto(-negativa)} reduzem os próximos meses` : `O tributo do mês ${verbo} ${curto(x.a_recolher)}`;
  const baixar = () => baixarCsv('mes-da-companhia', planilhaDoMes([...CAMPOS.map((c) => [c.unidade ? `${c.nome} (%)` : c.nome, valores[c.id]] as const), ['Ano da regra nova', e.ano]], contas, [], {}));
  return (
    <Pagina
      troca={troca}
      titulo={titulo}
      guia={`${contrato ? `Os campos abrem com a soma do contrato ${contrato.nome}, como se tudo tivesse ocorrido em um mês só.` : 'Os campos abrem com um mês médio da GCS Seguradora, que é fictícia.'} Troque pelos valores do seu mês. Hoje conta o que foi emitido e ganho. Na regra nova conta o que entrou e saiu do caixa.`}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="A apuração do mês na companhia" /></>}
    >
      <Numeros
        itens={[
          { rotulo: 'A recolher no mês', antes: hoje, depois: x.a_recolher, formato: curto, tom: tomDe(x.a_recolher - hoje), diferenca: comSinal(x.a_recolher - hoje, curto), nota: x.saldo_credor ? `E sobram ${curto(x.saldo_credor)} de crédito para os próximos meses.` : 'PIS e Cofins hoje. IBS e CBS na regra nova.' },
          { rotulo: 'Base do mês', antes: x.hoje.base, depois: x.sem_credito.apurada_cbs + x.com_credito.apurada_cbs, formato: curto, tom: 'igual', nota: negativa ? `Uma das bases ficou negativa em ${curto(-negativa)} e espera os próximos meses.` : 'Hoje é o prêmio ganho menos sinistro. Na regra nova são duas bases, uma para cada tipo de cliente.' },
          { rotulo: 'Crédito dos clientes empresa', antes: 0, depois: x.com_credito.tributo, formato: curto, tom: tomDe(x.com_credito.tributo, false), diferenca: 'Novo direito', nota: 'O tributo da base de quem toma crédito, que o segurado recupera.' },
        ]}
      />
      <div className="mesa">
        <Painel titulo="Os valores do mês" mudou={mudou} voltar={voltar} aoVivo={[['Hoje', curto(hoje)], ['Regra nova', curto(x.a_recolher)]]}>
          <div className="campos">
            <Lista rotulo="Começar por" valor={contrato?.id ?? ''} mudar={(id) => comecarPor(id || undefined)} opcoes={[['', 'GCS Seguradora, um mês'], ...PRODUTOS.map((p) => [p.id, p.nome] as const)]} />
            <Lista rotulo="Ano da regra nova" valor={e.ano} mudar={(ano) => mudar({ ano })} opcoes={ANOS.map((a) => [a, a === 2027 ? '2027, de março em diante' : String(a)] as const)} />
          </div>
          <h3>O que passou pelo caixa</h3>
          <Campos lista={CAIXA} valores={valores} mudar={mudar} />
          <h3>O que conta só hoje, pela competência</h3>
          <Campos lista={COMPETENCIA} valores={valores} mudar={mudar} />
          <Dobra titulo="Mais campos" nota="Compras, rendimento, salvados, resseguro e saldo anterior"><Campos lista={OUTROS} valores={valores} mudar={mudar} /></Dobra>
        </Painel>
        <Bloco titulo="A conta do mês" intro="Hoje a base parte do prêmio emitido e espera o risco correr. Na regra nova ela parte do dinheiro que entrou, separa os clientes em duas bases e tira o tributo de dentro.">
          <DuasContas contas={contas} tituloNovo={`Pela regra nova, em ${e.ano}`} />
        </Bloco>
        <ParaConferir
          passos={passosDaSeguradora(e)}
          lancamentos={[]}
          plano={{}}
          baixar={baixar}
          regras={['da-competencia-ao-caixa', 'duas-bases', 'base-e-a-margem', 'aliquota-do-seguro', 'sinistro-conforme-segurado', 'comissao-deduzida-com-tributo', 'rendimento-das-reservas', 'base-negativa', 'resseguro-cedido', 'aliquota-geral', 'cbs-so-abate-cbs', 'divisao-ate-2028', 'dere-fechar-confessa', 'pis-cofins-de-hoje', 'premio-ganho', 'comissao-nao-reduz-pis-cofins', contrato ? 'exemplos-ficticios' : 'companhia-gcs']}
        />
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/mes', texto: 'O mesmo mês montado conta por conta, com o balancete, os eventos e os lançamentos.' },
          { para: 'colaborador/seguradora/fiscal', nome: 'A rotina do Fiscal', texto: 'O que entregar, até quando e quem manda cada número desta conta.' },
          { para: 'contratos/creditos', texto: 'Dúvida sobre um pagamento? Ache se ele reduz a base ou dá crédito.' },
        ]}
      />
    </Pagina>
  );
}
