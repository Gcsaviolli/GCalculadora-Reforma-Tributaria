import { useState } from 'react';
import { CampoLista, Fontes, Guia, Legenda, Origem, Segmento, Selo } from '../componentes/ui';
import type { Grau } from '../comum/catalogos';
import { NOTICIAS, type Noticia } from '../comum/noticias';
import { lerEndereco, visaoDe, type Endereco } from '../comum/rotas';
import { plural } from '../comum/formato';

type Publico = '' | 'corretor' | 'companhia';
const GRUPOS = [['', 'Todas'], ['lei', 'Lei e julgado'], ['orientacao', 'Orientação e proposta oficial'], ['dado', 'Dado e código oficial'], ['imprensa', 'Setor e imprensa']] as const;
type Grupo = (typeof GRUPOS)[number][0];

const interessa = (n: Noticia, p: Publico) => !p || (p === 'corretor' ? n.verticais.includes('corretores') : n.verticais.some((v) => v !== 'corretores'));
const ITENS = [...NOTICIAS.itens].sort((a, b) => b.data.localeCompare(a.data));
const nomeDoMes = (mes: string) => {
  const texto = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return texto[0].toUpperCase() + texto.slice(1);
};
const diaMes = (n: Noticia) => n.data_texto ?? n.data.split('-').slice(1).reverse().join('/');
const dataPorExtenso = (iso: string) => iso.split('-').reverse().join('/');

export function Newsletter({ abrir }: { abrir: (destino: Endereco) => void }) {
  const [publico, setPublico] = useState<Publico>('');
  const [grupo, setGrupo] = useState<Grupo>('');
  const visiveis = ITENS.filter((n) => interessa(n, publico) && (!grupo || n.grupo === grupo));
  const meses = [...new Set(visiveis.map((n) => n.data.slice(0, 7)))];
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div>
            <h1>O que mudou na reforma, e o que isso altera aqui</h1>
            <p>Edição {NOTICIAS.edicao}, de {dataPorExtenso(NOTICIAS.atualizado_em)}, com {plural(ITENS.length, 'item', 'itens')}, cada um com o link da fonte.</p>
            <p className="apoio">Cada item diz de onde veio, se já vale e que parte da página ele muda.</p>
          </div>
          <div>
            <h2>Próximas datas</h2>
            <ul className="agenda">
              {NOTICIAS.proximas_datas.map((d) => (
                <li key={d.titulo}><b>{d.rotulo}</b><span>{d.titulo} <a href={d.url} target="_blank" rel="noreferrer">Fonte</a></span></li>
              ))}
            </ul>
          </div>
        </div>
      </header>
      <div className="ajustes">
        <div className="miolo">
          <div className="controles">
            <Segmento titulo="Interessa a" valor={publico} mudar={setPublico} opcoes={[['', 'Todos'], ['corretor', 'Corretor'], ['companhia', 'Companhia']]} />
            <CampoLista rotulo="Tipo de fonte" dica="Lei pesa mais que notícia." largo valor={grupo} mudar={setGrupo} opcoes={GRUPOS} />
            <span className="apoio" aria-live="polite">{visiveis.length} de {plural(ITENS.length, 'item', 'itens')}</span>
          </div>
          <Guia id="newsletter" />
          <Legenda />
        </div>
      </div>
      <section className="faixa">
        <div className="miolo">
          <h2>Edição atual, do mais novo ao mais antigo</h2>
          <Origem id="newsletter" />
          {meses.map((mes) => (
            <div className="mes" key={mes}>
              <h3>{nomeDoMes(mes)}</h3>
              {visiveis.filter((n) => n.data.startsWith(mes)).map((n) => (
                <article className="noticia" key={n.id}>
                  <time dateTime={n.data}>{diaMes(n)}</time>
                  <div>
                    <p className="selos" style={{ margin: '0 0 6px' }}>
                      <Selo grau={(n.grau ?? (n.selo === 'dourado' ? 'interpretacao' : 'imprensa')) as Grau} />
                      {n.situacao && <span className="etiqueta">{n.situacao}</span>}
                    </p>
                    <h4>{n.titulo}</h4>
                    <p>{n.resumo}</p>
                    {n.efeito_pagina && (
                      <p className="efeito-aqui">
                        <b>O que muda aqui.</b> {n.efeito_pagina}{' '}
                        {n.aba && <button type="button" className="elo" onClick={() => abrir(lerEndereco(n.aba!))}>Abrir em {visaoDe(n.aba.split('/')[0])?.nome}</button>}
                      </p>
                    )}
                    <p className="apoio">Fonte: <Fontes fontes={n.fontes ?? [{ nome: n.fonte_nome, url: n.url }]} /></p>
                  </div>
                </article>
              ))}
            </div>
          ))}
          {!visiveis.length && <p>Nenhum item com esses filtros.</p>}
          <div className="grupo">
            <h3>Como esta aba é atualizada</h3>
            <ul>
              <li><b>Coleta.</b> Um agente lê uma lista fechada de fontes: Diário Oficial, Planalto, Fazenda, Receita, Comitê Gestor, SUSEP, CVM, CFC e CNseg. Julgados do STF e do STJ entram pela revisão humana. Está programado para dias úteis, às 11h15, no GitHub.</li>
              <li><b>Proposta.</b> Ele escreve o item com data e fonte e abre um pedido de alteração no GitHub. Não publica e não muda alíquota sozinho.</li>
              <li><b>Revisão.</b> Uma pessoa confere a fonte e aprova. Se o item muda uma conta, a regra e o teste mudam juntos.</li>
              <li><b>Edição 0.</b> Foi montada por pesquisa direta nas fontes, antes de o agente rodar.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
