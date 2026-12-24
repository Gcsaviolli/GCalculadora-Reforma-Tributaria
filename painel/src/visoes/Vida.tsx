import { AntesDepois, Diario } from '../componentes/graficos';
import { Escolha } from '../componentes/Escolha';
import { Normas } from '../componentes/Normas';
import { DeOndeVem, Destaques, Linha, Selo } from '../componentes/ui';
import { fundamento, normasDe } from '../comum/catalogos';
import { comSinal, num, pct, reais } from '../comum/formato';
import { planoDe } from '../comum/contabil';
import { lerEndereco, type Abrir } from '../comum/rotas';
import { AVISO, escolher, produtosDe, vidaDe, type EtapaDeVida, type Produto } from '../comum/vidas';
import { r2 } from '../motor/base';
import { MOVIMENTOS, type EtapaCalculada, type Frente, type Vida as VidaCalculada } from '../motor/vida';

const efeito = (v: number) => (v ? comSinal(v) : 'sem efeito');
const VIDAS = Object.fromEntries((['seguradora', 'resseguradora', 'previdencia'] as const).map((f) => [f, new Map(produtosDe(f).map((p) => [p.id, vidaDe(f, p)]))])) as Record<Frente, Map<string, VidaCalculada>>;

const regrasDe = (frente: Frente, p: Produto) => {
  const usadas = p.etapas.flatMap((e) => e.movimentos.map(([c]) => MOVIMENTOS[frente].movimentos[c]));
  return [...new Set(usadas.flatMap((m) => [m.regra, m.regra_hoje ?? m.regra]))];
};
const EXTRAS: Record<Frente, string[]> = {
  seguradora: ['credito-do-segurado', 'aliquota-do-seguro', 'base-negativa', 'contas-da-cbs', 'estimar-e-aferir', 'leitura-das-contas', 'exemplos-ficticios'],
  resseguradora: ['tipos-de-resseguradora', 'contas-da-cbs', 'leitura-das-contas', 'exemplos-ficticios'],
  previdencia: ['aliquota-do-seguro', 'previdencia-sem-credito', 'contas-da-cbs', 'estimar-e-aferir', 'leitura-das-contas', 'exemplos-ficticios'],
};
/** Em plano longo os anos se repetem. A tabela igual à anterior começa fechada. */
const classes = (e: EtapaDeVida) => e.movimentos.map(([c]) => c).join();
const COLUNAS = ['O que aconteceu', 'Valor', 'Efeito hoje', 'Efeito na regra nova', 'Por quê'];

