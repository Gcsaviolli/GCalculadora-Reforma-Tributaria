import seguradoras from '@regras/verticais/seguradoras.json';
import { useState, type ReactNode } from 'react';
import { Texto } from '../../componentes/Balao';
import { Escolher } from '../../componentes/controles';
import { emMi, Tabela } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal } from '../../componentes/Regras';
import { norma } from '../../comum/catalogos';
import { CLIENTES_INICIAIS, dereCom } from '../../comum/companhia';
import { contratoPara, FATIA_DO_DAS } from '../../comum/credito';
import { comSinal, num, pct, reais } from '../../comum/formato';
import { HISTORIA, NOTICIAS, type PassoDaHistoria } from '../../comum/noticias';
import type { Abrir } from '../../comum/rotas';
import { escolher, produtosDe, vidaDe } from '../../comum/vidas';
import { r2 } from '../../motor/base';
import { calcularNota } from '../../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../../motor/regras';

const taxaDoSeguro = (ano: number) => pct(aliquotaFinanceira(ano).total, 2);
const SEGURO = taxaDoSeguro(2027);
const CORRETAGEM = pct(aliquotaCorretagem(2027), 2);
const HOJE = ALIQUOTAS.regra_atual;
const IOF = seguradoras.parametros.iof.geral;

/** Contrato inventado, com números redondos para acompanhar de cabeça. */
const CONTRATO = { premio: 1000, comissao: 200, resseguro: 100, indenizacao: 500 };
const PF = contratoPara(false, CONTRATO);
const EMPRESA = contratoPara(true, CONTRATO);

const FASES = [
  { quando: 'Até 28/02/2027', nome: 'Regra de hoje', texto: 'Valem IOF, PIS e Cofins. IBS e CBS aparecem na nota, sem cobrança.', hoje: true },
  { quando: 'Desde 1º/03/2027', nome: 'Regra nova', texto: `${SEGURO} no seguro, ${CORRETAGEM} na corretagem e zero no resseguro.` },
  { quando: '2029 a 2032', nome: 'Transição', texto: `O seguro sobe de ${taxaDoSeguro(2029)} para ${taxaDoSeguro(2032)}. O ISS diminui a cada ano.` },
  { quando: '2033', nome: 'Ponto final', texto: `O ISS acaba. Seguro e corretagem ficam em ${taxaDoSeguro(2033)}.` },
];
const Fases = () => <ol className="fases">{FASES.map((f) => <li key={f.quando} className={f.hoje ? 'hoje' : undefined}><b>{f.quando}</b><strong>{f.nome}</strong><p>{f.texto}</p></li>)}</ol>;

/** Os mesmos fatos nas duas regras. É a figura que explica a reforma: cada uma olha para um momento diferente. */
interface Fato {
  nome: string;
  hoje: number | null;
  nova: number | null;
  total?: boolean;
}
const valorDoFato = (v: number | null, total?: boolean) => (v === null ? <span className="fora-da-conta">não conta</span> : total ? reais(v) : comSinal(v, (x) => reais(x, 0)));
function DaCompetenciaAoCaixa() {
  const [cliente, setCliente] = useState<'pf' | 'empresa'>('pf');
  const pf = cliente === 'pf';
  const x = pf ? PF : EMPRESA;
  const fatos: Fato[] = [
    { nome: 'O cliente paga o ano inteiro', hoje: null, nova: CONTRATO.premio },
    { nome: 'O corretor recebe a comissão', hoje: null, nova: -CONTRATO.comissao },
    { nome: 'O risco corre, mês a mês', hoje: CONTRATO.premio, nova: null },
    { nome: 'Parte vai para o resseguro', hoje: -CONTRATO.resseguro, nova: null },
    { nome: 'A companhia paga o sinistro', hoje: -CONTRATO.indenizacao, nova: pf ? -CONTRATO.indenizacao : null },
    { nome: 'Base', hoje: x.hoje.base, nova: x.base, total: true },
    { nome: 'Tributo da companhia', hoje: x.hoje.tributo, nova: x.tributo, total: true },
  ];
  return (
    <div className="figura">
      <p>Um seguro de um ano, de {reais(CONTRATO.premio, 0)}, com {reais(CONTRATO.comissao, 0)} de comissão, {reais(CONTRATO.resseguro, 0)} de resseguro e {reais(CONTRATO.indenizacao, 0)} de indenização.</p>
      <Escolher titulo="Quem contrata" valor={cliente} mudar={setCliente} opcoes={[['pf', 'Pessoa física'], ['empresa', 'Empresa que credita']]} />
      <div aria-live="polite">
        <Tabela
          empilha={false}
          linhas={fatos}
          chave={(f) => f.nome}
          total={(f) => !!f.total}
          colunas={[
            { nome: 'O que acontece', valor: (f) => f.nome },
            { nome: 'PIS e Cofins, até fevereiro', valor: (f) => valorDoFato(f.hoje, f.total), numero: true },
            { nome: 'IBS e CBS, desde março', valor: (f) => valorDoFato(f.nova, f.total), numero: true },
          ]}
        />
      </div>
      <p className="apoio">A base nova é a soma dividida por {num(1 + aliquotaFinanceira(2027).total, 4)}, porque o tributo já está dentro do prêmio. Os {pct(HOJE.pis_cofins_companhia, 2)} de hoje viram {SEGURO}.</p>
    </div>
  );
}

