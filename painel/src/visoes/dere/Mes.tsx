import { Controle } from '../../componentes/controles';
import { Conta, emMi, Numeros, Tabela, tomDe, type LinhaDaConta } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { Selo } from '../../componentes/Selos';
import { useCenario } from '../../comum/cenario';
import { AVISO_RITMO } from '../../comum/companhia';
import { apuracaoPorTributo, BASES, baseApurada, CENARIO_DO_MES, CODIGOS, dosDois, fatosNasDuas, ganhoDe, LIMITES_DO_MES, linhasDaBase, mesCom, mesDe, MESES, type CenarioDoMes, type GrupoDaBase, type MesDaDere } from '../../comum/dere';
import { milhares, num, pct, reais, taxa } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import type { Abrir } from '../../comum/rotas';
import { r2 } from '../../motor/base';
import { ALIQUOTAS, aliquotaFinanceira } from '../../motor/regras';
import { Envios } from './Envios';
import { planilhaDaDere } from './planilha';

const { total: SEGURO, cbs: CBS, ibs: IBS } = aliquotaFinanceira(2027);
const DIVISOR = num(1 + SEGURO, 4);
const PIS_COFINS = ALIQUOTAS.regra_atual.pis_cofins_companhia;
const [APLICACAO, { dispositivo: DA_APLICACAO }] = Object.entries(CODIGOS).find(([, c]) => c.efeito === 'aplicacao')!;

/** Os doze meses do exemplo, sempre à vista. */
export const Meses = ({ atual, trocar }: { atual: string; trocar: (mes: string) => void }) => (
  <div className="meses" role="group" aria-label="Mês da apuração">
    {MESES.map((m) => <button key={m.mes} type="button" aria-pressed={m.mes === atual} title={m.nome} onClick={() => trocar(m.mes)}>{m.curto} <small>{m.mes.slice(2, 4)}</small></button>)}
  </div>
);

/** O fato que muda cada tributo. */
const HIPOTESES: { id: Exclude<keyof CenarioDoMes, 'credita'>; nome: string; dica: string; valor: (m: MesDaDere) => number }[] = [
  { id: 'ganho', nome: 'Prêmio ganho', dica: 'O risco que correu no mês. Muda só PIS e Cofins.', valor: (m) => r2(ganhoDe(m.fatos.sem) + ganhoDe(m.fatos.com)) },
  { id: 'recebido', nome: 'Prêmio recebido', dica: 'O dinheiro que entrou. Muda só IBS e CBS.', valor: (m) => r2(dosDois(m.fatos, 'recebido') + dosDois(m.fatos, 'antigo')) },
  { id: 'pago', nome: 'Sinistro pago', dica: 'Muda os dois. Na regra nova, só o de quem não toma crédito.', valor: (m) => dosDois(m.fatos, 'pago') },
  { id: 'comissao', nome: 'Comissão paga', dica: 'Muda só IBS e CBS.', valor: (m) => dosDois(m.fatos, 'comissao_paga') },
];

const naoConta = <span className="fora-da-conta">não conta</span>;

/** O mês inteiro em uma tabela: o que conta em cada regra e quanto. */
function NasDuasRegras({ m }: { m: MesDaDere }) {
  const fatos = fatosNasDuas(m).filter((f) => f.hoje || f.nova);
  const a = m.apuracao;
  const soIbs = r2(m.sem.transicao + m.com.transicao);
  const semBase = m.sem.margem < 0 || m.com.margem < 0;
  const linhas = [
    ...fatos.map((f) => ({ ...f, total: false })),
    { nome: 'Soma', nota: undefined, hoje: m.hoje.base, nova: r2(m.sem.margem + m.com.margem), total: true },
    {
      nome: 'Tributo', hoje: m.hoje.tributo, nova: a.tributo, total: true,
      nota: `Hoje, ${taxa(PIS_COFINS)} da soma. Na regra nova, a soma é dividida por ${DIVISOR} e paga ${taxa(SEGURO)}${soIbs ? `, menos a CBS de ${emMi(soIbs)} que já pagaram PIS e Cofins` : ''}${semBase ? '. A base negativa de um grupo não reduz a do outro' : m.sem.usada_cbs || m.com.usada_cbs ? ', depois de abater a base negativa do mês anterior' : ''}.`,
    },
    { nome: 'Crédito das compras', nota: undefined, hoje: null, nova: -a.credito_usado, total: false },
    { nome: 'A pagar', nota: undefined, hoje: m.hoje.tributo, nova: a.a_recolher, total: true },
  ];
  const valor = (v: number | null) => (v === null ? naoConta : milhares(v));
  return (
    <Tabela
      titulo="Em R$ mil"
      empilha={false}
      linhas={linhas}
      chave={(l) => l.nome}
      total={(l) => l.total}
      colunas={[
        { nome: 'Fato do mês', valor: (l) => <>{l.nome}{l.nota && <small>{l.nota}</small>}</> },
        { nome: 'Hoje, pela competência', numero: true, valor: (l) => valor(l.hoje) },
        { nome: 'Regra nova, pelo caixa', numero: true, valor: (l) => valor(l.nova) },
      ]}
    />
  );
}

