import { Lista } from '../../componentes/controles';
import { Numeros, tomDe } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { contasDaResseguradora, mesDaGcsResseguradora, planilhaDoMes, sobraDoMes } from '../../comum/calculo';
import { useCenario, type Limites } from '../../comum/cenario';
import { planoDe } from '../../comum/contabil';
import { TIPOS } from '../../comum/executivo';
import { comSinal, reais } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { passosDaResseguradora } from '../../comum/passos';
import { mesDaResseguradora, produtosDe } from '../../comum/vidas';
import { calcularResseguradora, TIPOS_RESSEGURADORA, type EntradaResseguradora } from '../../motor/apuracao';
import { Campos, DuasContas, ParaConferir, type CampoDoMes, type PropsDoMes } from './Mes';

type Entrada = Required<EntradaResseguradora>;
/** O tipo vira posição na lista, para caber no endereço. */
type Valores = Record<keyof Entrada, number>;
const PLANO = planoDe('resseguradora');
const CONTRATOS = produtosDe('resseguradora');
const PRINCIPAIS: CampoDoMes<keyof Entrada>[] = [
  { id: 'premios_aceitos', nome: 'Prêmio aceito', dica: 'Vem das cedentes.', onde: ['resseguradora', 'Prêmio aceito e retrocessão'] },
  { id: 'sinistros', nome: 'Indenizações pagas', dica: 'A parte da resseguradora.' },
  { id: 'compras_pagas', nome: 'Compras com nota', dica: 'Fornecedores, já com o tributo.', onde: ['resseguradora', 'Compras pagas'] },
];
const OUTROS: CampoDoMes<keyof Entrada>[] = [
  { id: 'retrocessao', nome: 'Retrocessão', dica: 'Repassada a outra resseguradora.', onde: ['resseguradora', 'Prêmio aceito e retrocessão'] },
  { id: 'aumento_ppng', nome: 'Parte que foi para a provisão', dica: 'O risco que ainda vai correr.', onde: ['resseguradora', 'Parte que foi para a provisão'] },
  { id: 'comissoes', nome: 'Comissão às cedentes', dica: 'Prevista no contrato.' },
  { id: 'fracao_regular', nome: 'Fornecedores do regime regular', dica: 'São os que dão crédito cheio.', onde: ['resseguradora', 'Fornecedores no regime regular'], unidade: '%' },
];
const LIMITES = { ...Object.fromEntries([...PRINCIPAIS, ...OUTROS].map((c) => [c.id, [0, c.unidade ? 100 : 1e12]])), tipo: [0, TIPOS.length - 1, 1] } as unknown as Limites<Valores>;

const paraTela = (e: Entrada): Valores => ({ ...e, fracao_regular: e.fracao_regular * 100, tipo: TIPOS.findIndex(([t]) => t === e.tipo) });

