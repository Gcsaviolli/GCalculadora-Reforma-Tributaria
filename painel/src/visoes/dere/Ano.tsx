import { Conta, emMi, mi, milhoes, Tabela } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Aviso, Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { CLIENTES_INICIAIS, companhiaCom, dereCom } from '../../comum/companhia';
import { mesDe, MESES, type MesDaDere } from '../../comum/dere';
import { milhares, reais } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import type { Abrir } from '../../comum/rotas';
import { r2 } from '../../motor/base';

const ANO = dereCom(CLIENTES_INICIAIS);
const doMes = (mes: string) => ANO.meses.find((m) => m.mes === mes)!;
const TETO = Math.max(...ANO.meses.map((m) => Math.max(m.apuracao.a_recolher, m.hoje.tributo)));
const altura = (v: number) => ({ height: `${(v / TETO) * 100}%` });
const receitaDe = (m: MesDaDere) => r2(m.sem.receitas + m.sem.transicao + m.com.receitas + m.com.transicao);

/** Cada mês é um par de colunas e leva à DeRE dele. */
const Colunas = ({ abrir }: { abrir: Abrir }) => (
  <figure className="ano-em-colunas">
    <figcaption>Tributo a pagar por mês, em R$ milhões <span className="legenda-do-ano"><i />Hoje <i className="da-regra-nova" />Regra nova</span></figcaption>
    <ol>
      {ANO.meses.map((m) => {
        const { nome, curto } = mesDe(m.mes);
        return (
          <li key={m.mes}>
            <Ir para={`dere/mes/${m.mes}`} abrir={abrir}>
              <span className="so-leitor">{nome}: {emMi(m.hoje.tributo)} hoje e {emMi(m.apuracao.a_recolher)} na regra nova</span>
              <b aria-hidden="true">{mi(m.apuracao.a_recolher).replace('\u00a0mi', '')}</b>
              <span className="par-de-colunas" aria-hidden="true"><i style={altura(m.hoje.tributo)} /><i style={altura(m.apuracao.a_recolher)} /></span>
              <span aria-hidden="true">{curto}</span>
            </Ir>
          </li>
        );
      })}
    </ol>
  </figure>
);

/** O mês em que a dedução passa da receita, e o que acontece no seguinte. */
const [NOVEMBRO, DEZEMBRO] = [doMes('2027-11'), doMes('2027-12')];
const BaseNegativa = ({ abrir }: { abrir: Abrir }) => (
  <div className="duas">
    <div>
      <h3><Ir para="dere/mes/2027-11" abrir={abrir}>Novembro</Ir></h3>
      <Conta
        linhas={[
          { nome: 'Entrou, de quem não credita', valor: reais(NOVEMBRO.sem.receitas + NOVEMBRO.sem.aplicacoes, 0), nota: 'Prêmio, salvado, ressarcimento e rendimento' },
          { nome: 'Saiu e reduz a base', valor: reais(-NOVEMBRO.sem.deducoes, 0), nota: 'Com o granizo, os sinistros pagos quase triplicam' },
          { nome: 'Base 3020', valor: reais(NOVEMBRO.sem.base_cbs, 0), nota: 'Negativa. Não paga nada', total: true },
          { nome: 'Base 3010', valor: reais(NOVEMBRO.com.apurada_cbs, 0), nota: `Paga ${reais(NOVEMBRO.com.tributo, 0)}, mesmo com a outra negativa`, total: true },
        ]}
      />
    </div>
    <div>
      <h3><Ir para="dere/mes/2027-12" abrir={abrir}>Dezembro</Ir></h3>
      <Conta
        linhas={[
          { nome: 'Base 3020 do mês', valor: reais(DEZEMBRO.sem.base_cbs, 0) },
          { nome: 'Base negativa de novembro', valor: reais(-DEZEMBRO.sem.usada_cbs, 0), nota: 'Só abate esta base, por até cinco anos' },
          { nome: 'Base 3020 que paga', valor: reais(DEZEMBRO.sem.apurada_cbs, 0), total: true },
          { nome: 'Base 3010', valor: reais(DEZEMBRO.com.apurada_cbs, 0), nota: 'Não aproveita nada', total: true },
        ]}
      />
    </div>
  </div>
);

const RENDIMENTO = ['2027-07', '2027-12', '2028-01'];
const [MARCO, JULHO] = [doMes('2027-03'), doMes('2027-07')];
const planilha = () =>
  baixarCsv('dere-gcs-doze-meses', [
    ['GCS Seguradora, exemplo fictício. Doze meses de DeRE'],
    ['Mês', 'Entrou de quem não credita', 'Deduções da base 3020', 'Rendimento na base', 'Base 3020', 'Base 3010', 'CBS', 'IBS', 'Crédito das compras', 'A pagar', 'PIS e Cofins de hoje'],
    ...ANO.meses.map((m) => [mesDe(m.mes).nome, r2(m.sem.receitas + m.sem.transicao), m.sem.deducoes, m.sem.aplicacoes, m.sem.apurada_cbs, m.com.apurada_cbs, m.apuracao.cbs!, m.apuracao.ibs!, m.apuracao.credito_usado, m.apuracao.a_recolher, m.hoje.tributo]),
  ]);

