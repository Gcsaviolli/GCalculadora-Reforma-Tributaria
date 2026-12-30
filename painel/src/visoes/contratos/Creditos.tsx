import creditos from '@regras/creditos.json';
import { Escolher } from '../../componentes/controles';
import { Conta, Tabela, type Coluna } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { Fontes, Selos } from '../../componentes/Selos';
import type { Fonte, Grau } from '../../comum/catalogos';
import { useCenario } from '../../comum/cenario';
import { creditoDaCompra, creditoDaCorretagem } from '../../comum/credito';
import { num, pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { r2 } from '../../motor/base';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../../motor/regras';

type Tipo = 'deduz' | 'credita' | 'em_aberto' | 'sem_efeito';
interface Destino {
  tipo: Tipo;
  texto: string;
  /** Quanto vale a cada R$ 100 pagos. */
  vale?: string;
  detalhe?: string;
}
interface Linha {
  situacao: string;
  detalhe?: string;
  destinos: Destino[];
  regra?: string;
  graus?: Grau[];
  fontes?: Fonte[];
}
const MATRIZ = creditos.matriz as { colunas: string[]; linhas: Linha[] };
const TABELAS = creditos.tabelas as { id: string; titulo: string; introducao: string; colunas: string[]; linhas: Linha[] }[];

const SEGURADOS = [[0, 'Não toma crédito'], [1, 'Toma crédito'], [2, 'Toma, mas não dá para identificar']] as const;
const EFEITOS: Record<Tipo, readonly [sinal: string, titulo: string, texto: string]> = {
  deduz: ['−', 'Reduz a base', 'O gasto sai da margem antes da alíquota.'],
  credita: ['+', 'Vira crédito', 'O tributo da nota abate o que a companhia deve.'],
  em_aberto: ['?', 'Em discussão', 'A norma não responde. A companhia precisa de um critério escrito.'],
  sem_efeito: ['0', 'Não faz nada', 'Não reduz a base e não dá crédito.'],
};

const Efeito = ({ d }: { d: Destino }) => (
  <span className={`efeito ${d.tipo}`}><i aria-hidden="true">{EFEITOS[d.tipo][0]}</i><span>{d.texto}{d.vale && `, ${d.vale}`}{d.detalhe && <small>{d.detalhe}</small>}</span></span>
);

/** Os gastos que têm o mesmo efeito para o segurado escolhido. */
function Grupo({ tipo, segurado }: { tipo: Tipo; segurado: number }) {
  const [sinal, titulo, texto] = EFEITOS[tipo];
  const linhas = MATRIZ.linhas.filter((l) => l.destinos[segurado].tipo === tipo);
  if (!linhas.length) return null;
  return (
    <div>
      <h3 className={`efeito ${tipo}`}><i aria-hidden="true">{sinal}</i>{titulo}</h3>
      <p className="apoio">{texto}</p>
      <Conta linhas={linhas.map((l) => ({ nome: l.situacao, valor: l.destinos[segurado].vale ?? '', nota: l.destinos[segurado].detalhe }))} />
    </div>
  );
}

const colunasDe = ([primeira, ...resto]: string[], comRegra: boolean): Coluna<Linha>[] => [
  { nome: primeira, valor: (l) => <>{l.situacao}{l.detalhe && <small>{l.detalhe}</small>}</> },
  ...(comRegra ? resto.slice(0, -1) : resto).map((nome, i): Coluna<Linha> => ({ nome, valor: (l) => <Efeito d={l.destinos[i]} /> })),
  ...(comRegra ? [{ nome: resto.at(-1)!, valor: (l: Linha) => <>{l.regra}<small className="de-onde"><Selos graus={l.graus ?? []} /><Fontes fontes={l.fontes ?? []} /></small></> }] : []),
];
const chave = (l: Linha) => l.situacao + (l.detalhe ?? '');

const financeira = aliquotaFinanceira(2027).total;
const geral = ALIQUOTAS.aliquota_geral.total;
/** As contas por trás dos valores a cada R$ 100. */
const VALORES = [
  { nome: 'Reduzir a base com sinistro, comissão ou cosseguro', valor: r2((100 * financeira) / (1 + financeira)), nota: `${pct(financeira, 2)}, com o tributo dentro do que o cliente pagou. A conta divide por ${num(1 + financeira, 4)}` },
  { nome: 'Creditar a compra de um fornecedor do regime regular', valor: creditoDaCompra(100, 'regular'), nota: `alíquota geral de ${pct(geral)}, dentro do valor pago. ICMS e ISS no preço diminuem o crédito` },
  { nome: 'Crédito da comissão, corretor fora do DAS', valor: creditoDaCorretagem(100, 'regular', 'dentro'), nota: `${pct(aliquotaCorretagem(2027), 2)} sobre a comissão sem o ISS de 5%` },
  { nome: 'Crédito da comissão, corretor no DAS', valor: creditoDaCorretagem(100, 'simples'), nota: `só a parte de IBS e CBS da guia, em corretora de ${reais(ALIQUOTAS.estimativas.receita_anual_corretora_simples / 1000, 0)} mil por ano` },
];

export function Creditos({ abrir }: { abrir: Abrir }) {
  const { valores: { segurado }, mudar } = useCenario('creditos', { visao: 'contratos', aba: 'creditos' }, { segurado: 0 }, { segurado: [0, SEGURADOS.length - 1, 1] });
  return (
    <Pagina
      titulo="Cada gasto reduz a base, vira crédito ou não faz nada"
      guia="O mesmo gasto nunca faz as duas coisas. O que decide é a natureza dele e quem é o segurado. Os valores são de 2027, a cada R$ 100 pagos pela companhia."
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo="O que reduz a base e o que vira crédito na companhia" /></>}
    >
      <Bloco titulo="O que acontece com cada gasto" intro="Escolha o segurado. A lista muda na comissão, no sinistro e no reparo.">
        <Escolher titulo="O segurado" className="segurado" valor={segurado} mudar={(s) => mudar({ segurado: s })} opcoes={SEGURADOS} />
        <div className="duas efeitos" aria-live="polite">
          <Grupo tipo="deduz" segurado={segurado} />
          <div className="pilha">{(['credita', 'em_aberto', 'sem_efeito'] as const).map((tipo) => <Grupo key={tipo} tipo={tipo} segurado={segurado} />)}</div>
        </div>
        <Dobra titulo="Comparar os três segurados" nota="A mesma lista, lado a lado"><Tabela empilha="texto" linhas={MATRIZ.linhas} chave={chave} colunas={colunasDe(MATRIZ.colunas, false)} /></Dobra>
      </Bloco>
      <Bloco titulo="De onde saem os valores" intro="Deduzir e creditar valem quase o mesmo. Nos dois casos o tributo já está dentro do valor pago, e o que muda é a alíquota.">
        <Conta linhas={VALORES.map((v) => ({ nome: v.nome, nota: v.nota, valor: reais(v.valor) }))} />
        <Regras regras={['quanto-vale-deduzir', 'aliquota-do-seguro', 'aliquota-geral', 'credito-de-quem-paga-comissao']} />
      </Bloco>
      <Bloco titulo="Caso a caso" intro="Para classificar um pagamento, ache a linha dele. Cada uma traz a regra e o artigo.">
        {TABELAS.map((t) => (
          <Dobra key={t.id} titulo={t.titulo} nota={`${t.linhas.length} situações`}>
            {t.introducao && <p>{t.introducao}</p>}
            <Tabela empilha="texto" linhas={t.linhas} chave={chave} colunas={colunasDe(t.colunas, true)} />
          </Dobra>
        ))}
        <Dobra titulo="Outras particularidades do seguro" nota={`${creditos.particularidades.length} pontos`}>
          <dl className="em-linhas">
            {creditos.particularidades.map((p) => <div key={p.titulo}><dt>{p.titulo}</dt><dd>{p.texto}<small className="de-onde"><Selos graus={p.graus as Grau[]} /><Fontes fontes={p.fontes} /></small></dd></div>)}
          </dl>
        </Dobra>
        <div className="leva-a"><BaseLegal regras={['deduzir-ou-creditar', 'sinistro-conforme-segurado', 'comissao-deduzida-com-tributo', 'comissao-de-quem-credita', 'credito-sobre-corretagem', 'corretor-pf-e-contribuinte', 'estipulante', 'reparo-contratado', 'uso-pessoal', 'garantia-e-coletivo', 'salvados', 'resseguro-cedido', 'base-negativa', 'quando-nasce-o-credito', 'exportacao-e-carga', 'seguro-do-exterior', 'dere-relacao-de-deducoes', 'entregas-da-dere']} /></div>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/mes', nome: 'Ver os gastos na DeRE', texto: 'Em que conta e com que código cada um entra na declaração do mês.' },
          { para: 'contratos/calcular/seguradora', nome: 'Calcular um mês', texto: 'Some as deduções e os créditos do mês com os seus números.' },
          { para: 'geral/credito', texto: 'Do lado do segurado: quem recupera o tributo do seguro.' },
          { para: 'colaborador/seguradora', nome: 'O que cada área precisa fazer', texto: 'Compras, sinistros e comercial, com as tarefas e os prazos.' },
        ]}
      />
    </Pagina>
  );
}