const CLIENTES = [
  { nome: 'Paga hoje, com IOF', pf: CONTRATO.premio * (1 + IOF), empresa: CONTRATO.premio * (1 + IOF) },
  { nome: 'Paga em março', pf: CONTRATO.premio, empresa: CONTRATO.premio },
  { nome: 'Recupera do prêmio', pf: 0, empresa: EMPRESA.tributo },
  { nome: 'Recupera da corretagem', pf: 0, empresa: EMPRESA.corretagem },
  { nome: 'Custo no fim', pf: CONTRATO.premio, empresa: CONTRATO.premio - EMPRESA.volta, total: true },
];
const PorCliente = () => (
  <div className="figura">
    <Tabela
      empilha={false}
      titulo={`O mesmo seguro, se a companhia mantiver o prêmio de ${reais(CONTRATO.premio, 0)}`}
      linhas={CLIENTES}
      chave={(l) => l.nome}
      total={(l) => !!l.total}
      colunas={[
        { nome: 'O cliente', valor: (l) => l.nome },
        { nome: 'Pessoa física', valor: (l) => reais(l.pf), numero: true },
        { nome: 'Empresa que credita', valor: (l) => reais(l.empresa), numero: true },
      ]}
    />
    <p className="fim">Os dois deixam de pagar {reais(CONTRATO.premio * IOF)} de IOF. A empresa ainda recupera {reais(EMPRESA.volta)}.</p>
    <p className="apoio">Quem define o prêmio é a companhia, que passa a pagar mais tributo. O reajuste está na visão de executivos.</p>
  </div>
);

/** Do balancete à guia, com os números de março da companhia de exemplo. */
const MARCO = dereCom(CLIENTES_INICIAIS).meses[0];
const recebidoEmMarco = MARCO.sem.receitas + MARCO.sem.transicao + MARCO.com.receitas + MARCO.com.transicao;
const DO_BALANCETE = [
  { valor: emMi(recebidoEmMarco), nome: 'entram em março', texto: 'Prêmio, salvado e ressarcimento, contados quando o dinheiro chega.' },
  { valor: `− ${emMi(MARCO.sem.deducoes + MARCO.com.deducoes)}`, nome: 'saem e reduzem a base', texto: 'Comissão, devolução e sinistro pago a quem não toma crédito.' },
  { valor: emMi(MARCO.apuracao.tributo), nome: 'é o tributo do mês', texto: `CBS de ${reais(MARCO.apuracao.cbs!, 0)} e IBS de ${reais(MARCO.apuracao.ibs!, 0)}.` },
  { valor: emMi(MARCO.apuracao.a_recolher), nome: 'é o que se paga', texto: `Depois de abater ${reais(MARCO.apuracao.credito_usado, 0)} de crédito das compras.` },
];
const DoBalancete = () => (
  <div className="figura">
    <p><b>Março de 2027 na GCS Seguradora</b>, uma companhia fictícia. Pela competência, PIS e Cofins do mesmo mês seriam {emMi(MARCO.hoje.tributo)}.</p>
    <ul className="contas-novas largas">{DO_BALANCETE.map((x) => <li key={x.nome}><b className="numero">{x.valor}</b><span><b>{x.nome}</b><small>{x.texto}</small></span></li>)}</ul>
    <p className="apoio">Março tem uma exceção: {emMi(MARCO.sem.transicao + MARCO.com.transicao)} do que entrou já tinham pago PIS e Cofins e só pagam IBS.</p>
  </div>
);

