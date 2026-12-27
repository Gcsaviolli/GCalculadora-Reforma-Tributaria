import { useState } from 'react';
import { useMarcados } from '../../componentes/controles';
import { Tabela } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Bloco, BotaoAgenda, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Progresso } from '../../componentes/Tarefas';
import { agendaDe, COLABORADOR, planilhaDe, tarefasDe } from '../../comum/colaborador';
import { diasAte } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import type { Abrir, FrenteId } from '../../comum/rotas';

const POUCAS = 10;
const data = (iso: string) => iso.split('-').reverse().join('/');

/** Porta de entrada da frente: a pessoa acha a área dela e vê os prazos de todas. */
export function Areas({ frente, abrir }: { frente: FrenteId; abrir: Abrir }) {
  const areas = COLABORADOR[frente];
  const tarefas = tarefasDe(frente);
  const { marcados } = useMarcados(`tarefas-${frente}`);
  const [todos, setTodos] = useState(false);
  // A tarefa vencida só sai da lista quando a pessoa marca que fez.
  const comData = tarefas.filter((t) => t.quando && (diasAte(t.quando) >= 0 || !marcados.includes(t.id)));
  const situacao = (t: (typeof tarefas)[number]) => (marcados.includes(t.id) ? 'Feita' : diasAte(t.quando!) < 0 ? 'A data passou' : null);
  const visiveis = todos ? comData : comData.slice(0, POUCAS);
  return (
    <Pagina
      titulo="Em que área você trabalha?"
      guia={`Cada área da ${frente} tem uma tela com o que muda na rotina, o que fazer, um caso resolvido e as dúvidas mais comuns.`}
    >
      <ul className="escolha-lista areas">
        {areas.map((a) => {
          const feitas = a.tarefas.filter((t) => marcados.includes(t.id)).length;
          return (
            <li key={a.id}>
              <Ir para={`colaborador/${frente}/${a.id}`} abrir={abrir}>
                <b>{a.nome}</b>
                <span>{a.titulo}</span>
                <small>{feitas ? `${feitas} de ${a.tarefas.length} tarefas feitas` : `${a.tarefas.length} tarefas`}</small>
              </Ir>
            </li>
          );
        })}
      </ul>
      <Bloco
        titulo="Os prazos de todas as áreas"
        intro="Só entram aqui as tarefas com data em norma ou comunicado oficial, da mais próxima à mais distante."
        acoes={
          <>
            <BotaoAgenda arquivo={`prazos-${frente}`} prazos={agendaDe(frente, comData)} nome="Pôr na agenda" />
            <button type="button" className="botao leve" onClick={() => baixarCsv(`plano-${frente}`, planilhaDe(tarefas, marcados))}><Icone nome="baixar" />Baixar o plano</button>
          </>
        }
      >
        <Progresso feitas={tarefas.filter((t) => marcados.includes(t.id)).length} total={tarefas.length} />
        {comData.length ? (
          <Tabela
            empilha="texto"
            linhas={visiveis}
            chave={(t) => t.id}
            colunas={[
              { nome: 'O que fazer', valor: (t) => <Ir para={`colaborador/${frente}/${t.area.id}`} abrir={abrir}>{t.fazer}</Ir> },
              { nome: 'Área', valor: (t) => t.area.nome },
              { nome: 'Prazo', valor: (t) => <><span className="nao-quebra">{data(t.quando!)}</span>{situacao(t) && <small className="situacao">{situacao(t)}</small>}</> },
            ]}
          />
        ) : (
          <p>As datas já passaram, e todas essas tarefas estão marcadas como feitas.</p>
        )}
        {!todos && comData.length > POUCAS && <p className="mostrar-mais"><button type="button" className="botao leve" onClick={() => setTodos(true)}>Mostrar os outros {comData.length - POUCAS} prazos</button></p>}
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'geral/resumo', texto: 'Entenda a reforma antes de entrar na sua área.' },
          { para: `executivo/decisoes/${frente}`, texto: 'O que a direção precisa decidir para a sua área andar.' },
          { para: 'newsletter/calendario', texto: 'Prazos e alíquotas, ano a ano.' },
        ]}
      />
    </Pagina>
  );
}
