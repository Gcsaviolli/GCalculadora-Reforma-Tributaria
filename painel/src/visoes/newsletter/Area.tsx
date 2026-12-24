import { useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { Normas } from '../../componentes/Normas';
import { Selo } from '../../componentes/ui';
import { fundamento } from '../../comum/catalogos';
import { guardado, guardar } from '../../comum/guardar';
import { PUBLICOS, type Publico } from '../../comum/publicos';
import { lerEndereco, type Abrir } from '../../comum/rotas';

/** A primeira pergunta da página. A resposta filtra tudo o que vem depois. */
export function OndeTrabalha({ atual, mudar }: { atual?: string; mudar: (id?: string) => void }) {
  return (
    <>
      <h2>Onde você trabalha?</h2>
      <p>Escolha a sua área. A edição passa a mostrar só o que interessa a ela, com o que muda, o que preparar e por onde começar.</p>
      <div className="escolha areas" role="group" aria-label="Sua área">
        {PUBLICOS.map((p) => (
          <button key={p.id} type="button" className="produto" aria-pressed={p.id === atual} onClick={() => mudar(p.id === atual ? undefined : p.id)}>
            <b>{p.nome}</b><span>{p.para}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Preparar({ p, abrir }: { p: Publico; abrir: Abrir }) {
  const chave = `feito-${p.id}`;
  const [feitos, setFeitos] = useState<string[]>(() => (guardado(chave) ?? '').split('|').filter(Boolean));
  const [copiado, setCopiado] = useState(false);
  const marcar = (area: string) => {
    const novo = feitos.includes(area) ? feitos.filter((x) => x !== area) : [...feitos, area];
    setFeitos(novo);
    guardar(chave, novo.join('|'));
  };
  const prontos = p.preparar.filter((x) => feitos.includes(x.area)).length;
  const copiar = async () => {
    const texto = p.preparar.map((x) => `[${feitos.includes(x.area) ? 'x' : ' '}] ${x.area}: ${x.acao} (${fundamento(x.regra).fontes.map((f) => f.nome).join(', ')})`).join('\n');
    try {
      await navigator.clipboard.writeText(`O que preparar, ${p.nome}\n${texto}`);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <div>
      <h3>O que preparar</h3>
      <p className="apoio"><Selo grau="interpretacao" />A lei dá a regra. Esta lista é a nossa sugestão de providências. A marcação fica só no seu aparelho.</p>
      <ul className="tarefas">
        {p.preparar.map((x) => (
          <li key={x.area}>
            <label><input type="checkbox" checked={feitos.includes(x.area)} onChange={() => marcar(x.area)} /><span><b>{x.area}.</b> {x.acao}</span></label>
            <p className="apoio"><Normas ids={fundamento(x.regra).normas.slice(0, 1)} abrir={abrir} />{x.tela && <button type="button" className="elo" onClick={() => abrir(lerEndereco(x.tela!))}>Ver na prática</button>}</p>
          </li>
        ))}
      </ul>
      <p className="tarefas-fim" role="status"><b>{prontos} de {p.preparar.length}</b> prontas <button type="button" className="claro" onClick={copiar}>{copiado ? 'Lista copiada' : 'Copiar a lista'}</button></p>
    </div>
  );
}

/** O resumo da área escolhida: o que muda, o que preparar e as perguntas que levam às telas. */
export function SuaArea({ p, abrir }: { p: Publico; abrir: Abrir }) {
  return (
    <div className="area" aria-live="polite">
      <div className="perguntas">
        <h3>Comece pela sua pergunta</h3>
        {p.perguntas.map((q) => <button key={q.pergunta} type="button" onClick={() => abrir(lerEndereco(q.tela))}>{q.pergunta}</button>)}
      </div>
      <div className="lado">
        <div>
          <h3>O que muda para você</h3>
          <ul className="muda">
            {p.muda.map((m) => (
              <li key={m.regra}>
                <p><Texto>{m.texto}</Texto></p>
                <p className="apoio"><Selo grau={fundamento(m.regra).grau} /><Normas ids={fundamento(m.regra).normas.slice(0, 2)} abrir={abrir} /></p>
              </li>
            ))}
          </ul>
        </div>
        <Preparar key={p.id} p={p} abrir={abrir} />
      </div>
    </div>
  );
}
