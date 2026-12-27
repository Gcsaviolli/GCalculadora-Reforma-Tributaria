import { useEffect, useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { Escolher } from '../../componentes/controles';
import { Icone } from '../../componentes/Icone';
import { Normas } from '../../componentes/Normas';
import { Bloco, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal } from '../../componentes/Regras';
import { Fontes, Selo } from '../../componentes/Selos';
import { GRAUS, norma, type Grau } from '../../comum/catalogos';
import { CLIENTES_INICIAIS, companhiaCom } from '../../comum/companhia';
import { nomeDoDestino } from '../../comum/destino';
import { diasAte, reais } from '../../comum/formato';
import { baixarAgenda, compartilhar } from '../../comum/levar';
import { compararMes, MES } from '../../comum/mes';
import { NOTICIAS, proximasDatas, VERTICAL, type Noticia } from '../../comum/noticias';
import { FRENTES_DO_MERCADO, LINKS, type Abrir, type FrenteId } from '../../comum/rotas';
import { ALIQUOTAS } from '../../motor/regras';

/** No mesmo dia, a publicação com data certa vem antes da que só tem o mês. */
const semDia = (n: Noticia) => Number(!!n.data_texto && !/\d/.test(n.data_texto));
const ITENS = [...NOTICIAS.itens].sort((a, b) => b.data.localeCompare(a.data) || semDia(a) - semDia(b));
const PRIMEIROS = 6;
const PRIMEIRAS_DATAS = 5;
const porExtenso = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const emMilhoes = (x: number) => reais(x / 1e6, 1);

const { hoje, a_recolher } = companhiaCom(CLIENTES_INICIAIS).apuracao;
const sobra = (ano: 2026 | 2027) => compararMes(MES, ano, 'dentro').pf!.sobra;

const PORTAS = [
  { visao: 'executivo', nome: 'Executivo', para: 'executivo/impacto/seguradora', pergunta: 'Quanto muda no resultado, no preço e no caixa?', numero: `${emMilhoes(hoje)} para ${emMilhoes(a_recolher)} mi`, nota: 'é o tributo por ano da GCS Seguradora, uma companhia fictícia, se vender igual' },
  { visao: 'colaborador', nome: 'Colaborador', para: 'colaborador/seguradora', pergunta: 'O que muda na sua rotina, e o que fazer até março?', numero: `${__AREAS__} áreas`, nota: 'de seguradora, resseguradora e corretora, com tarefas, prazos e um caso resolvido' },
  { visao: 'autonomo', nome: 'Autônomo', para: 'autonomo/caso', pergunta: 'Quanto sobra da comissão, e vale abrir empresa?', numero: `${reais(sobra(2026), 0)} para ${reais(sobra(2027), 0)}`, nota: `é o que sobra de ${reais(MES.comissao, 0)} por mês, se a companhia não somar o tributo à comissão` },
] as const;

/** A notícia principal em três linhas. É o que qualquer pessoa do mercado precisa saber. */
const MUDA = [
  { quem: 'Seguro', hoje: 'IOF de até 7,38% sobre o prêmio, mais 4,65% de PIS e Cofins.', nova: '10,85% sobre a margem, que é o prêmio menos a comissão e, para quem não toma crédito, menos a indenização.', regras: ['iof-de-hoje', 'pis-cofins-de-hoje', 'aliquota-do-seguro', 'base-e-a-margem', 'sinistro-conforme-segurado'] },
  { quem: 'Corretagem', hoje: 'ISS, mais PIS e Cofins conforme o regime. No Simples, uma guia só.', nova: '8,85% sobre a comissão, mais o ISS, que acaba em 2033. No Simples, a guia continua do mesmo tamanho.', regras: ['pis-cofins-presumido', 'aliquota-da-corretagem', 'simples-aliquota', 'iss-diminui'] },
  { quem: 'Resseguro', hoje: '4,65% de PIS e Cofins na resseguradora local.', nova: 'Alíquota zero, e a resseguradora local recebe de volta o tributo das compras.', regras: ['pis-cofins-supervisionadas', 'resseguro-aliquota-zero', 'resseguro-mantem-credito'] },
];

const frentesDe = (verticais: readonly string[]) => {
  const nomes = FRENTES_DO_MERCADO.filter(([f]) => verticais.includes(VERTICAL[f])).map(([, nome]) => nome);
  return nomes.length === FRENTES_DO_MERCADO.length ? 'Todos' : nomes.join(' e ');
};

function Datas({ abrir }: { abrir: Abrir }) {
  const datas = proximasDatas();
  const visiveis = [...datas.filter((d) => d.data).slice(0, PRIMEIRAS_DATAS), ...datas.filter((d) => !d.data)];
  const comDia = datas.flatMap((d) => (d.data ? [{ id: `prazo-${d.data}-${d.titulo.length}`, data: d.data, titulo: d.titulo, texto: `${d.rotulo}. ${frentesDe(d.verticais)}.\n${d.url}\n${LINKS.pagina}` }] : []));
  return (
    <Bloco titulo="Próximas datas" acoes={<button type="button" className="botao leve" onClick={() => baixarAgenda('reforma-no-seguro', comDia)}><Icone nome="calendario" />Pôr na agenda</button>}>
      <ol className="datas">
        {visiveis.map((d) => (
          <li key={d.titulo}>
            <b>{d.rotulo}</b>
            <p>{d.titulo}</p>
            <small>{frentesDe(d.verticais)}. <a href={d.url} target="_blank" rel="noreferrer">Fonte<span className="so-leitor"> de {d.rotulo}</span></a></small>
          </li>
        ))}
      </ol>
      <p className="mostrar-mais"><Ir para="newsletter/calendario" abrir={abrir} className="elo">Todos os prazos, até 2033</Ir></p>
    </Bloco>
  );
}

function Saiu({ n, abrir }: { n: Noticia; abrir: Abrir }) {
  const grau = (n.grau ?? (n.selo === 'dourado' ? 'interpretacao' : 'imprensa')) as Grau;
  const fontes = n.fontes ?? [{ nome: n.fonte_nome, url: n.url }];
  // A norma que é a própria fonte não precisa de outro link.
  const normas = (n.normas ?? []).filter((id) => !fontes.some((f) => f.nome.startsWith(norma(id).nome)));
  return (
    <article className="saiu" id={`saiu-${n.id}`}>
      <time dateTime={n.data}>{n.data_texto ?? n.data.split('-').slice(1).reverse().join('/')}</time>
      <div>
        <h3>{n.titulo}</h3>
        <p><Texto>{n.resumo}</Texto></p>
        {n.efeito_pagina && (
          <p className="efeito">
            <b>O que muda aqui.</b> {n.efeito_pagina} {n.aba && <Ir para={n.aba} abrir={abrir} className="elo">Ver em {nomeDoDestino(n.aba)}</Ir>}
          </p>
        )}
      </div>
      <div className="ficha">
        <span><Selo grau={grau} /></span>
        {n.situacao && !GRAUS[grau].rotulo.startsWith(n.situacao) && <span>{n.situacao}</span>}
        <span>Fonte: <Fontes fontes={fontes} /></span>
        {normas.length > 0 && <span>Norma: <Normas ids={normas} abrir={abrir} /></span>}
      </div>
    </article>
  );
}

const TODAS = 'todas';
/** Nome da frente no endereço divulgado em dezembro de 2026. */
const frenteDoItem = (item?: string): FrenteId | undefined => FRENTES_DO_MERCADO.find(([f]) => f === (item === 'corretor' ? 'corretora' : item))?.[0];

/** A primeira tela. A notícia principal, a porta de cada público, os prazos e tudo o que saiu. */
export function Edicao({ item, escolher, abrir }: { item?: string; escolher: (id?: string) => void; abrir: Abrir }) {
  const frente = frenteDoItem(item);
  const pedida = ITENS.find((n) => n.id === item);
  const [todos, setTodos] = useState(false);
  const visiveis = ITENS.filter((n) => !frente || n.verticais.includes(VERTICAL[frente]));
  const mostrados = todos || pedida ? visiveis : visiveis.slice(0, PRIMEIROS);
  const dias = diasAte(ALIQUOTAS.vigencia.inicio);
  useEffect(() => {
    if (pedida) document.getElementById(`saiu-${pedida.id}`)?.scrollIntoView();
  }, [pedida]);
  return (
    <Pagina
      troca={<p className="edicao-de">Edição de {porExtenso(NOTICIAS.atualizado_em)}<button type="button" className="elo" onClick={() => compartilhar('Reforma tributária no seguro', 'O que muda no resultado da companhia, na rotina de cada área e no bolso de quem vende seguro.')}>Compartilhar</button></p>}
      titulo="O seguro troca de tributo em 1º de março de 2027"
      guia={`${dias > 0 ? `${dias > 1 ? `Faltam ${dias} dias` : 'Falta 1 dia'}. ` : ''}Saem IOF, PIS e Cofins. Entram IBS e CBS. Aqui você vê o que isso muda no resultado da companhia, na rotina de cada área e no bolso de quem vende.`}
    >
      <ul className="portas">
        {PORTAS.map((p) => (
          <li key={p.visao}>
            <Ir para={p.para} abrir={abrir}>
              <span className="nome"><Icone nome={p.visao} />{p.nome}<Icone nome="seta" /></span>
              <b>{p.pergunta}</b>
              <span className="numero">{p.numero}</span>
              <small>{p.nota}.</small>
            </Ir>
          </li>
        ))}
      </ul>
      <div className="capa">
        <Bloco titulo="O que muda, em três linhas">
          <ul className="muda">
            {MUDA.map((m) => (
              <li key={m.quem}>
                <h3>{m.quem}</h3>
                <p className="antes"><b>Hoje</b><span><Texto>{m.hoje}</Texto></span></p>
                <p className="depois"><b>Em março</b><span><Texto>{m.nova}</Texto></span></p>
                <BaseLegal regras={m.regras} />
              </li>
            ))}
          </ul>
        </Bloco>
        <Datas abrir={abrir} />
      </div>
      <Bloco titulo="O que saiu" intro="Cada publicação diz o que muda nesta plataforma e leva à tela em que isso aparece.">
        <Escolher titulo="Mostrar o que interessa a" className="filtro" valor={frente ?? TODAS} mudar={(f) => escolher(f === TODAS ? undefined : f)} opcoes={[[TODAS, 'Todos'], ...FRENTES_DO_MERCADO]} />
        {mostrados.map((n) => <Saiu key={n.id} n={n} abrir={abrir} />)}
        {mostrados.length < visiveis.length && <p className="mostrar-mais"><button type="button" className="botao leve" onClick={() => setTodos(true)}>Mostrar as outras {visiveis.length - mostrados.length}</button></p>}
        <Dobra titulo="Como a newsletter é feita">
          <ul className="pontos">
            <li><b>Seleção.</b> Cada publicação entra com data e link para a fonte. As edições não têm dia fixo.</li>
            <li><b>Revisão.</b> Uma pessoa confere a fonte e aprova. Nada é publicado sozinho.</li>
            <li><b>Efeito.</b> Se a publicação muda uma conta, mudam juntos a norma, a regra, o exemplo e o texto.</li>
          </ul>
        </Dobra>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'geral/resumo', texto: 'A história inteira, do prêmio ao crédito do cliente.' },
          { para: 'newsletter/calendario', texto: 'Alíquotas e prazos, ano a ano.' },
          { para: 'newsletter/normas', texto: 'De onde vem cada regra usada aqui.' },
        ]}
      />
    </Pagina>
  );
}