interface Linha {
  id: string;
  nome: string;
  entrou: number;
  sem: number;
  com: number;
  cbs: number;
  ibs: number;
  credito: number;
  a_pagar: number;
  hoje: number;
}
const NUMEROS = ['entrou', 'sem', 'com', 'cbs', 'ibs', 'credito', 'a_pagar', 'hoje'] as const;
const DOS_MESES: Linha[] = ANO.meses.map((m) => ({
  id: m.mes, nome: mesDe(m.mes).titulo, entrou: receitaDe(m), sem: m.sem.apurada_cbs, com: m.com.apurada_cbs, cbs: m.apuracao.cbs!, ibs: m.apuracao.ibs!,
  credito: -m.apuracao.credito_usado, a_pagar: m.apuracao.a_recolher, hoje: m.hoje.tributo,
}));
const TOTAL = { id: 'ano', nome: 'Doze meses', ...Object.fromEntries(NUMEROS.map((k) => [k, r2(DOS_MESES.reduce((s, l) => s + l[k], 0))])) } as Linha;

export function Ano({ abrir }: { abrir: Abrir }) {
  const { a_recolher, hoje, tributo } = ANO.total;
  const cheio = companhiaCom(CLIENTES_INICIAIS).apuracao;
  return (
    <Pagina
      titulo={`Em doze DeREs, o tributo vai de ${emMi(hoje)} para ${emMi(a_recolher)}`}
      guia={`De ${MESES[0].nome} a ${MESES.at(-1)!.nome}, na GCS Seguradora, que é fictícia. Cada mês recebe os saldos, o crédito e a base negativa do anterior. Toque em um mês para abrir a DeRE dele.`}
      acoes={<><button type="button" className="botao leve" onClick={planilha}><Icone nome="baixar" />Baixar planilha</button><BotaoImprimir /><BotaoCompartilhar titulo="Doze meses de DeRE em uma seguradora" /></>}
    >
      <Colunas abrir={abrir} />
      <p className="apoio ao-pe">Hoje o prêmio é contado aos poucos, e só o granizo de novembro muda o valor do mês. Pelo caixa, o tributo acompanha o que entrou e saiu.</p>

      <Bloco titulo="Quando a base fica negativa" intro="Em novembro, sinistros e comissões somam mais do que entrou de quem não toma crédito.">
        <BaseNegativa abrir={abrir} />
        <Regras regras={['base-negativa', 'duas-bases']} />
      </Bloco>

      <Bloco titulo="Por que julho, dezembro e janeiro pagam mais" intro="O rendimento das reservas corre todo mês, mas só entra na base quando vira dinheiro.">
        <ul className="contas-lado">
          {RENDIMENTO.map((mes) => {
            const m = doMes(mes);
            return <li key={mes}><b className="numero">{emMi(m.sem.aplicacoes)}</b><span><b>{mesDe(mes).titulo}.</b> {mes === '2027-12' ? 'O CDB vence e paga o rendimento de dez meses. Só conta a parte dos dias em que ele cobriu provisões.' : 'O título público paga o cupom do semestre.'}</span></li>;
          })}
          <li><b className="numero">{emMi(MARCO.sem.aplicacoes)}</b><span><b>Nos outros meses.</b> Só o fundo, que tem resgate todo mês. Hoje, nada disso paga PIS e Cofins.</span></li>
        </ul>
        <Regras regras={['rendimento-das-reservas']} />
      </Bloco>

      <Bloco titulo="Os doze meses, linha por linha">
        <Dobra titulo="As bases, a CBS, o IBS e o crédito de cada mês" nota="Em R$ mil. As bases já estão sem o tributo de dentro.">
          <Tabela
            linhas={[...DOS_MESES, TOTAL]}
            chave={(l) => l.id}
            total={(l) => l.id === 'ano'}
            colunas={[
              { nome: 'Mês', valor: (l) => (l.id === 'ano' ? l.nome : <Ir para={`dere/mes/${l.id}`} abrir={abrir}>{l.nome}</Ir>) },
              { nome: 'Entrou', numero: true, valor: (l) => milhares(l.entrou) },
              { nome: 'Base 3020', numero: true, valor: (l) => milhares(l.sem) },
              { nome: 'Base 3010', numero: true, valor: (l) => milhares(l.com) },
              { nome: 'CBS', numero: true, valor: (l) => milhares(l.cbs) },
              { nome: 'IBS', numero: true, valor: (l) => milhares(l.ibs) },
              { nome: 'Crédito', numero: true, valor: (l) => milhares(l.credito) },
              { nome: 'A pagar', numero: true, valor: (l) => <b>{milhares(l.a_pagar)}</b> },
              { nome: 'Hoje', numero: true, valor: (l) => milhares(l.hoje) },
            ]}
          />
        </Dobra>

        <Aviso titulo="O que a virada muda nestes doze meses">
          <p>Em março entram {emMi(MARCO.sem.transicao + MARCO.com.transicao)} de prêmio que já pagou PIS e Cofins. Ele só paga IBS. Por isso o débito destes doze meses soma {milhoes(tributo)}, e o do ano cheio da visão de executivos, {milhoes(cheio.tributo)}.</p>
          <p>O prêmio que já estava na provisão no fim de fevereiro é outro caso, sem resposta da Receita. Esta conta não usa nenhum ganho com ele.</p>
          <Regras regras={['premio-que-ja-pagou-pis-cofins', 'quanto-ja-pagou-pis-cofins', 'provisao-antiga', 'divisao-de-2028', 'companhia-gcs']} />
        </Aviso>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/mes', texto: `Março conta por conta, com os eventos e os valores de cada um. Julho paga ${emMi(JULHO.apuracao.a_recolher)}.` },
          { para: 'executivo/impacto/seguradora', nome: 'O efeito no resultado', texto: 'Por que o tributo sobe e que reajuste devolve o lucro.' },
          { para: 'colaborador/seguradora/fiscal', nome: 'A rotina do Fiscal', texto: 'O que entregar em cada mês e quem manda os números.' },
        ]}
      />
    </Pagina>
  );
}
