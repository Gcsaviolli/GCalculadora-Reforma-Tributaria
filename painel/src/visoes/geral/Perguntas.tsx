import { useEffect, useState } from 'react';
import { Escolher } from '../../componentes/controles';
import { Bloco, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Apoio } from '../../componentes/Tarefas';
import { plural } from '../../comum/formato';
import { DUVIDAS, filtrar, GERAIS, type Duvida, type Publico } from '../../comum/perguntas';
import { FRENTES_DO_MERCADO, type Abrir } from '../../comum/rotas';
import { semAcento, TERMOS } from '../../comum/termos';

const POR_VEZ = 12;
const TODOS = 'todos';
const DE_QUEM: Record<Publico, string> = { seguradora: 'em seguradora', resseguradora: 'em resseguradora', corretora: 'em corretora', autonomo: 'por conta própria' };

const Lista = ({ duvidas, abrir }: { duvidas: Duvida[]; abrir: Abrir }) => (
  <>
    {duvidas.map((d) => (
      <Dobra key={`${d.de}-${d.pergunta}`} titulo={d.pergunta} nota={d.de}>
        <Apoio texto={d.resposta} tela={d.tela} regras={d.regras} abrir={abrir} />
      </Dobra>
    ))}
  </>
);

/** Todas as respostas da plataforma em um lugar só, e as palavras do setor. */
export function Perguntas({ item, abrir }: { item?: string; abrir: Abrir }) {
  const [texto, setTexto] = useState('');
  const [publico, setPublico] = useState<Publico | typeof TODOS>(TODOS);
  const [limite, setLimite] = useState(POR_VEZ);
  const de = publico === TODOS ? undefined : publico;
  const gerais = filtrar(GERAIS, texto);
  const daArea = filtrar(DUVIDAS, texto, de);
  const busca = semAcento(texto.trim());
  const palavras = TERMOS.filter((t) => semAcento(`${t.nome} ${t.formas.join(' ')} ${t.texto}`).includes(busca)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  useEffect(() => {
    if (item) document.getElementById(`palavra-${item}`)?.scrollIntoView({ block: 'center' });
  }, [item]);
  const blocoGeral = gerais.length > 0 && <Bloco key="gerais" titulo="As que todo mundo faz"><Lista duvidas={gerais} abrir={abrir} /></Bloco>;
  const blocoDaArea = daArea.length > 0 && (
    <Bloco key="area" titulo={de ? `As de quem trabalha ${DE_QUEM[de]}` : 'As de cada área'}>
      <Lista duvidas={daArea.slice(0, limite)} abrir={abrir} />
      {daArea.length > limite && <p className="mostrar-mais"><button type="button" className="botao leve" onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, daArea.length - limite)} de {daArea.length - limite}</button></p>}
    </Bloco>
  );
  const nada = !gerais.length && !daArea.length && !palavras.length;
  return (
    <Pagina titulo="Perguntas de quem vende, opera e dirige" guia="Resposta curta, com a base legal ao lado. Se a dúvida é de uma área, escolha a frente. No fim estão as palavras do setor, explicadas.">
      <div className="filtros">
        <label className="campo"><span>Procurar</span><input type="search" value={texto} placeholder="Endosso, crédito, DAS, salvado" onChange={(e) => { setTexto(e.target.value); setLimite(POR_VEZ); }} /></label>
        <Escolher titulo="Para quem" valor={publico} mudar={(p) => { setPublico(p); setLimite(POR_VEZ); }} opcoes={[[TODOS, 'Todos'], ...FRENTES_DO_MERCADO, ['autonomo', 'Autônomo']]} />
      </div>
      {texto && <p className="apoio contagem" role="status">{nada ? 'Nada com essas palavras. Tente uma só, como nota ou resseguro.' : `${plural(gerais.length + daArea.length, 'resposta', 'respostas')} e ${plural(palavras.length, 'palavra', 'palavras')}`}</p>}
      {de ? [blocoDaArea, blocoGeral] : [blocoGeral, blocoDaArea]}
      {palavras.length > 0 && (
        <Bloco titulo="As palavras do setor" intro="Quando uma delas aparece em um texto com pontos embaixo, o toque abre o mesmo significado.">
          <dl className="palavras">
            {palavras.map((t) => <div key={t.id} id={`palavra-${t.id}`} className={t.id === item ? 'pedida' : undefined}><dt>{t.nome}</dt><dd>{t.texto}</dd></div>)}
          </dl>
        </Bloco>
      )}
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'colaborador/seguradora', nome: 'Perguntas da sua área', texto: 'A rotina, as tarefas e as dúvidas de cada área.' },
          { para: 'newsletter/normas', texto: 'A lei por trás de cada resposta e o que está em aberto.' },
          { para: 'geral/resumo', texto: 'A história inteira, do começo ao fim.' },
        ]}
      />
    </Pagina>
  );
}
