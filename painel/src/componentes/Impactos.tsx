import { useState } from 'react';
import { GRAUS, type Vertical } from '../comum/catalogos';
import { IMPACTOS } from '../comum/impactos';
import { plural } from '../comum/formato';
import { Fontes, Guia, Segmento, Selo, Selos } from './ui';

/** Pontos de impacto por grupo. filtro fixa um público, e filtros deixa a pessoa escolher. */
export function Impactos({ vertical, filtro, filtros }: { vertical: Vertical; filtro?: string; filtros?: string[] }) {
  const [escolha, setEscolha] = useState('');
  const [abertos, setAbertos] = useState<string[]>([]);
  const alvo = filtro ?? escolha;
  const todos = IMPACTOS.filter((x) => x.vertical === vertical);
  const visiveis = todos.filter((x) => !alvo || x.filtro.includes(alvo));
  const tudoAberto = visiveis.length > 0 && visiveis.every((x) => abertos.includes(x.id));
  return (
    <>
      <div className="controles">
        {filtros && <Segmento titulo="Ver o que vem de" valor={escolha} opcoes={[['', 'Todos'], ...filtros.map((f) => [f, f] as const)]} mudar={setEscolha} />}
        <button type="button" onClick={() => setAbertos(tudoAberto ? [] : visiveis.map((x) => x.id))}>{tudoAberto ? 'Fechar todos' : 'Abrir todos'}</button>
        <span className="apoio" aria-live="polite">{visiveis.length} de {plural(todos.length, 'ponto', 'pontos')}</span>
      </div>
      {filtros && <Guia id="impactos" />}
      {[...new Set(visiveis.map((x) => x.grupo))].map((grupo) => (
        <div className="grupo" key={grupo}>
          <h3>{grupo}</h3>
          {visiveis.filter((x) => x.grupo === grupo).map((x) => (
            <details
              className="impacto"
              key={x.id}
              open={abertos.includes(x.id)}
              onToggle={(e) => {
                const aberto = e.currentTarget.open;
                setAbertos((a) => (aberto === a.includes(x.id) ? a : aberto ? [...a, x.id] : a.filter((i) => i !== x.id)));
              }}
            >
              <summary>
                <span><b>{x.titulo}</b><span className="apoio">{x.subtitulo}</span></span>
                <span className="alcance">{x.alcance}</span>
              </summary>
              <div className="impacto-corpo">
                <p className="selos">
                  <Selos graus={x.graus} />
                  {x.situacao.map((s) => <span className="etiqueta" key={s}>{s}</span>)}
                </p>
                <div className="colunas">
                  <div><h4>O que muda</h4><p>{x.o_que_muda}</p></div>
                  <div>
                    <h4>Efeito {x.grau_efeito.filter((g) => GRAUS[g].selo === 'dourado').map((g) => <Selo key={g} grau={g} />)}</h4>
                    <p>{x.efeito}</p>
                  </div>
                </div>
                <p className="apoio"><Fontes fontes={x.fontes} /></p>
              </div>
            </details>
          ))}
        </div>
      ))}
    </>
  );
}
