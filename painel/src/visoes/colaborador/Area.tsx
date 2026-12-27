import { useId } from 'react';
import { useMarcados } from '../../componentes/controles';
import { Tabela } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { Progresso, Tarefas } from '../../componentes/Tarefas';
import { agendaDe, areaDe, COLABORADOR, planilhaDe, porPrazo, type Area as AreaDaFrente } from '../../comum/colaborador';
import { baixarAgenda, baixarCsv } from '../../comum/levar';
import { FRENTES_DO_MERCADO, type Abrir, type FrenteId } from '../../comum/rotas';

/** A tela de quem trabalha: rotina, tarefas, um caso, o erro mais comum, dúvidas e com quem falar. */
export function Area({ frente, area, todas, abrir }: { frente: FrenteId; area: AreaDaFrente; todas: () => void; abrir: Abrir }) {
  const lista = useId();
  const { marcados, marcar } = useMarcados(`tarefas-${frente}`);
  const tarefas = porPrazo(area.tarefas);
  const comArea = tarefas.map((t) => ({ ...t, area }));
  const areas = COLABORADOR[frente];
  const seguinte = areas[(areas.indexOf(area) + 1) % areas.length];
  const nome = FRENTES_DO_MERCADO.find(([f]) => f === frente)![1];
  return (
    <Pagina
      troca={
        <div className="onde-estou">
          <button type="button" className="elo" onClick={todas}>Todas as áreas da {frente}</button>
          <span className="campo">
            <label className="so-leitor" htmlFor={lista}>Trocar de área</label>
            <select id={lista} value={area.id} onChange={(e) => abrir({ visao: 'colaborador', aba: frente, item: e.target.value })}>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </span>
        </div>
      }
      titulo={area.titulo}
      guia={area.resumo}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo={`${area.nome}: o que muda na ${frente}`} texto={area.titulo} /></>}
    >
      <div className="mesa na-area">
        <Bloco titulo="O que muda na rotina">
          <Tabela
            empilha="texto"
            linhas={area.rotina}
            chave={(r) => r.assunto}
            colunas={[
              { nome: 'Assunto', valor: (r) => r.assunto },
              { nome: 'Hoje', valor: (r) => <span className="de-hoje">{r.hoje}</span> },
              { nome: 'Desde 1º de março', valor: (r) => <>{r.nova}<Regras regras={r.regras} /></> },
            ]}
          />
        </Bloco>
        <Bloco titulo="O que fazer" intro="Marque o que já fez. A marca fica só neste aparelho.">
          <Tarefas itens={tarefas} feitas={marcados} marcar={marcar} abrir={abrir} />
        </Bloco>
        <aside className="painel" aria-label="O seu plano">
          <div><Progresso feitas={tarefas.filter((t) => marcados.includes(t.id)).length} total={tarefas.length} /></div>
          <div className="pilha">
            {tarefas.some((t) => t.quando) && <button type="button" className="botao leve" onClick={() => baixarAgenda(`prazos-${area.id}`, agendaDe(frente, comArea))}><Icone nome="calendario" />Pôr os prazos na agenda</button>}
            <button type="button" className="botao leve" onClick={() => baixarCsv(`plano-${area.id}`, planilhaDe(comArea, marcados))}><Icone nome="baixar" />Baixar as tarefas</button>
          </div>
          <div>
            <h2>Com quem falar</h2>
            <ul className="fala-com">
              {area.fala_com.map((f) => <li key={f.area + f.assunto}><Ir para={`colaborador/${frente}/${f.area}`} abrir={abrir}>{areaDe(frente, f.area).nome}</Ir><span>{f.assunto}</span></li>)}
            </ul>
          </div>
        </aside>
        <Bloco titulo="Um caso resolvido">
          <div className="caso">
            <h3>{area.exemplo.titulo}</h3>
            <p>{area.exemplo.texto}</p>
            <ol>{area.exemplo.passos.map((p) => <li key={p.texto}><span>{p.texto}</span>{p.valor && <b>{p.valor}</b>}</li>)}</ol>
            <p className="fim">{area.exemplo.fim}</p>
            <p><Ir para={area.exemplo.tela} abrir={abrir} className="elo">Ver a conta completa</Ir></p>
            <Regras regras={area.exemplo.regras} />
          </div>
        </Bloco>
        <Bloco titulo="O erro mais comum">
          <div className="erro-e-certo">
            <p><b>Evite</b>{area.erro.erro}</p>
            <p><b>Faça</b>{area.erro.certo}</p>
          </div>
          <Regras regras={area.erro.regras} />
        </Bloco>
        <Bloco titulo="Dúvidas da área">
          {area.perguntas.map((p) => (
            <Dobra key={p.pergunta} titulo={p.pergunta}>
              <p>{p.resposta}</p>
              {p.tela && <p><Ir para={p.tela} abrir={abrir} className="elo">Ver na plataforma</Ir></p>}
              <Regras regras={p.regras} />
            </Dobra>
          ))}
        </Bloco>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: `colaborador/${frente}/${seguinte.id}`, nome: `${nome}: ${seguinte.nome}`, texto: seguinte.titulo },
          { para: area.exemplo.tela, texto: 'O exemplo desta tela, com a conta e os lançamentos.' },
          { para: `executivo/decisoes/${frente}`, texto: 'O que depende da direção.' },
        ]}
      />
    </Pagina>
  );
}
