import { useState } from 'react';
import { Escolher } from '../../componentes/controles';
import { Conta, Tabela } from '../../componentes/dados';
import { Lancamentos } from '../../componentes/Lancamentos';
import { Bloco, Dobra } from '../../componentes/pagina';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { BASES, CODIGOS, CONTA, diaDoMesSeguinte, EVENTOS, formaBase, PLANO_DA_DERE, type Efeito, type LinhaDoBalancete, type MesDaDere } from '../../comum/dere';
import { milhares, reais } from '../../comum/formato';
import { GRUPOS } from '../../motor/dere';

const evento = (numero: string) => EVENTOS.find((e) => e.codigo.endsWith(numero))!;
const GRUPO = { sem: 'quem não credita', com: 'quem credita' } as const;
/** Saldo com o lado, como no balancete impresso. */
const saldo = (v: number) => (v ? `${milhares(Math.abs(v))}\u00a0${v > 0 ? 'D' : 'C'}` : '0');
const SINAL: Partial<Record<Efeito, string>> = { soma: '+\u00a0', transicao: '+\u00a0', aplicacao: '+\u00a0', reduz: '−\u00a0' };
const FORA: Partial<Record<Efeito, string>> = { classifica: 'Só classifica', fora: 'Fora da base' };

function apurado(l: LinhaDoBalancete) {
  const { efeito } = CODIGOS[l.codTrib];
  return SINAL[efeito] ? <b>{l.apurado ? SINAL[efeito] : ''}{milhares(l.apurado)}</b> : <span className="fora-da-conta">{FORA[efeito]}</span>;
}

/** D-1101. Todas as contas com saldo e movimento. As que formam a base aparecem primeiro. */
function Balancete({ m }: { m: MesDaDere }) {
  const [quais, setQuais] = useState<'base' | 'todas'>('base');
  const linhas = quais === 'base' ? m.balancete.filter((l) => formaBase(l.codTrib)) : m.balancete;
  return (
    <>
      <Escolher titulo="Contas" valor={quais} mudar={setQuais} opcoes={[['base', 'As que formam a base'], ['todas', `Todas as ${m.balancete.length}`]]} />
      <Tabela
        titulo="Em R$ mil. D é saldo devedor, C é credor"
        linhas={linhas}
        chave={(l) => l.conta}
        colunas={[
          { nome: 'Conta', valor: (l) => <>{CONTA[l.conta].nome}<small>{CONTA[l.conta].codigo}{CONTA[l.conta].grupo && `, ${GRUPO[CONTA[l.conta].grupo!]}`}{CONTA[l.conta].tipo === 'auxiliar' && ', auxiliar'}</small></> },
          { nome: 'Código', valor: (l) => <span className="codigo">{l.codTrib}</span> },
          { nome: 'Saldo inicial', numero: true, valor: (l) => saldo(l.saldo_inicial) },
          { nome: 'Débito', numero: true, valor: (l) => milhares(l.debito) },
          { nome: 'Crédito', numero: true, valor: (l) => milhares(l.credito) },
          { nome: 'Saldo final', numero: true, valor: (l) => saldo(l.saldo_final) },
          { nome: 'Valor apurado', numero: true, valor: (l) => <>{apurado(l)}{l.ajuste > 0 && <small>sem {milhares(l.ajuste)} de cancelamento</small>}</> },
        ]}
      />
      <p>O prêmio a receber é apurado pelo crédito, que é a baixa. A comissão a pagar é apurada pelo débito, que é o pagamento. A conta auxiliar só leva o valor apurado. <BaseLegal regras={['dere-codigos-do-seguro', 'dere-balancete-pelo-caixa', 'tributo-dentro-do-premio']} /></p>
    </>
  );
}

const Aplicacoes = ({ m }: { m: MesDaDere }) => (
  <>
    <Tabela
      linhas={m.aplicacoes}
      chave={(a) => a.conta}
      colunas={[
        { nome: 'Aplicação', valor: (a) => CONTA[a.conta].nome },
        { nome: 'Rendeu no mês', numero: true, valor: (a) => reais(a.rendimento) },
        { nome: 'Recebido ou resgatado', numero: true, valor: (a) => reais(a.recebido + a.resgatado) },
        { nome: 'Dias em que cobriu provisões', numero: true, valor: (a) => `${a.dias_em_cobertura} de ${a.dias_em_carteira}` },
        { nome: 'Valor apurado', numero: true, valor: (a) => <b>{reais(a.apurado)}</b> },
      ]}
    />
    <p>O rendimento do mês não conta. Conta o que virou dinheiro, na proporção dos dias em que a aplicação garantiu provisões. <BaseLegal regras={['rendimento-das-reservas']} /></p>
  </>
);

