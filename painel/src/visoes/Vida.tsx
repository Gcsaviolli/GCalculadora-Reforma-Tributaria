import { useState } from 'react';
import { Texto } from '../componentes/Balao';
import { Percurso } from '../componentes/Percurso';
import { PorQueMuda } from '../componentes/PorQueMuda';
import { AntesDepois, Diario } from '../componentes/graficos';
import { Escolha } from '../componentes/Escolha';
import { Normas } from '../componentes/Normas';
import { CampoDeslizante, DeOndeVem, Linha, Segmento, Selo, useNumero, type Numerico } from '../componentes/ui';
import { ajustar, controlesDe, motivosDaMudanca, podeTrocarCliente, type Controle } from '../comum/ajustes';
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
  seguradora: ['credito-do-segurado', 'aliquota-do-seguro', 'base-negativa', 'contas-da-cbs', 'estimar-e-aferir', 'prazo-de-pagamento', 'entregas-da-dere', 'leitura-das-contas', 'exemplos-ficticios'],
  resseguradora: ['tipos-de-resseguradora', 'contas-da-cbs', 'entregas-da-dere', 'leitura-das-contas', 'exemplos-ficticios'],
  previdencia: ['aliquota-do-seguro', 'previdencia-sem-credito', 'contas-da-cbs', 'estimar-e-aferir', 'prazo-de-pagamento', 'entregas-da-dere', 'leitura-das-contas', 'exemplos-ficticios'],
};
const COLUNAS = ['O que aconteceu', 'Valor', 'Efeito hoje', 'Efeito na regra nova', 'Por quê'];

