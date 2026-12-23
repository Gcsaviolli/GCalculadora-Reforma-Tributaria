import dados from '@dados/gcs/lancamentos_seguradora.json';
import { useState } from 'react';
import { Diario } from '../../componentes/graficos';
import { Destaques, Guia, Linha, Origem, Segmento, Selo } from '../../componentes/ui';
import type { Lancamento, Partida } from '../../motor/base';
import type { Grau } from '../../comum/catalogos';
import { milhares, milhoes, pct } from '../../comum/formato';

const CONTAS = dados.contas as Record<string, string>;
const conta = (codigo: string) => ({ codigo, nome: CONTAS[codigo] });

interface Evento {
  e: string;
  b: string;
  d: Partida[];
  c: Partida[];
  o: 'vigor' | 'proposta' | 'interpretacao';
  v: 'premissa' | 'derivado' | 'estimado' | 'projetado';
  f: string;
}
interface Exercicio {
  id: string;
  per: string;
  l: Evento[];
  s: [string, number, number, number, number][];
  conf: [string, string, number, number][];
  k: Record<string, number>;
}
const EXERCICIOS = dados.ex as unknown as Exercicio[];
const exercicio = (id: string) => EXERCICIOS.find((x) => x.id === id)!;

const REGRA: Record<Evento['o'], Grau> = { vigor: 'norma', proposta: 'proposta', interpretacao: 'interpretacao' };
const VALOR: Record<Evento['v'], Grau> = { premissa: 'exemplo', derivado: 'exemplo', estimado: 'estimativa', projetado: 'projecao' };
const FASES: Record<string, string> = { 'jan e fev': 'Janeiro e fevereiro: regra atual', 'mar a dez': 'Março a dezembro: com CBS' };

function Projecao({ k }: { k: Exercicio['k'] }) {
  return (
    <>
      <p>Premissas: a carteira repete 2026, {pct(k.sem_credito, 0)} do prêmio vem de quem não toma crédito, e os saldos de dezembro abrem o ano. Na leitura sem CBS, as parcelas antigas ficam fora da conta nova, mas entram na conta da regra atual.</p>
      <h3 style={{ marginTop: 26 }}>Como a base de março a dezembro se forma <Selo grau="projecao" /></h3>
      <dl style={{ maxWidth: 560 }}>
        <Linha nome="Prêmio recebido que entra na base" valor={milhoes(k.premio)} />
        <Linha nome="Rendimento dos ativos garantidores" valor={`+ ${milhoes(k.fin)}`} graus={['estimativa']} nota={`12% ao ano, inventado, sobre ${milhoes(k.cobertura)} de necessidade de cobertura, só na parte de quem não toma crédito`} />
        <Linha nome="Sinistros pagos de quem não toma crédito" valor={`− ${milhoes(k.dsin)}`} />
        <Linha nome="Comissão paga" valor={`− ${milhoes(k.dcom)}`} />
        <Linha nome="Base" valor={milhoes(k.base)} total />
        <Linha nome="IBS e CBS, 10,85%" valor={milhoes(k.aferida)} graus={['norma']} nota="alíquota do art. 233" />
      </dl>
      <p>A lei e a SUSEP não dizem o mesmo sobre a parcela antiga. O art. 408 da LC 214 afasta a CBS quando a receita já pagou PIS e Cofins, e o CFC lê assim. A SUSEP escreve que a parcela recebida depois entra na base. A escolha acima mostra as duas leituras, que diferem em {milhoes(Math.abs(exercicio('2027b').k.aferida - exercicio('2027a').k.aferida))}.</p>
    </>
  );
}