/** Uma base da DeRE, código por código, até o tributo. */
function Base({ m, g }: { m: MesDaDere; g: GrupoDaBase }) {
  const b = m[g];
  const { codigo, nome, debito } = BASES[g];
  const juntas = b.base_ibs === b.base_cbs;
  const usada = b.usada_cbs || b.usada_ibs;
  const parteSem = m.rendimento ? b.aplicacoes / m.rendimento : 0;
  const linhas: (LinhaDaConta | false)[] = [
    ...linhasDaBase(m, g).map((l) => ({ nome: l.nome, valor: reais(l.valor), nota: `${l.codTrib}. ${l.dispositivo}${l.efeito === 'transicao' ? '. Só paga IBS' : ''}` })),
    b.aplicacoes > 0 && { nome: 'Rendimento das reservas', valor: reais(b.aplicacoes), nota: `${APLICACAO}. ${DA_APLICACAO}. São ${pct(parteSem, 0)} de ${reais(m.rendimento)}: o prêmio de quem não toma crédito ÷ o prêmio de todos` },
    g === 'com' && { nome: 'Indenização paga', valor: 'Não reduz', nota: `${reais(m.fatos.com.pago)}. O segurado credita o tributo do prêmio` },
    { nome: 'Soma', valor: reais(b.margem), total: true },
    juntas && { nome: b.base_cbs < 0 ? 'Base negativa' : 'Base, sem o tributo de dentro', valor: reais(b.base_cbs), nota: b.base_cbs < 0 ? `Soma ÷ ${DIVISOR}. Espera os próximos meses, nesta mesma base` : `Soma ÷ ${DIVISOR}` },
    !juntas && { nome: 'Base da CBS', valor: reais(b.base_cbs), nota: `Sem a parte que já pagou PIS e Cofins, ÷ ${DIVISOR}` },
    !juntas && { nome: 'Base do IBS', valor: reais(b.base_ibs), nota: `Mais essa parte ÷ ${num(1 + IBS!, 5)}` },
    usada > 0 && { nome: 'Base negativa do mês anterior', valor: reais(-usada) },
    usada > 0 && { nome: 'Base que paga', valor: reais(b.apurada_cbs) },
    { nome: 'CBS', valor: reais(b.cbs!), nota: `${taxa(CBS!, 3)} da base` },
    { nome: 'IBS do estado', valor: reais(b.ibs_estadual!), nota: `${taxa(IBS! / 2, 3)} da base` },
    { nome: 'IBS do município', valor: reais(b.ibs_municipal!), nota: `${taxa(IBS! / 2, 3)} da base` },
    { nome: 'Tributo desta base', valor: reais(b.tributo), total: true },
  ];
  return (
    <div>
      <h3>Base {codigo}</h3>
      <p className="apoio">{nome}. O débito nasce no {debito}.</p>
      <Conta linhas={linhas} />
    </div>
  );
}

const Apuracao = ({ m }: { m: MesDaDere }) => (
  <Tabela
    linhas={apuracaoPorTributo(m)}
    chave={(l) => l.nome}
    total={(l) => !!l.total}
    colunas={[
      { nome: 'Tributo', valor: (l) => l.nome },
      { nome: 'Base 3020', numero: true, valor: (l) => reais(l.sem) },
      { nome: 'Base 3010', numero: true, valor: (l) => reais(l.com) },
      { nome: 'Crédito das compras', numero: true, valor: (l) => reais(-l.credito) },
      { nome: 'A pagar', numero: true, valor: (l) => <b>{reais(l.a_pagar)}</b> },
    ]}
  />
);

