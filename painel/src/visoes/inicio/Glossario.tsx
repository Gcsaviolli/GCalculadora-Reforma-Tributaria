import glossario from '@regras/glossario.json';
import { useState } from 'react';
import { Campo, CampoLista } from '../../componentes/ui';
import { plural } from '../../comum/formato';
import { abasDe, lerEndereco, visaoDe, type Endereco } from '../../comum/rotas';

const GRUPOS = [...new Set(glossario.map((g) => g.grupo))];
/** Compara sem acento e sem diferença entre maiúscula e minúscula. */
const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Nome da tela como aparece no menu. Na entrada, basta o nome da aba. */
function nomeDaTela({ visao, aba }: Endereco): string {
  const daAba = abasDe(visao).find(([id]) => id === aba)?.[1];
  return visao === 'inicio' ? daAba! : [visaoDe(visao)!.nome, daAba].filter(Boolean).join(', ');
}
const ORDENADO = [...glossario].sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'));

export function Glossario({ abrir }: { abrir: (destino: Endereco) => void }) {
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState('');
  const alvo = simples(busca.trim());
  const visiveis = ORDENADO.filter((g) => (!grupo || g.grupo === grupo) && (!alvo || simples(`${g.termo} ${g.explicacao}`).includes(alvo)));
  return (
    <>
      <h2>As palavras da reforma, sem rodeio</h2>
      <p>Cada termo em uma ou duas frases, com o caminho para vê-lo funcionando em uma conta.</p>
      <div className="controles">
        <Campo rotulo="Procurar" dica="Aceita sigla e parte da palavra." largo>
          {(ids) => <input {...ids} type="text" value={busca} onChange={(e) => setBusca(e.target.value)} />}
        </Campo>
        <CampoLista rotulo="Assunto" dica="Filtra a lista abaixo." largo valor={grupo} mudar={setGrupo} opcoes={[['', 'Todos os assuntos'], ...GRUPOS.map((g) => [g, g] as const)]} />
        <span className="apoio" aria-live="polite">{plural(visiveis.length, 'termo', 'termos')}</span>
      </div>
      <dl className="glossario">
        {visiveis.map((g) => {
          const destino = lerEndereco(g.ver);
          return (
            <div key={g.termo}>
              <dt>{g.termo}<small>{g.grupo}</small></dt>
              <dd>
                {g.explicacao}
                {g.exemplo && <span className="apoio"> {g.exemplo}</span>}{' '}
                <button type="button" className="elo" onClick={() => abrir(destino)}>{nomeDaTela(destino)}</button>
              </dd>
            </div>
          );
        })}
      </dl>
      {!visiveis.length && <p>Nenhum termo com essa busca.</p>}
    </>
  );
}