/** Dois números de um contrato de exemplo, na mesma régua. */
function DoContrato({ frente, id, nota }: { frente: 'seguradora' | 'resseguradora'; id: string; nota: string }) {
  const p = escolher(produtosDe(frente), id);
  const x = vidaDe(frente, p);
  const teto = Math.max(x.hoje, Math.abs(x.liquido));
  return (
    <div className="figura">
      <p><b>{p.nome}.</b> {p.quem}.</p>
      <dl className="dois-valores">
        <div><dt>Tributo da {frente === 'seguradora' ? 'companhia' : 'resseguradora'} na vida inteira, hoje</dt><dd><i style={{ width: `${(x.hoje / teto) * 100}%` }} /><b className="numero">{reais(x.hoje, 0)}</b></dd></div>
        <div className="nova"><dt>Na regra nova</dt><dd><i className={x.liquido < 0 ? 'credito' : undefined} style={{ width: `${(Math.abs(x.liquido) / teto) * 100}%` }} /><b className="numero">{reais(x.liquido, 0)}</b></dd></div>
      </dl>
      <p className="fim">{nota}</p>
    </div>
  );
}

// O tributo contido em R$ 100 pagos a uma corretora fora do DAS, com ISS de 5%. Na companhia, a comissão reduz um total que já leva o tributo dentro.
const NOTA_DE_CEM = calcularNota({ comissao: 100, regime: 'presumido', modo: 'dentro', iss_da_base: 0.05 });
const DO_CORRETOR = [
  { nome: 'Menos tributo para a companhia', valor: reais(r2(100 - 100 / (1 + aliquotaFinanceira(2027).total))), texto: 'porque a comissão paga com nota reduz a base dela' },
  { nome: 'Crédito para o cliente empresa', valor: reais(r2(NOTA_DE_CEM.cbs + NOTA_DE_CEM.ibs)), texto: 'se a corretora está fora do DAS, com ISS de 5%' },
  { nome: 'Crédito para o cliente empresa', valor: reais(100 * FATIA_DO_DAS), texto: `se a corretora está no DAS e fatura ${reais(ALIQUOTAS.estimativas.receita_anual_corretora_simples / 1000, 0)} mil por ano` },
];
const DoCorretor = () => (
  <div className="figura">
    <p>O que {reais(100, 0)} pagos à corretora valem para os outros, quando a nota sai certa.</p>
    <ul className="contas-novas">{DO_CORRETOR.map((x) => <li key={x.texto}><b className="numero">{x.valor}</b><span><b>{x.nome}</b><small>{x.texto}</small></span></li>)}</ul>
  </div>
);

const FIGURAS: Record<string, ReactNode> = {
  data: <Fases />,
  base: <DaCompetenciaAoCaixa />,
  cliente: <PorCliente />,
  dere: <DoBalancete />,
  aliquota: <DoContrato frente="seguradora" id="habitacional" nota={`O contrato começa com ${SEGURO} e termina com ${taxaDoSeguro(2033)}.`} />,
  resseguro: <DoContrato frente="resseguradora" id="quota-parte" nota="O valor negativo é crédito a receber, do tributo que veio nas compras." />,
  corretor: <DoCorretor />,
};

const noticia = (id: string) => NOTICIAS.itens.find((n) => n.id === id)!;
function Passo({ p, n, abrir }: { p: PassoDaHistoria; n: number; abrir: Abrir }) {
  return (
    <section className="passo-da-historia" id={`passo-${p.id}`}>
      <span className="numero" aria-hidden="true">{n}</span>
      <div>
        <h2><span className="so-leitor">Passo {n}. </span>{p.titulo}</h2>
        <p><Texto>{p.texto}</Texto></p>
        {FIGURAS[p.id]}
        <div className="leva-a">
          <Ir para={p.tela} abrir={abrir} className="botao leve">{p.chamada}<Icone nome="seta" /></Ir>
          <BaseLegal regras={p.regras} />
        </div>
        <p className="apoio">
          {p.noticias.length > 0 ? 'Saiu na newsletter: ' : 'Norma: '}
          {(p.noticias.length > 0 ? p.noticias.map((id) => [`newsletter/edicao/${id}`, noticia(id).titulo]) : p.normas.map((id) => [`newsletter/normas/${id}`, norma(id).nome])).map(([para, nome], i) => <span key={para}>{i > 0 && ', '}<Ir para={para} abrir={abrir}>{nome}</Ir></span>)}.
        </p>
      </div>
    </section>
  );
}