export function Lancamentos() {
  const [ano, setAno] = useState<'2025' | '2026' | '2027'>('2027');
  const [parcela, setParcela] = useState<'a' | 'b'>('a');
  const projecao = ano === '2027';
  const x = exercicio(projecao ? ano + parcela : ano);
  const { k } = x;
  const fases = [...new Set(x.l.map((l) => l.f))];
  let numero = 1;
  return (
    <>
      <h2>Lançamentos da GCS Seguradora, de 2025 a 2027</h2>
      <p>Débitos e créditos no plano de contas da SUSEP. A GCS Seguradora é fictícia e vende os 41 ramos da aba Ramos. Todos os valores foram inventados e fecham entre si. 2027 é projeção sobre o mesmo exemplo.</p>
      <Origem id="lancamentos" />
      <div className="controles">
        <Segmento titulo="Exercício" valor={ano} mudar={setAno} opcoes={[['2025', '2025'], ['2026', '2026'], ['2027', '2027']]} />
        {projecao && <Segmento titulo="Parcela emitida antes e recebida depois de 1º de março" valor={parcela} mudar={setParcela} opcoes={[['a', 'Sem CBS (art. 408)'], ['b', 'Com CBS (SUSEP)']]} />}
      </div>
      <Guia id="lancamentos" />
      <Destaques
        itens={
          projecao
            ? [
                { valor: `${milhoes(k.antes)} para ${milhoes(k.aferida)}`, texto: 'tributo de março a dezembro, regra atual e regra nova', grau: 'projecao' },
                { valor: milhoes(k.velho), texto: 'em parcelas antigas a receber em 1º de março' },
                { valor: milhoes(-k.dif), texto: 'de CBS estimada a menos que a aferida' },
              ]
            : [
                { valor: milhoes(k.emitido), texto: 'de prêmio emitido' },
                { valor: milhoes(k.ganho), texto: 'de prêmio ganho' },
                { valor: milhoes(k.sinistro), texto: 'de sinistros ocorridos' },
                { valor: milhoes(k.comissao), texto: 'de custo de aquisição', grau: 'exemplo' },
              ]
        }
      />
      {projecao ? (
        <Projecao k={k} />
      ) : (
        <p><Selo grau="estimativa" />PIS e Cofins calculados: {milhoes(k.pc)}. A DRE do exemplo traz {milhoes(k.trib)} de despesas com tributos. A diferença são outros tributos, como a taxa de fiscalização.</p>
      )}
      <p className="apoio">Valores em R$ mil, somados no período.{!projecao && ` De ${x.per} de ${x.id}.`}</p>
      {fases.map((fase) => {
        const eventos = x.l.filter((l) => l.f === fase);
        const inicio = numero;
        numero += eventos.length;
        return (
          <div key={fase}>
            {fase && <h3 className="fase">{FASES[fase]}</h3>}
            <Diario
              itens={eventos.map((l): Lancamento => ({ evento: l.e, base: l.b, debitos: l.d, creditos: l.c }))}
              conta={conta}
              formato={milhares}
              inicio={inicio}
              legendaTotal={`Total${fase ? ` de ${fase}` : ''}, em R$ mil`}
              detalhe={(i) => (
                <>
                  <small className="origem-valor">Regra: <Selo grau={REGRA[eventos[i].o]} /></small>
                  <small className="origem-valor">Valor: <Selo grau={VALOR[eventos[i].v]} />{eventos[i].v === 'derivado' && 'derivado dos saldos'}</small>
                </>
              )}
            />
          </div>
        );
      })}
      <div className="duas">
        <div>
          <h3>Saldos das contas</h3>
          <div className="rolavel" tabIndex={0} role="region" aria-label="Saldos das contas">
            <table className="lancamentos">
              <thead><tr><th scope="col">Conta, R$ mil</th><th scope="col" className="valor">Inicial</th><th scope="col" className="valor">Débito</th><th scope="col" className="valor">Crédito</th><th scope="col" className="valor">Final</th></tr></thead>
              <tbody>
                {x.s.map(([c, inicial, debito, credito, final]) => (
                  <tr key={c}><td><code>{c}</code>{CONTAS[c]}</td><td className="valor">{milhares(inicial)}</td><td className="valor">{milhares(debito)}</td><td className="valor">{milhares(credito)}</td><td className="valor"><b>{milhares(final)}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {projecao ? (
          <div>
            <h3>O que observar na conta 21167</h3>
            <p>Ela termina devedora em {milhoes(-k.dif)}. A estimativa usou sinistros de {pct(k.hist)} do prêmio (média de 2025 e 2026) e o ano repetiu os {pct(k.sin)} de 2026. Sinistro menor aumenta a margem e a CBS.</p>
            <p>Pela proposta da SUSEP, essa diferença fica no balanço, não passa pelo resultado e corrige as próximas estimativas. O segurado pagou menos do que a companhia vai recolher.</p>
            <p>O período de adaptação que a SUSEP propôs cobre janeiro a março de 2027, sem multa. O relatório é anterior ao adiamento.</p>
          </div>
        ) : (
          <div>
            <h3>Conferência com a DRE do exemplo</h3>
            <div className="rolavel" tabIndex={0} role="region" aria-label="Conferência">
              <table className="lancamentos">
                <thead><tr><th scope="col">R$ mil</th><th scope="col" className="valor">Lançado</th><th scope="col" className="valor">Na DRE</th></tr></thead>
                <tbody>
                  {x.conf.map(([nome, onde, lancado, base]) => (
                    <tr key={nome + onde}><td>{nome}<small style={{ display: 'block' }}>{onde}</small></td><td className="valor">{milhares(lancado)}</td><td className="valor">{milhares(base)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>A DRE e o balanço da outra aba são a soma destes lançamentos com os que ficaram de fora. O gerador do exemplo para se os valores não fecharem.</p>
          </div>
        )}
      </div>
      <h3 style={{ marginTop: 44 }}>O que ficou de fora</h3>
      <p>Imposto de renda, despesas administrativas, resultado financeiro, resseguro e dividendos entram na DRE e no balanço, mas não aparecem neste diário. Circulante e não circulante aparecem somados, com o código do circulante.</p>
    </>
  );
}
