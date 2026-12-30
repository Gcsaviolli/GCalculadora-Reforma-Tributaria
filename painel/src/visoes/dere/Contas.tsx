import { useState } from 'react';
import { Escolher } from '../../componentes/controles';
import { emMi, Tabela } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { BASES, CODIGOS, CONTAS_DA_DERE, dosDois, EVENTOS, EXEMPLOS_DO_MANUAL, mesCom, VERSAO_DO_MANUAL, type Efeito } from '../../comum/dere';
import { num, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { norma } from '../../comum/catalogos';
import { r2 } from '../../motor/base';

const GRUPO = { sem: 'de quem não toma crédito', com: 'de quem toma crédito' } as const;
const EFEITOS = [
  ['soma', 'Soma', ['soma', 'transicao', 'aplicacao'], 'Conta o crédito da conta de ativo, que é a baixa do direito quando o dinheiro entra.'],
  ['reduz', 'Reduz', ['reduz'], 'Conta o débito da conta de passivo, que é o pagamento.'],
  ['classifica', 'Só classifica', ['classifica'], 'É a conta de resultado, feita pela competência. O código diz ao governo que o valor será tributado ou deduzido pelo caixa, em outra conta.'],
  ['fora', 'Fica fora', ['fora'], 'Não soma nem reduz. A provisão, a despesa administrativa e o resseguro estão aqui.'],
] as const satisfies readonly (readonly [string, string, readonly Efeito[], string])[];

function PlanoDeContas() {
  const [quais, setQuais] = useState<(typeof EFEITOS)[number][0]>('soma');
  const [, , efeitos, texto] = EFEITOS.find(([id]) => id === quais)!;
  const linhas = CONTAS_DA_DERE.filter((c) => (efeitos as readonly Efeito[]).includes(CODIGOS[c.codTrib].efeito));
  return (
    <div className="plano-de-contas">
      <Escolher titulo="O que o código faz" valor={quais} mudar={setQuais} opcoes={EFEITOS.map(([id, nome]) => [id, nome] as const)} />
      <p>{texto}</p>
      <div aria-live="polite">
        <Tabela
          linhas={linhas}
          chave={(c) => c.id}
          colunas={[
            { nome: 'Conta', valor: (c) => <>{c.nome}<small>{c.codigo}{c.grupo && `, ${GRUPO[c.grupo]}`}{c.tipo === 'auxiliar' && '. Conta auxiliar, só leva o valor apurado'}</small></> },
            { nome: 'Código de tributação', valor: (c) => <><span className="codigo">{c.codTrib}</span><small>{CODIGOS[c.codTrib].nome}{c.grupo && `, base ${BASES[c.grupo].codigo}`}</small></> },
            { nome: 'De onde vem', valor: (c) => { const { dispositivo, regra } = CODIGOS[c.codTrib]; return <>{dispositivo ?? 'Manual da DeRE'} {regra && <BaseLegal regras={[regra]} />}</>; } },
          ]}
        />
      </div>
    </div>
  );
}

/** Março, para comparar o que a demonstração dos fluxos de caixa mostra com o que a DeRE usa. */
const M = mesCom('2027-03');
const { sem, com } = M.fatos;
const doCaixa = r2(M.aplicacoes.reduce((s, a) => s + a.recebido + a.resgatado, 0));
const despesas = r2(M.fatos.despesas + M.fatos.compras + M.fatos.resseguro);
const DFC = [
  { linha: 'Prêmios recebidos', dfc: emMi(dosDois(M.fatos, 'recebido') + dosDois(M.fatos, 'antigo')), dere: `Separa ${emMi(sem.recebido + sem.antigo)} de quem não toma crédito e ${emMi(com.recebido + com.antigo)} de quem toma. Do total, ${emMi(sem.antigo + com.antigo)} já pagaram PIS e Cofins e só pagam IBS.`, regras: ['duas-bases', 'premio-que-ja-pagou-pis-cofins'] },
  { linha: 'Sinistros pagos', dfc: emMi(dosDois(M.fatos, 'pago')), dere: `Só ${emMi(sem.pago)} reduzem a base. Os ${emMi(com.pago)} de quem toma crédito ficam fora.`, regras: ['sinistro-conforme-segurado'] },
  { linha: 'Rendimentos recebidos', dfc: emMi(doCaixa), dere: `Contam ${emMi(M.sem.aplicacoes)}: só o ativo que cobre provisões, pelos dias em que cobriu, na parte do prêmio de quem não toma crédito.`, regras: ['rendimento-das-reservas'] },
  { linha: 'Pessoal, fornecedores e resseguro', dfc: emMi(despesas), dere: `Nada reduz a base. As compras com nota dão ${reais(M.apuracao.credito_compras, 0)} de crédito.`, regras: ['resseguro-cedido', 'quando-nasce-o-credito'] },
  { linha: 'Aplicações e resgates', dfc: 'Principal e rendimento', dere: 'O principal não conta. Só o rendimento, na aplicação certa.', regras: ['rendimento-das-reservas'] },
  { linha: 'Cancelamento sem dinheiro', dfc: 'Não aparece', dere: `Aparece na baixa do prêmio a receber e precisa ser retirado: ${emMi(dosDois(M.fatos, 'cancelado'))} em março.`, regras: ['dere-balancete-pelo-caixa'] },
];

export function Contas({ abrir }: { abrir: Abrir }) {
  const manual = norma('dere-manual');
  return (
    <Pagina
      titulo="Que conta entra na base, e por qual lado"
      guia="Na DeRE, cada conta do plano da SUSEP recebe um código de nove dígitos. O código diz se o valor soma, reduz ou fica fora. O lado diz qual movimento conta: a baixa do que se tinha a receber ou o pagamento do que se devia."
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="Contas da seguradora na DeRE" /></>}
    >
      <Bloco titulo="As contas da seguradora">
        <PlanoDeContas />
        <Regras regras={['dere-codigos-do-seguro', 'da-competencia-ao-caixa', 'leitura-das-contas']} />
      </Bloco>

      <Bloco titulo="Por que não usar a demonstração dos fluxos de caixa" intro="As duas falam de dinheiro que entrou e saiu, mas a lei separa o que a demonstração junta. Os valores são de março, na companhia de exemplo.">
        <Tabela
          empilha="texto"
          linhas={DFC}
          chave={(l) => l.linha}
          colunas={[
            { nome: 'Linha', valor: (l) => l.linha },
            { nome: 'Nos fluxos de caixa', valor: (l) => l.dfc },
            { nome: 'Na DeRE', valor: (l) => <>{l.dere} <BaseLegal regras={l.regras} /></> },
          ]}
        />
        <Regras regras={['dere-nao-e-o-fluxo-de-caixa', 'dere-balancete-pelo-caixa']} />
      </Bloco>

      <Bloco titulo="A conta bate com os exemplos do manual" intro="O manual da DeRE traz exemplos resolvidos. Aqui eles passam pelo mesmo cálculo que esta página usa na companhia de exemplo.">
        <Tabela
          linhas={EXEMPLOS_DO_MANUAL}
          chave={(p) => p.nome}
          colunas={[
            { nome: 'Exemplo', valor: (p) => <>{p.nome}<small>{p.onde}</small></> },
            { nome: 'Conta', valor: (p) => <>{p.conta}{p.diferenca && <small>{p.diferenca}</small>}</> },
            { nome: 'No manual', numero: true, valor: (p) => num(p.manual, 2) },
            { nome: 'Nesta página', numero: true, valor: (p) => <b>{num(p.aqui, 2)}</b> },
          ]}
        />
        <p className="apoio">Exemplos do <a href={manual.url} target="_blank" rel="noreferrer">manual da DeRE, versão {VERSAO_DO_MANUAL}</a>.</p>
      </Bloco>

      <Bloco titulo="O que se envia, e quando">
        <Tabela
          empilha="texto"
          linhas={EVENTOS}
          chave={(e) => e.codigo}
          colunas={[
            { nome: 'Evento', valor: (e) => <>{e.codigo}<small>{e.nome}</small></> },
            { nome: 'O que leva', valor: (e) => <>{e.o_que}<small>{e.prazo}</small></> },
          ]}
        />
        <Regras regras={['entregas-da-dere', 'dere-ja-comecou', 'dere-evento-do-segurado', 'correcao-da-dere']} />
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/mes', texto: 'Veja estas contas com valores, até a CBS e o IBS do mês.' },
          { para: 'contratos/creditos', texto: 'Gasto por gasto, o que reduz a base e o que dá crédito.' },
          { para: 'colaborador/seguradora/contabilidade', nome: 'A rotina da Contabilidade', texto: 'O que mudar no plano de contas e no fechamento.' },
        ]}
      />
    </Pagina>
  );
}