const Deducoes = ({ m }: { m: MesDaDere }) => (
  <>
    <Conta linhas={m.deducoes.map((d) => ({ nome: PLANO_DA_DERE[d.conta].nome, valor: reais(d.apurado), nota: CODIGOS[CONTA[d.conta].codTrib].nome }))} />
    <p>A soma das notas não pode ser menor do que o valor da conta no balancete. <BaseLegal regras={['dere-relacao-de-deducoes', 'comissao-sem-nota']} /></p>
  </>
);

const Retorno = ({ m }: { m: MesDaDere }) => (
  <Tabela
    linhas={[...GRUPOS]}
    chave={(g) => g}
    colunas={[
      { nome: 'Base', valor: (g) => <>{BASES[g].codigo}<small>{BASES[g].nome}</small></> },
      { nome: 'Base da CBS', numero: true, valor: (g) => reais(m[g].apurada_cbs) },
      { nome: 'CBS', numero: true, valor: (g) => reais(m[g].cbs!) },
      { nome: 'IBS do estado', numero: true, valor: (g) => reais(m[g].ibs_estadual!) },
      { nome: 'IBS do município', numero: true, valor: (g) => reais(m[g].ibs_municipal!) },
      { nome: 'Base negativa que fica', numero: true, valor: (g) => reais(m[g].negativa_cbs) },
    ]}
  />
);

/** Os eventos do mês, na ordem do prazo, com os valores que cada um leva. */
export function Envios({ m, mes }: { m: MesDaDere; mes: string }) {
  const { sem, com } = m;
  const ate = (dia: number) => `Até ${diaDoMesSeguinte(mes, dia)}`;
  const envios = [
    { numero: '2251', quando: 'Ao longo do mês', dentro: <p>Leva {reais(m.fatos.sem.recebido + m.fatos.sem.antigo)} de prêmio, segurado por segurado, com o município de cada um. O débito destes clientes sai do balancete, e não daqui. <BaseLegal regras={['dere-evento-do-segurado']} /></p> },
    {
      numero: '2252', quando: ate(6),
      dentro: (
        <>
          <Conta linhas={[{ nome: 'Base da CBS', valor: reais(com.apurada_cbs) }, { nome: 'CBS', valor: reais(com.cbs!) }, { nome: 'IBS do estado', valor: reais(com.ibs_estadual!) }, { nome: 'IBS do município', valor: reais(com.ibs_municipal!) }, { nome: 'Débito confessado no envio', valor: reais(com.tributo), total: true }]} />
          <p>É a soma dos registros. Na prática vai um para cada segurado, e é o que dá crédito a ele. <BaseLegal regras={['dere-evento-do-segurado', 'dere-deducao-em-outro-mes']} /></p>
        </>
      ),
    },
    { numero: '1101', quando: ate(15), dentro: <Balancete m={m} /> },
    { numero: '1106', quando: ate(15), dentro: <Aplicacoes m={m} /> },
    { numero: '1121', quando: ate(15), dentro: <Deducoes m={m} /> },
    { numero: '1199', quando: ate(15), dentro: <p>Junta os três anteriores e confessa {reais(sem.tributo)}, o débito do balancete. Aqui a companhia também diz se quer usar a base negativa que tem guardada. <BaseLegal regras={['dere-fechar-confessa', 'correcao-da-dere']} /></p> },
    { numero: '9199', quando: 'Retorno do governo', dentro: <Retorno m={m} /> },
  ];
  return (
    <Bloco titulo="O que a companhia envia" intro="Cada envio da DeRE, na ordem do prazo, com os valores deste mês. Abra um para ver o que vai dentro.">
      {envios.map(({ numero, quando, dentro }) => {
        const { codigo, nome, o_que } = evento(numero);
        return <Dobra key={numero} titulo={`${codigo}, ${nome.toLowerCase()}`} nota={`${quando}. ${o_que}`}>{dentro}</Dobra>;
      })}
      <Dobra titulo="O livro diário do mês" nota={`${m.lancamentos.length} lançamentos, pela competência, de onde sai o balancete`}><Lancamentos itens={m.lancamentos} plano={PLANO_DA_DERE} /></Dobra>
      <Regras regras={['entregas-da-dere', 'dere-nao-e-o-fluxo-de-caixa']} />
    </Bloco>
  );
}