function Etapa({ plano, frente, perfil, dados, calculo, abrir }: { plano: ReturnType<typeof planoDe>; frente: Frente; perfil: string; dados: EtapaDeVida; calculo: EtapaCalculada; abrir: Abrir }) {
  return (
    <>
      <p><Texto>{dados.texto}</Texto></p>
      {calculo.movimentos.length > 0 && (
        <>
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
          {frente !== 'resseguradora' && <p className="apoio">Alíquota de IBS e CBS nesta etapa: {pct(calculo.aliquota, 2)}.</p>}
          <details className="lancar">
            <summary>Ver os lançamentos na regra nova<span className="so-leitor">, {dados.titulo}</span></summary>
            <Diario itens={calculo.lancamentos} conta={(k) => plano[k]} />
          </details>
        </>
      )}
    </>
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

const CLIENTES = [['sem_credito', 'Não toma crédito'], ['com_credito', 'Toma crédito']] as const;

/** Controles do contrato. Cada um já abre com o valor do exemplo. */
function Ajustes({ controles, campos, perfil, trocarPerfil, mudou, voltar, resumo }: { resumo: string; controles: Controle[]; campos: Numerico[]; perfil: string; trocarPerfil?: (p: string) => void; mudou: boolean; voltar: () => void }) {
  return (
    <div className="ajuste">
      <h3>Mude os valores e veja o resultado</h3>
      <div className="controles">
        {trocarPerfil && <Segmento titulo="O segurado" dica="Toma crédito a empresa que está no regime regular." valor={perfil as (typeof CLIENTES)[number][0]} mudar={trocarPerfil} opcoes={CLIENTES} />}
        {controles.map((c, i) => <CampoDeslizante key={c.id} rotulo={c.rotulo} dica={c.dica} campo={campos[i]} max={c.max} passo={c.passo} />)}
      </div>
      <p className="ao-vivo" aria-hidden="true">{resumo}</p>
      {mudou && <p className="aviso-ajuste">Os valores agora são os seus. Os textos das etapas continuam contando o exemplo. <button type="button" className="elo" onClick={voltar}>Voltar ao exemplo</button></p>}
    </div>
  );
}

function Historia({ frente, original, abrir }: { frente: Frente; original: Produto; abrir: Abrir }) {
  const controles = controlesDe(frente, original);
  // São no máximo quatro controles por contrato. Os que sobram ficam sem uso.
  const campos = [useNumero(controles[0]?.inicial ?? 0), useNumero(controles[1]?.inicial ?? 0), useNumero(controles[2]?.inicial ?? 0), useNumero(controles[3]?.inicial ?? 0)];
  const [perfil, setPerfil] = useState(original.perfil);
  const p = ajustar(frente, original, Object.fromEntries(controles.map((c, i) => [c.id, c.id === 'comissao' || c.id === 'carregamento' ? Math.min(100, campos[i].valor) : campos[i].valor])), perfil);
  const x = vidaDe(frente, p);
  const plano = planoDe(frente, p.perfil);
  const regras = regrasDe(frente, p);
  const sobe = x.diferenca > 0;
  const voltar = () => {
    setPerfil(original.perfil);
    controles.forEach((c, i) => campos[i].mudar(String(c.inicial)));
  };
  const { motivos, semEfeito } = motivosDaMudanca(frente, p.perfil, x);
  return (
    <>
      <div className="historia-topo">
        <div>
          <p className="apoio">{p.familia}. {MOVIMENTOS[frente].perfis[p.perfil]}.</p>
          <h2>{p.nome}</h2>
          <p className="quem">{p.quem}.</p>
          {p === original && <p><Texto>{p.licao}</Texto></p>}
          <Ajustes controles={controles} campos={campos} perfil={perfil} trocarPerfil={podeTrocarCliente(frente, original) ? setPerfil : undefined} mudou={p !== original} voltar={voltar} resumo={`Tributo: ${reais(x.hoje)} hoje, ${reais(x.liquido)} na regra nova`} />
        </div>
        <div className="resposta fixa">
          <AntesDepois itens={[{ nome: 'Tributo na vida inteira', antes: x.hoje, depois: x.liquido, piora: sobe }]} nota={x.hoje < 0 || x.liquido < 0 ? negativo(frente) : undefined} />
          <dl aria-live="polite">
            <div className="total"><dt>Diferença</dt><dd>{x.diferenca ? comSinal(x.diferenca) : 'Sem mudança'}</dd></div>
            {frente === 'seguradora' && <div><dt>O cliente paga, com o tributo</dt><dd>{reais(x.cliente_hoje)} para {reais(x.cliente_novo)}</dd></div>}
            {x.credito_do_cliente > 0 && <div><dt>O cliente recupera como crédito</dt><dd>{reais(x.credito_do_cliente)}</dd></div>}
          </dl>
          <p className="apoio"><Selo grau="exemplo" />Contrato fictício, com regra real.</p>
        </div>
      </div>
      <PorQueMuda hoje={x.hoje} nova={x.liquido} motivos={motivos} semEfeito={semEfeito} />
      <Percurso
        texto="Tributo acumulado"
        paradas={p.etapas.map((e, i) => ({ quando: e.quando, titulo: e.titulo, hoje: x.etapas[i].acumulado_hoje, nova: x.etapas[i].acumulado_novo, conteudo: <Etapa plano={plano} frente={frente} perfil={p.perfil} dados={e} calculo={x.etapas[i]} abrir={abrir} /> }))}
        resultado={<Fechamento frente={frente} p={p} x={x} />}
      />
      <p className="portas">
        {p.liga && <button type="button" className="elo" onClick={() => abrir(lerEndereco(p.liga!.tela))}>{p.liga.texto}</button>}
        {frente !== 'resseguradora' && <button type="button" className="elo" onClick={() => abrir({ visao: 'corretor', aba: 'vida', item: p.id })}>Ver o lado do corretor neste contrato</button>}
        <button type="button" className="elo" onClick={() => abrir({ visao: frente, aba: 'calcular', item: p.id })}>Calcular um mês inteiro</button>
      </p>
      <p className="apoio">Sustentam esta história: <Normas ids={normasDe(regras).map((n) => n.id)} abrir={abrir} /></p>
      <DeOndeVem ids={[...regras, ...EXTRAS[frente]]} />
    </>
  );
}

/** A história completa de um produto: o contrato que a pessoa ajusta, o motivo da mudança, cada etapa e o total. */
export function Vida({ frente, item, mudar, abrir }: { frente: Frente; item?: string; mudar: (id: string) => void; abrir: Abrir }) {
  const produtos = produtosDe(frente);
  const p = escolher(produtos, item);
  const alvo = `historia-${frente}`;
  return (
    <>
      <h2>Escolha um produto e acompanhe do início ao fim</h2>
      <p>O valor é o tributo da vida inteira do contrato, de hoje para a regra nova. {AVISO}</p>
      <Escolha titulo="Produtos" produtos={produtos} atual={p.id} alvo={alvo} mudar={mudar} resumo={(q) => { const v = VIDAS[frente].get(q.id)!; return { hoje: v.hoje, nova: v.liquido, piora: v.diferenca > 0 }; }} />
      <article className="historia" id={alvo}><Historia key={p.id} frente={frente} original={p} abrir={abrir} /></article>
    </>
  );
}