function Etapa({ plano, frente, perfil, dados, calculo, repete, abrir }: { plano: ReturnType<typeof planoDe>; frente: Frente; perfil: string; dados: EtapaDeVida; calculo: EtapaCalculada; repete: boolean; abrir: Abrir }) {
  const tabela = (
    <table className="quadro movimentos">
      <thead><tr>{COLUNAS.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {calculo.movimentos.map((m) => {
          const regra = MOVIMENTOS[frente].movimentos[m.classe];
          const { grau, normas } = fundamento(regra.regra);
          return (
            <tr key={m.classe}>
              <th scope="row">{regra.nome}</th>
              <td data-c={COLUNAS[1]}>{reais(m.valor)}</td>
              <td data-c={COLUNAS[2]}>{efeito(r2(m.pis_cofins + m.iof))}</td>
              <td data-c={COLUNAS[3]}><b>{efeito(r2(m.novo - m.credito))}</b></td>
              <td className="regra">
                {typeof regra.porque === 'string' ? regra.porque : regra.porque[perfil]}.
                <small><Selo grau={grau} /><Normas ids={normas.slice(0, 1)} abrir={abrir} /></small>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
    <li>
      <div className="etapa-data">
        <time>{dados.quando}</time>
        {frente !== 'resseguradora' && <small>alíquota de {pct(calculo.aliquota, 2)}</small>}
      </div>
      <div>
        <h3>{dados.titulo}</h3>
        <p>{dados.texto}</p>
        {calculo.movimentos.length > 0 && (
          <>
            {repete ? <details className="lancar"><summary>Ver a conta, com os mesmos movimentos do período anterior<span className="so-leitor">, {dados.quando}</span></summary>{tabela}</details> : tabela}
            <p className="ate-aqui">Tributo acumulado até aqui: <b>{reais(calculo.acumulado_hoje)}</b> pela regra de hoje e <b>{reais(calculo.acumulado_novo)}</b> pela nova.</p>
            <details className="lancar">
              <summary>Ver os lançamentos na regra nova<span className="so-leitor">, {dados.titulo}</span></summary>
              <Diario itens={calculo.lancamentos} conta={(k) => plano[k]} />
            </details>
          </>
        )}
      </div>
    </li>
  );
}

function Fechamento({ frente, p, x }: { frente: Frente; p: Produto; x: VidaCalculada }) {
  const semTributo = frente === 'resseguradora';
  return (
    <div className="lado fim">
      <div>
        <h3>A vida inteira, pela regra de hoje</h3>
        <dl>
          {frente === 'seguradora' && <Linha nome="IOF" valor={reais(x.iof)} graus={['norma']} nota={`${pct(p.iof ?? 0, 2)} do prêmio, pago pelo cliente`} />}
          <Linha nome="PIS e Cofins" valor={reais(x.pis_cofins)} graus={['norma']} nota={semTributo && p.perfil !== 'local' ? 'esta página não calcula para quem opera do exterior' : '4,65%, dentro do preço'} />
          <Linha nome="Total" valor={reais(x.hoje)} total />
        </dl>
      </div>
      <div>
        <h3>A vida inteira, pela regra nova</h3>
        <dl>
          <Linha nome="IBS e CBS" valor={reais(x.novo)} graus={['norma']} nota={semTributo ? 'alíquota zero' : `sobre a base de ${reais(x.base)}`} />
          {x.credito > 0 && <Linha nome="Crédito das compras" valor={reais(-x.credito)} graus={['norma']} nota="tributo que já veio na nota do fornecedor" />}
          <Linha nome="Total" valor={reais(x.liquido)} total />
          {x.ajuste_da_estimativa !== 0 && <Linha nome="Cobrado do cliente na contratação" valor={reais(x.cobrado)} graus={['estimativa']} nota={`estimativa de ${num((p.margem_estimada ?? 0) * 100)}% do prêmio como margem, porque o sinistro ainda não é conhecido`} />}
          {x.ajuste_da_estimativa !== 0 && <Linha nome={x.ajuste_da_estimativa > 0 ? 'Sobra da estimativa' : 'Falta da estimativa'} valor={reais(Math.abs(x.ajuste_da_estimativa))} graus={['orientacao']} nota={`fica na conta 211672 e ${x.ajuste_da_estimativa > 0 ? 'reduz' : 'aumenta'} as estimativas seguintes, sem ir ao resultado`} />}
        </dl>
      </div>
    </div>
  );
}

const negativo = (frente: Frente) => (frente === 'resseguradora' ? 'Total negativo é crédito a favor da resseguradora.' : 'Total negativo reduz a base de outros contratos da companhia, no mês ou nos cinco anos seguintes.');

/** A história completa de um produto: quem contrata, cada etapa com as duas regras lado a lado e o total no fim. */
export function Vida({ frente, item, mudar, abrir }: { frente: Frente; item?: string; mudar: (id: string) => void; abrir: Abrir }) {
  const produtos = produtosDe(frente);
  const p = escolher(produtos, item);
  const x = VIDAS[frente].get(p.id)!;
  const alvo = `historia-${frente}`;
  const plano = planoDe(frente, p.perfil);
  const regras = regrasDe(frente, p);
  const sobe = x.diferenca > 0;
  return (
    <>
      <h2>Escolha um produto e acompanhe do início ao fim</h2>
      <p>O valor é o tributo da vida inteira do contrato, de hoje para a regra nova. {AVISO}</p>
      <Escolha titulo="Produtos" produtos={produtos} atual={p.id} alvo={alvo} mudar={mudar} resumo={(q) => { const v = VIDAS[frente].get(q.id)!; return { hoje: v.hoje, nova: v.liquido, piora: v.diferenca > 0 }; }} />
      <article className="historia" id={alvo}>
        <div className="historia-topo">
          <div>
            <p className="apoio">{p.familia}. {MOVIMENTOS[frente].perfis[p.perfil]}.</p>
            <h2>{p.nome}</h2>
            <p className="quem">{p.quem}.</p>
            <p>{p.licao}</p>
            <p className="apoio">Sustentam esta história: <Normas ids={normasDe(regras).map((n) => n.id)} abrir={abrir} /></p>
          </div>
          <div className="resposta">
            <AntesDepois itens={[{ nome: 'Tributo na vida inteira', antes: x.hoje, depois: x.liquido, piora: sobe }]} nota={x.hoje < 0 || x.liquido < 0 ? negativo(frente) : undefined} />
          </div>
        </div>
        <Destaques
          itens={[
            { valor: x.diferenca ? comSinal(x.diferenca) : 'Sem mudança', texto: 'de diferença na vida inteira', grau: 'exemplo' },
            frente === 'seguradora' && { valor: `${reais(x.cliente_hoje)} para ${reais(x.cliente_novo)}`, texto: 'é o que o cliente paga, com o tributo' },
            x.credito_do_cliente > 0 && { valor: reais(x.credito_do_cliente), texto: 'o cliente recupera como crédito' },
          ]}
        />
        <ol className="etapas">
          {p.etapas.map((e, i) => <Etapa key={`${p.id}-${i}`} plano={plano} frente={frente} perfil={p.perfil} dados={e} calculo={x.etapas[i]} repete={i > 0 && classes(e) === classes(p.etapas[i - 1])} abrir={abrir} />)}
        </ol>
        <Fechamento frente={frente} p={p} x={x} />
        <p className="portas">
          {p.liga && <button type="button" className="elo" onClick={() => abrir(lerEndereco(p.liga!.tela))}>{p.liga.texto}</button>}
          {frente !== 'resseguradora' && <button type="button" className="elo" onClick={() => abrir({ visao: 'corretor', aba: 'vida', item: p.id })}>Ver o lado do corretor neste contrato</button>}
          <button type="button" className="elo" onClick={() => abrir({ visao: frente, aba: 'calcular', item: p.id })}>Trocar os valores e calcular</button>
        </p>
        <DeOndeVem ids={[...regras, ...EXTRAS[frente]]} />
      </article>
    </>
  );
}
