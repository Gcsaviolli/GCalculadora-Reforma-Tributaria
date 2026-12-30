import type { ReactNode } from 'react';
import { useEscolhas } from '../../componentes/controles';
import { Icone } from '../../componentes/Icone';
import { BotaoCompartilhar, Pagina, Seguir } from '../../componentes/pagina';
import { folhaDe, numerosDe, pautaDe } from '../../comum/executivo';
import { copiar } from '../../comum/levar';
import { proximasDatas } from '../../comum/noticias';
import { FRENTES_DO_MERCADO, LINKS, type Abrir, type FrenteId } from '../../comum/rotas';
import { useCenarioDaFrente } from './numeros';

const EM_ABERTO = 'Em aberto';

export function Resumo({ frente, troca, abrir }: { frente: FrenteId; troca: ReactNode; abrir: Abrir }) {
  const { valores } = useCenarioDaFrente(frente, 'resumo');
  const { escolhas } = useEscolhas(`decisoes-${frente}`);
  const folha = folhaDe(frente, valores);
  const numeros = numerosDe(frente, valores);
  const { decisoes, riscos } = pautaDe(frente, valores);
  const datas = proximasDatas(frente).slice(0, 5);
  const nome = FRENTES_DO_MERCADO.find(([f]) => f === frente)![1];
  const decidido = (id: string, opcoes: { nome: string }[]) => (escolhas[id] === undefined ? EM_ABERTO : opcoes[Number(escolhas[id])].nome);
  const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  const texto = [
    `*${folha.titulo}*`,
    `GCS ${nome}, exemplo fictício. Regra que começa em 1º de março de 2027.`,
    '',
    ...folha.numeros.map(([n, a, d]) => `• ${n}: ${d} (hoje ${a})`),
    '',
    ...folha.frases,
    '',
    '*A decidir*',
    ...decisoes.map((d) => `• ${d.pergunta} ${decidido(d.id, d.opcoes)}. ${d.marco}.`),
    '',
    'Conta e fontes:',
  ].join('\n');

  return (
    <Pagina
      troca={troca}
      titulo="Uma folha para a reunião"
      guia="Os números vêm do cenário que você deixou em Impacto, e as escolhas, das marcas em Decisões e riscos. Mude lá e a folha acompanha."
      acoes={
        <>
          <button type="button" className="botao" onClick={() => print()}><Icone nome="imprimir" />Imprimir ou salvar em PDF</button>
          <button type="button" className="botao leve" onClick={() => copiar(`${texto}\n${location.href}`, 'Texto copiado')}><Icone nome="copiar" />Copiar o texto</button>
          <BotaoCompartilhar titulo={folha.titulo} />
        </>
      }
    >
      <section className="papel" aria-label={`Resumo da ${nome}`}>
        <header>
          <p className="de-quem">Reforma tributária no seguro<span>{hoje}</span></p>
          <h2>{folha.titulo}</h2>
          <p>GCS {nome}, exemplo fictício. A cobrança começa em 1º de março de 2027.</p>
        </header>
        {folha.numeros.length > 0 && (
          <dl className="numeros-do-papel">
            {folha.numeros.map(([n, a, d]) => <div key={n}><dt>{n}</dt><dd><b className="numero">{d}</b><span>Hoje {a}</span></dd></div>)}
          </dl>
        )}
        <div className="colunas-do-papel">
          <div>
            <h3>O que muda</h3>
            <ul className="pontos">{folha.frases.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
          <div>
            <h3>Próximas datas</h3>
            <ul className="datas-do-papel">{datas.map((d) => <li key={d.titulo}><b>{d.rotulo}</b><span>{d.titulo}</span></li>)}</ul>
          </div>
        </div>
        <h3>A decidir</h3>
        <ol className="decisoes-do-papel">
          {decisoes.map((d) => {
            const escolha = decidido(d.id, d.opcoes);
            const n = d.numero ? numeros[d.numero] : undefined;
            return (
              <li key={d.id}>
                <span><b>{d.pergunta}</b>{n && <small>{n.valor} {n.nome}.</small>}</span>
                <span className={escolha === EM_ABERTO ? 'estado' : 'estado decidida'}>{escolha}</span>
                <small>{d.marco}</small>
              </li>
            );
          })}
        </ol>
        <h3>O que pode dar errado</h3>
        <ul className="pontos">{riscos.slice(0, 3).map((r) => <li key={r.id}><b>{r.risco}.</b> {r.resposta}</li>)}</ul>
        <footer>
          {folha.hipoteses.length > 0 && <p><b>Hipóteses.</b> {folha.hipoteses.join(' ')}</p>}
          <p>Conta de exemplo, e não parecer tributário. Base legal, método e contas em {LINKS.pagina.replace('https://', '')}</p>
        </footer>
      </section>
      <Seguir
        abrir={abrir}
        passos={[
          { para: `executivo/impacto/${frente}`, nome: 'Mudar os números', texto: 'Ajuste as hipóteses e volte para esta folha.' },
          { para: `executivo/decisoes/${frente}`, nome: 'Marcar as decisões', texto: 'A escolha de cada uma aparece aqui.' },
        ]}
      />
    </Pagina>
  );
}
