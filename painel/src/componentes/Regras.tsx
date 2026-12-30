import { fundamento, GRAUS, type Fundamento } from '../comum/catalogos';
import { explicar, type Explicacao } from './Balao';

const nosso = (f: Fundamento) => GRAUS[f.grau].selo === 'dourado';
const explicacaoDe = (f: Fundamento): Explicacao => ({ titulo: f.titulo, paragrafos: [f.explicacao, `${GRAUS[f.grau].rotulo}. ${GRAUS[f.grau].significado}`], normas: f.normas, fontes: f.fontes });

/** De onde vem uma afirmação. Contorno é norma, dourado é leitura nossa. O toque abre o texto e o link da fonte. */
export function Regras({ regras, rotulo = 'Base' }: { regras: readonly string[]; rotulo?: string }) {
  if (!regras.length) return null;
  return (
    <span className="regras">
      <span className="so-leitor">{rotulo}: </span>
      {regras.map(fundamento).map((f) => <button key={f.id} type="button" className={nosso(f) ? 'selo nosso' : 'selo dado'} onClick={(e) => explicar(e, explicacaoDe(f))}>{f.titulo}</button>)}
    </span>
  );
}

/** O mesmo em dois botões, para lista e tabela: a base legal de um lado, a leitura nossa do outro. */
export function BaseLegal({ regras }: { regras: readonly string[] }) {
  const lista = regras.map(fundamento);
  const grupo = (nome: string, classe: string, itens: Fundamento[]) =>
    itens.length > 0 && (
      <button type="button" className={`selo ${classe}`} aria-label={`${nome}: ${itens.map((f) => f.titulo).join(', ')}`} onClick={(e) => explicar(e, itens.length > 1 ? { titulo: nome, paragrafos: [], partes: itens.map(explicacaoDe) } : explicacaoDe(itens[0]))}>
        {nome}
      </button>
    );
  return (
    <span className="regras">
      {grupo('Base legal', 'dado', lista.filter((f) => !nosso(f)))}
      {grupo('Leitura nossa', 'nosso', lista.filter(nosso))}
    </span>
  );
}