export function Mes({ mes, trocar, abrir }: { mes: string; trocar: (mes: string) => void; abrir: Abrir }) {
  const { valores: c, mudar, mudou, voltar } = useCenario('dere-mes', { visao: 'dere', aba: 'mes' }, CENARIO_DO_MES, LIMITES_DO_MES);
  const m = mesCom(mes, c);
  const { nome, fato } = mesDe(mes);
  const a = m.apuracao;
  const exemplo = mesCom(mes, { ...CENARIO_DO_MES, credita: c.credita });
  const base = baseApurada(m);
  return (
    <Pagina
      titulo={`A DeRE de ${nome}`}
      guia="A companhia escritura pela competência. A DeRE lê o que entrou e saiu em cada conta, soma em duas bases e devolve a CBS e o IBS do mês. A GCS Seguradora é fictícia."
      acoes={
        <>
          <button type="button" className="botao leve" onClick={() => baixarCsv(`dere-gcs-${mes}`, planilhaDaDere(m, nome))}><Icone nome="baixar" />Baixar planilha</button>
          <BotaoImprimir />
          <BotaoCompartilhar titulo={`A DeRE de ${nome}`} />
        </>
      }
    >
      <Meses atual={mes} trocar={trocar} />
      {fato && <p className="fato-do-mes"><Selo grau="exemplo" /> {fato}</p>}
      <Numeros
        itens={[
          { rotulo: 'A pagar pelo mês', antes: m.hoje.tributo, depois: a.a_recolher, formato: emMi, tom: tomDe(a.a_recolher - m.hoje.tributo), nota: 'PIS e Cofins hoje. IBS e CBS na regra nova, já sem o crédito das compras.' },
          { rotulo: 'Base do mês', antes: m.hoje.base, depois: base, formato: emMi, tom: 'igual', nota: 'Hoje, prêmio ganho menos sinistro. Na regra nova, duas bases separadas.' },
          { rotulo: 'Crédito dos clientes empresa', antes: 0, depois: m.com.tributo, formato: emMi, tom: tomDe(m.com.tributo, false), diferenca: 'Novo direito', nota: 'O tributo da base 3010, que o segurado recupera.' },
        ]}
      />
      <div className="mesa">
        <Painel titulo="E se o mês fosse outro?" mudou={mudou} voltar={voltar} aoVivo={[['PIS e Cofins', emMi(m.hoje.tributo)], ['IBS e CBS', emMi(a.a_recolher)]]}>
          <div>
            {HIPOTESES.map((h) => <Controle key={h.id} rotulo={h.nome} valor={c[h.id]} max={200} formato={(v) => emMi((h.valor(exemplo) * v) / 100)} mudar={(v) => mudar({ [h.id]: v })} dica={h.dica} />)}
            <Controle rotulo="Prêmio de quem toma crédito" valor={c.credita} max={80} formato={(v) => `${v}%`} mudar={(credita) => mudar({ credita })} dica="Passa da base 3020 para a 3010. O sinistro deles deixa de reduzir." />
          </div>
        </Painel>

        <Bloco titulo="O mesmo mês, nas duas regras" intro="Hoje o prêmio conta quando o risco corre. Na regra nova, conta quando o dinheiro entra. O sinistro só conta quando é pago, nas duas.">
          <NasDuasRegras m={m} />
          <Regras regras={['pis-cofins-de-hoje', 'premio-ganho', 'da-competencia-ao-caixa', 'resseguro-cedido']} />
        </Bloco>

        <Bloco titulo="As duas bases" intro="O manual separa quem toma crédito de quem não toma. Prêmio, sinistro e comissão ficam na base do próprio segurado. Se uma base fica negativa, ela não reduz a outra.">
          <div className="duas"><Base m={m} g="sem" /><Base m={m} g="com" /></div>
          <Regras regras={['duas-bases', 'base-e-a-margem', 'sinistro-conforme-segurado', 'rendimento-das-reservas', 'base-negativa', ...(m.sem.transicao ? ['premio-que-ja-pagou-pis-cofins', 'quanto-ja-pagou-pis-cofins'] : [])]} />
        </Bloco>

        <Bloco titulo="A apuração do mês" intro="CBS só abate CBS, e IBS só abate IBS. O crédito é o tributo que veio nas compras com nota.">
          <Apuracao m={m} />
          <p>O IBS se divide ao meio entre o estado e o município do segurado. Quem paga tudo no mês seguinte não precisa estimar. <BaseLegal regras={['prazo-de-pagamento', 'cbs-so-abate-cbs', 'divisao-ate-2028', 'aliquota-geral']} /></p>
          {mes.startsWith('2028') && <Regras regras={['divisao-de-2028']} />}
        </Bloco>
      </div>

      <Envios m={m} mes={mes} />

      <Bloco titulo="O que é hipótese aqui">
        <Dobra titulo="De onde vêm os números" nota="Companhia, ritmo do ano e contas auxiliares">
          <p>{AVISO_RITMO}</p>
          <Regras regras={['companhia-gcs', 'exemplos-ficticios', 'tributo-dentro-do-premio', 'premio-ganho']} />
        </Dobra>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/ano', texto: 'Os doze meses lado a lado e o que faz um mês pagar mais do que o outro.' },
          { para: 'dere/contas', texto: 'Que conta entra na base, por que lado e com qual código.' },
          { para: 'contratos/calcular/seguradora', nome: 'Calcular o seu mês', texto: 'Digite os valores da sua companhia e veja a mesma apuração.' },
        ]}
      />
    </Pagina>
  );
}
