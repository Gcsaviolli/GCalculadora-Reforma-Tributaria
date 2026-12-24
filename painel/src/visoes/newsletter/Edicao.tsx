import { useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { Normas } from '../../componentes/Normas';
import { Fontes, Selo } from '../../componentes/ui';
import type { Grau } from '../../comum/catalogos';
import { plural, reais } from '../../comum/formato';
import { HISTORIA, NOTICIAS, type Noticia } from '../../comum/noticias';
import { publicoDe } from '../../comum/publicos';
import { lerEndereco, visaoDe, type Abrir } from '../../comum/rotas';
import { escolher, produtosDe, produtosDoCorretor, vidaDe, vidaDoCorretor } from '../../comum/vidas';
import { OndeTrabalha, SuaArea } from './Area';

const ITENS = [...NOTICIAS.itens].sort((a, b) => b.data.localeCompare(a.data));
const porId = new Map(ITENS.map((n) => [n.id, n]));
const PRIMEIROS = 5;

type Capitulo = (typeof HISTORIA)[number];

/** O número do capítulo sai do motor, com o mesmo contrato que a pessoa abre em seguida. */
function numeros([frente, id]: NonNullable<Capitulo['exemplo']>) {
  if (frente === 'corretor') {
    const p = escolher(produtosDoCorretor(), id);
    const x = vidaDoCorretor(p, 'presumido', 50_000)!;
    return { nome: `Comissão do ${p.nome.toLowerCase()}, lucro presumido`, hoje: x.fica_hoje, nova: x.fica_novo, texto: 'ficam com o corretor, se a companhia somar o tributo' };
  }
  const p = escolher(produtosDe(frente), id);
  const x = vidaDe(frente, p);
  return { nome: `${p.nome}, contrato de exemplo`, hoje: x.hoje, nova: x.liquido, texto: x.liquido < 0 ? 'de tributo na vida inteira. O valor negativo é crédito' : 'de tributo na vida inteira' };
}

function CapituloDaHistoria({ c, abrir }: { c: Capitulo; abrir: Abrir }) {
  const n = c.exemplo && numeros(c.exemplo);
  return (
    <li>
      <h3>{c.titulo}</h3>
      <div className="capitulo">
        <div>
          <p><Texto>{c.texto}</Texto></p>
          <p className="apoio">Sustentam: <Normas ids={c.normas} abrir={abrir} /></p>
          {c.noticias.length > 0 && <p className="apoio">Saiu nesta edição: <Fontes fontes={c.noticias.map((id) => ({ nome: porId.get(id)!.titulo, url: porId.get(id)!.url }))} /></p>}
        </div>
        <div className="no-exemplo">
          {n && (
            <>
              <p className="apoio"><Selo grau="exemplo" />{n.nome}</p>
              <p className="numero">{reais(n.hoje, 0)} <span>para</span> {reais(n.nova, 0)}</p>
              <p className="apoio">{n.texto}.</p>
            </>
          )}
          <button type="button" onClick={() => abrir(c.exemplo ? { visao: c.exemplo[0], aba: 'vida', item: c.exemplo[1] } : lerEndereco(c.tela!))}>{c.chamada ?? 'Acompanhar do início ao fim'}</button>
        </div>
      </div>
    </li>
  );
}

function Item({ n, abrir }: { n: Noticia; abrir: Abrir }) {
  const destino = n.aba ? lerEndereco(n.aba) : null;
  return (
    <article className="noticia">
      <time dateTime={n.data}>{n.data_texto ?? n.data.split('-').slice(1).reverse().join('/')}</time>
      <div>
        <p className="selos">
          <Selo grau={(n.grau ?? (n.selo === 'dourado' ? 'interpretacao' : 'imprensa')) as Grau} />
          {n.situacao && <span className="etiqueta">{n.situacao}</span>}
        </p>
        <h3>{n.titulo}</h3>
        <p><Texto>{n.resumo}</Texto></p>
        {n.efeito_pagina && (
          <p className="efeito-aqui">
            <b>O que muda aqui.</b> {n.efeito_pagina}{' '}
            {destino && <button type="button" className="elo" onClick={() => abrir(destino)}>Abrir {destino.visao === 'newsletter' ? '' : `${visaoDe(destino.visao)!.nome}, `}{visaoDe(destino.visao)!.abas.find(([a]) => a === destino.aba)![1]}</button>}
          </p>
        )}
        <p className="apoio">Fonte: <Fontes fontes={n.fontes ?? [{ nome: n.fonte_nome, url: n.url }]} /></p>
      </div>
    </article>
  );
}

export function Edicao({ area, mudar, abrir }: { area?: string; mudar: (id?: string) => void; abrir: Abrir }) {
  const publico = publicoDe(area);
  const [todos, setTodos] = useState(false);
  const visiveis = ITENS.filter((n) => !publico || n.verticais.includes(publico.vertical));
  const passos = HISTORIA.filter((c) => !publico || c.publicos.includes(publico.id));
  const mostrados = todos ? visiveis : visiveis.slice(0, PRIMEIROS);
  return (
    <>
      <OndeTrabalha atual={publico?.id} mudar={mudar} />
      {publico && <SuaArea p={publico} abrir={abrir} />}
      <h2 className="secao">A reforma em {passos.length} {passos.length === 1 ? 'passo' : 'passos'}{publico && `, para ${publico.nome.toLowerCase()}`}</h2>
      <p>Cada passo parte do que foi publicado e termina em um contrato de exemplo, com começo, meio e fim.</p>
      <ol className="capitulos">{passos.map((c) => <CapituloDaHistoria key={c.titulo} c={c} abrir={abrir} />)}</ol>
      <div className="secao">
        <h2>O que saiu</h2>
        <p>{plural(visiveis.length, 'publicação', 'publicações')}{publico && ` de interesse para ${publico.nome.toLowerCase()}`}, da mais nova à mais antiga. Cada uma diz o que muda nesta plataforma.</p>
        {mostrados.map((n) => <Item key={n.id} n={n} abrir={abrir} />)}
        {visiveis.length > PRIMEIROS && <button type="button" className="ver-todos" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar só as mais novas' : `Mostrar todas, ${visiveis.length}`}</button>}
      </div>
      <details className="guia">
        <summary>Como a newsletter é atualizada</summary>
        <ul>
          <li><b>Coleta.</b> Um agente lê uma lista fechada de fontes oficiais todos os dias às 15h e propõe itens novos, com data e link.</li>
          <li><b>Revisão.</b> Uma pessoa confere a fonte e aprova. O agente não publica e não muda alíquota sozinho.</li>
          <li><b>Efeito.</b> Se a publicação muda uma conta, a norma, a regra e o exemplo mudam juntos.</li>
        </ul>
      </details>
    </>
  );
}