interface Quem {
  nome: string;
  tela: string;
  hoje: string;
  nova: string;
  iss: string;
  credito: string;
  regras: string[];
}
const QUEM: Quem[] = [
  { nome: 'Seguradora', tela: 'executivo/impacto/seguradora', hoje: `${pct(HOJE.pis_cofins_companhia, 2)} de PIS e Cofins, pela competência. O IOF, de até ${pct(IOF, 2)}, é do cliente`, nova: `${SEGURO} pelo caixa: o que entra, menos comissão e sinistro de quem não credita. O IOF acaba`, iss: 'Não paga', credito: 'Sim, das compras', regras: ['aliquota-do-seguro', 'da-competencia-ao-caixa'] },
  { nome: 'Resseguradora local', tela: 'executivo/impacto/resseguradora', hoje: `${pct(HOJE.pis_cofins_companhia, 2)} de PIS e Cofins`, nova: 'Alíquota zero', iss: 'Não paga', credito: 'Sim, e recebe o saldo de volta', regras: ['resseguro-aliquota-zero', 'resseguro-mantem-credito'] },
  { nome: 'Corretora no Simples', tela: 'executivo/impacto/corretora', hoje: 'Tudo no DAS', nova: 'Tudo no DAS, com o mesmo valor', iss: 'Dentro do DAS', credito: 'Não', regras: ['simples-aliquota', 'simples-nao-credita'] },
  { nome: 'Corretora no Simples híbrido', tela: 'executivo/impacto/corretora', hoje: 'Tudo no DAS', nova: `DAS menor, mais ${CORRETAGEM}`, iss: 'Dentro do DAS', credito: 'Sim', regras: ['simples-aliquota', 'janelas-do-hibrido'] },
  { nome: 'Corretora no lucro presumido', tela: 'executivo/impacto/corretora', hoje: `${pct(HOJE.pis_cofins_presumido, 2)} de PIS e Cofins`, nova: `${CORRETAGEM} sobre a comissão`, iss: '2% a 5%', credito: 'Sim, é novidade', regras: ['pis-cofins-presumido', 'presumido-sem-credito-hoje'] },
  { nome: 'Corretora no lucro real', tela: 'executivo/impacto/corretora', hoje: `${pct(HOJE.pis_cofins_real, 2)} de PIS e Cofins, menos créditos`, nova: `${CORRETAGEM} sobre a comissão`, iss: '2% a 5%', credito: 'Sim', regras: ['pis-cofins-real', 'aliquota-da-corretagem'] },
  { nome: 'Corretor pessoa física', tela: 'autonomo/caso/corretor-pf', hoje: 'Sem PIS e Cofins', nova: `${CORRETAGEM} sobre a comissão, com qualquer receita`, iss: '2% a 5%, ou valor fixo', credito: 'Sim, do que compra para trabalhar', regras: ['pessoa-fisica-hoje', 'corretor-pf-e-contribuinte'] },
];

export function Resumo({ abrir }: { abrir: Abrir }) {
  return (
    <Pagina
      titulo="A reforma no seguro, em sete passos"
      guia="Leia na ordem ou vá direto ao passo que interessa. Cada um parte do que foi publicado e termina em uma tela em que você vê a conta."
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="A reforma no seguro, em sete passos" /></>}
    >
      <nav className="indice" aria-label="Os sete passos">
        <ol>
          {HISTORIA.map((p) => (
            <li key={p.id}><button type="button" className="elo" onClick={() => document.getElementById(`passo-${p.id}`)?.scrollIntoView()}>{p.titulo}</button></li>
          ))}
        </ol>
      </nav>
      {HISTORIA.map((p, i) => <Passo key={p.id} p={p} n={i + 1} abrir={abrir} />)}
      <Bloco titulo="Quem é quem, em uma tabela" intro="Toque em um nome para abrir a conta dele.">
        <Tabela
          linhas={QUEM}
          chave={(q) => q.nome}
          colunas={[
            { nome: 'Quem', valor: (q) => <Ir para={q.tela} abrir={abrir}>{q.nome}</Ir> },
            { nome: 'Até fevereiro', valor: (q) => <span className="de-hoje">{q.hoje}</span> },
            { nome: 'De março em diante', valor: (q) => <>{q.nova} <BaseLegal regras={q.regras} /></> },
            { nome: 'ISS', valor: (q) => q.iss },
            { nome: 'Toma crédito?', valor: (q) => q.credito },
          ]}
        />
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'executivo/impacto/seguradora', nome: 'Sou executivo', texto: 'Resultado, preço e caixa de uma companhia inteira.' },
          { para: 'colaborador/seguradora', nome: 'Trabalho em uma área', texto: 'A rotina de hoje, a de março e o que fazer até lá.' },
          { para: 'autonomo/caso', nome: 'Trabalho por conta própria', texto: 'O que muda no seu caso e quanto sobra.' },
        ]}
      />
    </Pagina>
  );
}