export function CalcularResseguradora({ exemplo, comecarPor, troca, abrir }: PropsDoMes) {
  const contrato = CONTRATOS.find((p) => p.id === exemplo);
  const { valores, mudar, mudou, voltar } = useCenario<Valores>(`mes-da-resseguradora-${contrato?.id ?? ''}`, { visao: 'contratos', aba: 'calcular' }, paraTela(contrato ? mesDaResseguradora(contrato) : mesDaGcsResseguradora()), LIMITES);
  const e: Entrada = { ...valores, fracao_regular: valores.fracao_regular / 100, tipo: TIPOS[valores.tipo][0] };
  const x = calcularResseguradora(e);
  const { cedente_importa: importa, credito_no_pais: credita } = TIPOS_RESSEGURADORA[e.tipo];
  const contas = contasDaResseguradora(e, x);
  const sobra = sobraDoMes(x.lancamentos, PLANO, x.credito_compras, x.hoje);
  const curto = (v: number) => reais(v, e.premios_aceitos >= 100_000 ? 0 : 2);
  const baixar = () => baixarCsv('mes-da-resseguradora', planilhaDoMes([['Tipo de resseguradora', TIPOS[valores.tipo][1]], ...[...PRINCIPAIS, ...OUTROS].map((c) => [c.unidade ? `${c.nome} (%)` : c.nome, valores[c.id]] as const)], contas, x.lancamentos, PLANO));
  return (
    <Pagina
      troca={troca}
      titulo={x.saldo_credor ? `Nada a recolher, e ${curto(x.saldo_credor)} de crédito no mês` : 'Nada a recolher, e nenhum crédito no mês'}
      guia={`${contrato ? `Os campos abrem com a soma do contrato ${contrato.nome}, como se tudo tivesse ocorrido em um mês só.` : 'Os campos abrem com um mês da GCS Resseguradora, que é fictícia.'} Troque pelos valores do seu mês. O prêmio tem alíquota zero${credita ? ', e por isso o que muda o resultado são as compras' : ''}.`}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="A apuração do mês na resseguradora" /></>}
    >
      <Numeros
        itens={[
          importa
            ? { rotulo: 'Quem cede paga na importação', antes: x.importacao_hoje, depois: 0, formato: curto, tom: tomDe(-x.importacao_hoje), diferenca: comSinal(-x.importacao_hoje, curto), nota: 'PIS e Cofins de importação hoje. Alíquota zero de IBS e CBS na regra nova.' }
            : { rotulo: 'A recolher no mês', antes: x.hoje, depois: 0, formato: curto, tom: tomDe(-x.hoje), diferenca: comSinal(-x.hoje, curto), nota: 'PIS e Cofins hoje. Alíquota zero de IBS e CBS na regra nova.' },
          { rotulo: 'Crédito das compras', antes: 0, depois: x.saldo_credor, formato: curto, tom: tomDe(x.saldo_credor, false), diferenca: 'Novo direito', nota: credita ? 'Pode ser pedido em dinheiro.' : 'A conta só dá crédito das compras à resseguradora local.' },
          { rotulo: 'Sobra para a resseguradora', antes: sobra.hoje, depois: sobra.nova, formato: curto, tom: tomDe(sobra.nova - sobra.hoje, false), diferenca: comSinal(sobra.nova - sobra.hoje, curto), nota: 'Antes de pessoal, outras despesas e IR.' },
        ]}
      />
      <div className="mesa">
        <Painel titulo="Os valores do mês" mudou={mudou} voltar={voltar} aoVivo={[['Hoje', curto(x.hoje + x.importacao_hoje)], ['Regra nova', curto(0)], ['Crédito', curto(x.saldo_credor)]]}>
          <div className="campos">
            <Lista rotulo="Começar por" valor={contrato?.id ?? ''} mudar={(id) => comecarPor(id || undefined)} opcoes={[['', 'GCS Resseguradora, um mês'], ...CONTRATOS.map((p) => [p.id, p.nome] as const)]} />
            <Lista rotulo="Tipo de resseguradora" dica="Está no cadastro da SUSEP." valor={valores.tipo} mudar={(tipo) => mudar({ tipo })} opcoes={TIPOS.map(([, nome], i) => [i, nome] as const)} />
          </div>
          <Campos lista={PRINCIPAIS} valores={valores} mudar={mudar} />
          <Dobra titulo="Mais campos" nota="Retrocessão, provisão, comissão e fornecedores"><Campos lista={OUTROS} valores={valores} mudar={mudar} /></Dobra>
        </Painel>
        <Bloco titulo="A conta do mês" intro={credita ? 'A alíquota zero não é isenção. A diferença é que o crédito das compras continua valendo.' : 'O prêmio fica com alíquota zero. O crédito das compras fica fora, porque não foi localizada orientação para este tipo.'}>
          <DuasContas contas={contas} tituloNovo="Pela regra nova" />
        </Bloco>
        <ParaConferir
          passos={passosDaResseguradora(e)}
          lancamentos={x.lancamentos}
          notaDosLancamentos="Com os códigos do elenco da SUSEP"
          plano={PLANO}
          baixar={baixar}
          regras={['resseguro-aliquota-zero', 'resseguro-mantem-credito', 'resseguro-sem-credito-ao-comprador', 'tipos-de-resseguradora', 'pis-cofins-supervisionadas', 'premio-ganho', 'admitida-paga-como-local', 'resseguro-ao-exterior-hoje', 'intermediacao-hoje', 'comissao-a-cedente', 'aliquota-geral', 'quando-nasce-o-credito', 'saldo-credor-da-resseguradora', 'contas-da-cbs', 'leitura-das-contas', 'exemplos-ficticios']}
        />
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'colaborador/resseguradora/fiscal', nome: 'A rotina do Fiscal', texto: 'Como juntar as notas, pedir o crédito e acompanhar o prazo.' },
          { para: 'executivo/impacto/resseguradora', nome: 'O efeito no resultado', texto: 'O mesmo mês com o que muda no preço para a cedente.' },
          { para: 'contratos/resseguro', nome: 'Os contratos de resseguro', texto: 'Sete contratos, do prêmio ao último sinistro.' },
        ]}
      />
    </Pagina>
  );
}
