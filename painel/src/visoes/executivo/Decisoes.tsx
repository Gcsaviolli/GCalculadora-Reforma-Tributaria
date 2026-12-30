import type { ReactNode } from 'react';
import { useEscolhas } from '../../componentes/controles';
import { Tabela } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { areaDe } from '../../comum/colaborador';
import { numerosDe, pautaDe, type Decisao, type NumeroDaDecisao } from '../../comum/executivo';
import { plural } from '../../comum/formato';
import type { Abrir, FrenteId } from '../../comum/rotas';
import { useCenarioDaFrente } from './numeros';

function Item({ frente, d, numero, resposta, escolher, abrir }: { frente: FrenteId; d: Decisao; numero?: NumeroDaDecisao; resposta?: string; escolher: (r: string) => void; abrir: Abrir }) {
  const nome = `${frente}-${d.id}`;
  return (
    <Dobra
      className="decisao"
      titulo={d.pergunta}
      nota={<><span className={resposta === undefined ? 'estado' : 'estado decidida'}>{resposta === undefined ? 'Em aberto' : d.opcoes[Number(resposta)].nome}</span> {d.marco}</>}
    >
      <div className="corpo-da-decisao">
        <div className="corrido">
          <p>{d.por_que}</p>
          <fieldset className="opcoes">
            <legend>O que cada escolha faz</legend>
            {d.opcoes.map((o, i) => (
              <label key={o.nome}>
                <input type="radio" name={nome} checked={resposta === String(i)} onChange={() => escolher(String(i))} onClick={() => resposta === String(i) && escolher(String(i))} />
                <span><b>{o.nome}</b>{o.efeito}</span>
              </label>
            ))}
          </fieldset>
          <p className="aviso nosso"><b>Nossa leitura</b><span>{d.leitura}</span></p>
        </div>
        <div className="lado-da-decisao">
          {numero && <p className="numero-da-decisao"><b className="numero">{numero.valor}</b><span>{numero.nome}</span></p>}
          <div>
            <h3>Quem participa</h3>
            <ul className="links-simples">{d.areas.map((a) => <li key={a}><Ir para={`colaborador/${frente}/${a}`} abrir={abrir}>{areaDe(frente, a).nome}</Ir></li>)}</ul>
          </div>
          <p><Ir para={d.tela} abrir={abrir} className="elo">Ver a conta ou o exemplo</Ir></p>
        </div>
      </div>
      <Regras regras={d.regras} />
    </Dobra>
  );
}

export function Decisoes({ frente, troca, abrir }: { frente: FrenteId; troca: ReactNode; abrir: Abrir }) {
  const { valores } = useCenarioDaFrente(frente, 'decisoes');
  const { decisoes, riscos, perguntas } = pautaDe(frente, valores);
  const numeros = numerosDe(frente, valores);
  const { escolhas, escolher, limpar } = useEscolhas(`decisoes-${frente}`);
  const tomadas = decisoes.filter((d) => escolhas[d.id] !== undefined).length;
  return (
    <Pagina
      troca={troca}
      titulo={`${decisoes.length} decisões para a ${frente} tomar`}
      guia="Abra cada uma, veja o que está em jogo e marque o caminho escolhido. A marca fica só neste aparelho e sai no resumo da reunião."
      acoes={
        <>
          <Ir para={`executivo/resumo/${frente}`} abrir={abrir} className="botao">Montar o resumo</Ir>
          <BotaoCompartilhar titulo={`Decisões da ${frente} antes de março`} />
        </>
      }
    >
      <section className="bloco">
        <header>
          <h2>Decisões</h2>
          <p role="status">{tomadas ? `${plural(tomadas, 'decidida', 'decididas')} de ${decisoes.length}.` : 'Nenhuma marcada ainda.'}</p>
          {tomadas > 0 && <div className="acoes"><button type="button" className="botao leve" onClick={limpar}>Limpar as marcas</button></div>}
        </header>
        {decisoes.map((d) => (
          <Item key={d.id} frente={frente} d={d} numero={d.numero ? numeros[d.numero] : undefined} resposta={escolhas[d.id]} escolher={(r) => escolher(d.id, r)} abrir={abrir} />
        ))}
      </section>
      <Bloco titulo="O que pode dar errado" intro="Cada risco tem uma área que cuida dele.">
        <Tabela
          empilha="texto"
          linhas={riscos}
          chave={(r) => r.id}
          colunas={[
            { nome: 'Risco', valor: (r) => <>{r.risco} <BaseLegal regras={r.regras} /></> },
            { nome: 'O que acontece', valor: (r) => r.efeito },
            { nome: 'O que fazer', valor: (r) => r.resposta },
            { nome: 'Quem cuida', valor: (r) => <Ir para={`colaborador/${frente}/${r.area}`} abrir={abrir}>{areaDe(frente, r.area).nome}</Ir> },
          ]}
        />
      </Bloco>
      <Bloco titulo="O que perguntar à equipe" intro="Se a resposta demorar, a área ainda não está pronta.">
        <ul className="perguntas-da-equipe">
          {perguntas.map((p) => (
            <li key={p.pergunta}><Ir para={`colaborador/${frente}/${p.area}`} abrir={abrir}>{areaDe(frente, p.area).nome}</Ir><span>{p.pergunta}</span></li>
          ))}
        </ul>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: `executivo/resumo/${frente}`, texto: 'Uma folha com números, decisões e prazos, pronta para imprimir.' },
          { para: `colaborador/${frente}`, nome: 'O plano de cada área', texto: 'Tarefas com prazo, base legal e exemplo resolvido.' },
          { para: 'newsletter/calendario', texto: 'Prazos e alíquotas, ano a ano.' },
        ]}
      />
    </Pagina>
  );
}
