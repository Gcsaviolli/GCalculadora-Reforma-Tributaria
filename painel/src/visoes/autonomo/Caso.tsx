import { useId } from 'react';
import { useMarcados } from '../../componentes/controles';
import { Duvidas } from '../../componentes/Duvidas';
import { Icone } from '../../componentes/Icone';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal } from '../../componentes/Regras';
import { Apoio, Progresso, Tarefas } from '../../componentes/Tarefas';
import { agendaDoPerfil, CAMINHO_DO_PERFIL, CONTEUDO, perfilDe, type Perfil } from '../../comum/autonomo';
import { porPrazo } from '../../comum/colaborador';
import { baixarAgenda } from '../../comum/levar';
import { useMemoria } from '../../comum/memoria';
import { MES, type Mes } from '../../comum/mes';
import type { Abrir } from '../../comum/rotas';
import { CAMINHOS } from '../../motor/autonomo';

const Afirmacoes = ({ titulo, itens }: { titulo: string; itens: Perfil['muda'] }) => (
  <div>
    <h3>{titulo}</h3>
    <ul className="pontos">{itens.map((x) => <li key={x.texto}>{x.texto} <BaseLegal regras={x.regras} /></li>)}</ul>
  </div>
);

function UmCaso({ p, escolher, abrir }: { p: Perfil; escolher: (id?: string) => void; abrir: Abrir }) {
  const lista = useId();
  const { marcados, marcar } = useMarcados('tarefas-autonomo');
  const [mes, setMes] = useMemoria<Mes>('autonomo', MES);
  const tarefas = porPrazo(p.fazer);
  const fazerConta = () => {
    setMes({ ...mes, como: CAMINHOS.indexOf(CAMINHO_DO_PERFIL[p.id]) });
    abrir({ visao: 'autonomo', aba: 'quanto' });
  };
  const trocar = (id?: string) => {
    escolher(id);
    scrollTo(0, 0);
  };
  return (
    <Pagina
      troca={
        <div className="onde-estou">
          <button type="button" className="elo" onClick={() => trocar()}>Todos os casos</button>
          <span className="campo">
            <label className="so-leitor" htmlFor={lista}>Trocar de caso</label>
            <select id={lista} value={p.id} onChange={(e) => trocar(e.target.value)}>{CONTEUDO.perfis.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          </span>
        </div>
      }
      titulo={p.nome}
      guia={p.resposta}
      acoes={<><button type="button" className="botao" onClick={fazerConta}>Fazer a conta</button><BotaoImprimir /><BotaoCompartilhar titulo={`${p.nome}: o que muda em março`} texto={p.resposta} /></>}
    >
      <Bloco titulo="O que muda e o que fica igual">
        <div className="duas">
          <Afirmacoes titulo="Muda" itens={p.muda} />
          <Afirmacoes titulo="Fica igual" itens={p.nao_muda} />
        </div>
      </Bloco>
      <Bloco
        titulo="O que fazer"
        intro="Marque o que já está pronto. A marca fica só neste aparelho."
        acoes={p.fazer.some((t) => t.quando) && <button type="button" className="botao leve" onClick={() => baixarAgenda(`prazos-${p.id}`, agendaDoPerfil(p))}><Icone nome="calendario" />Pôr os prazos na agenda</button>}
      >
        <Progresso feitas={tarefas.filter((t) => marcados.includes(t.id)).length} total={tarefas.length} />
        <Tarefas itens={tarefas} feitas={marcados} marcar={marcar} abrir={abrir} />
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/regime', texto: 'A comissão em que abrir empresa passa a compensar.' },
          { para: 'autonomo/nota', texto: 'O que escrever em cada campo da nota da comissão.' },
          { para: 'autonomo/cliente', texto: 'Mensagens prontas para cliente e companhia.' },
        ]}
      />
    </Pagina>
  );
}

export function Caso({ id, escolher, abrir }: { id?: string; escolher: (id?: string) => void; abrir: Abrir }) {
  const p = perfilDe(id);
  if (p) return <UmCaso key={p.id} p={p} escolher={escolher} abrir={abrir} />;
  return (
    <Pagina titulo="Como você trabalha?" guia="Para quem recebe comissão ou presta serviço ao seguro por conta própria. Escolha o caso mais parecido e veja o que muda, o que fica igual e o que fazer até março.">
      <ul className="escolha-lista casos">
        {CONTEUDO.perfis.map((x) => (
          <li key={x.id}><Ir para={`autonomo/caso/${x.id}`} abrir={abrir}><b>{x.nome}</b><span>{x.se}</span></Ir></li>
        ))}
      </ul>
      <Bloco titulo="O que andam dizendo, e o que é verdade">
        {CONTEUDO.enganos.map((e) => <Dobra key={e.engano} titulo={`“${e.engano.replace(/\.$/, '')}”`}><Apoio texto={e.verdade} regras={e.regras} abrir={abrir} /></Dobra>)}
      </Bloco>
      <Bloco titulo="Dúvidas de quem trabalha por conta própria"><Duvidas perguntas={CONTEUDO.perguntas} abrir={abrir} /></Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/quanto', texto: 'A conta da comissão, hoje e desde março.' },
          { para: 'autonomo/regime', texto: 'Quando a empresa no Simples passa a compensar.' },
          { para: 'autonomo/cliente', texto: 'Mensagens prontas para cliente e companhia.' },
        ]}
      />
    </Pagina>
  );
}
