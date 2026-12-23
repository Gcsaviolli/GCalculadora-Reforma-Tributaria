import type { ReactNode } from 'react';
import { CampoProduto } from '../../componentes/Produtos';
import { Destaques, LegendaAberta, Secao, Selo } from '../../componentes/ui';
import { produto, ramo } from '../../comum/catalogos';
import { linhasDeCapitalizacao, linhasDePrevidencia, linhasDeResseguro } from '../../comum/exemplos';
import { comSinal, num, reais } from '../../comum/formato';
import { carteira, PADRAO } from '../../comum/ramos';
import { visaoDe, type Endereco, type VisaoId } from '../../comum/rotas';
import { calcularApolice } from '../../motor/companhia';
import { calcularCorretor, type Regime } from '../../motor/corretor';
import { Caminho } from './Caminho';

const PREMIO = 1000;
const TONS = { sinistro: 'var(--apoio)', comissao: 'color-mix(in srgb, var(--melhora) 55%, var(--apoio))', resseguro: 'color-mix(in srgb, var(--apoio) 55%, var(--fundo))', tributo: 'var(--piora)', sobra: 'var(--melhora)' };

function Fluxo({ codigo, mudar }: { codigo: string; mudar: (c: string) => void }) {
  const r = ramo(codigo);
  const empresa = r.publico === 'pj';
  const a = calcularApolice({ premio: PREMIO, indices: r.cenarios.base, iof: r.iof / 100, credito: empresa });
  const comuns = [
    { nome: 'Sinistros', valor: a.sinistro, tom: TONS.sinistro },
    { nome: 'Corretor', valor: a.comissao, tom: TONS.comissao },
    { nome: 'Resseguro, líquido', valor: a.resseguro_liquido, tom: TONS.resseguro },
  ];
  const hoje = { pago: PREMIO + a.iof, tributo: a.iof + a.pis_cofins, sobra: a.sobra_hoje };
  const nova = { pago: PREMIO + a.tributo, tributo: a.tributo, sobra: a.sobra_nova };
  const escala = Math.max(hoje.pago - Math.min(0, hoje.sobra), nova.pago - Math.min(0, nova.sobra));
  const destinos = (x: typeof hoje) => [...comuns, { nome: 'Tributos', valor: x.tributo, tom: TONS.tributo }, { nome: 'Fica para despesas e lucro', valor: x.sobra, tom: TONS.sobra }];
  const falta = (x: typeof hoje) => (x.sobra < 0 ? `O prêmio não cobre os gastos: faltam ${reais(-x.sobra)}.` : undefined);
  return (
    <>
      <div className="controles">
        <CampoProduto rotulo="Produto" dica={`${produto(codigo).contexto}.`} valor={codigo} mudar={mudar} />
      </div>
      <Destaques
        itens={[
          { valor: comSinal(nova.pago - hoje.pago), texto: 'na conta do segurado' },
          { valor: comSinal(nova.tributo - hoje.tributo), texto: 'de tributo no total' },
          { valor: comSinal(nova.sobra - hoje.sobra), texto: 'para a companhia, se o prêmio não mudar' },
        ]}
      />
      <div className="lado caminhos">
        <Caminho titulo="Até fevereiro de 2027" pago={hoje.pago} destinos={destinos(hoje)} escala={escala} nota={falta(hoje)} />
        <Caminho titulo="De março em diante" pago={nova.pago} destinos={destinos(nova)} escala={escala} nota={falta(nova) ?? (empresa ? `O segurado é empresa e recupera os ${reais(a.tributo)} como crédito.` : undefined)} />
      </div>
      <p className="apoio"><Selo grau="exemplo" />Sinistro, comissão e resseguro inventados, iguais nos dois lados. A conta supõe que o prêmio sem tributo não muda. A comissão aparece sem os tributos do corretor.</p>
    </>
  );
}

const cargaDoCorretor = (regime: Regime, ano: number) => calcularCorretor({ comissao: 1000, regime, ano })!.carga;

function Portas({ abrir }: { abrir: (destino: Endereco) => void }) {
  const ramos = carteira(PADRAO);
  const media = (linhas: { entrada: number; hoje: number; tributo: number }[], campo: 'hoje' | 'tributo') => (linhas.reduce((s, l) => s + l[campo], 0) / linhas.reduce((s, l) => s + l.entrada, 0)) * 1000;
  const [resseguro, planos, titulos] = [linhasDeResseguro(), linhasDePrevidencia(), linhasDeCapitalizacao()];
  const portas: { visao: VisaoId; numero: ReactNode; texto: string; elos: [aba: string, texto: string][] }[] = [
    { visao: 'corretor', numero: `R$ ${num(cargaDoCorretor('presumido', 2026))} para R$ ${num(cargaDoCorretor('presumido', 2027))}`, texto: 'de tributo a cada R$ 1.000 de comissão, no lucro presumido com ISS de 5%. No Simples, a guia quase não muda.', elos: [['regime', 'Escolher o regime'], ['nota', 'Montar a nota']] },
    { visao: 'seguradora', numero: `${ramos.menores} de ${ramos.itens.length} ramos`, texto: 'pagam menos tributo na carteira de exemplo, para quem não toma crédito.', elos: [['ramos', 'Ver ramo a ramo'], ['creditos', 'O que deduz e o que credita'], ['apuracao', 'Apurar um mês']] },
    { visao: 'resseguradora', numero: `R$ ${num(media(resseguro, 'hoje'))} para zero`, texto: 'a cada R$ 1.000 de prêmio aceito, na média dos contratos de exemplo. O crédito das compras continua.', elos: [['apuracao', 'Apurar um mês'], ['produtos', 'Comparar contratos']] },
    { visao: 'previdencia', numero: `R$ ${num(media(planos, 'hoje'), 2)} para R$ ${num(media(planos, 'tributo'), 2)}`, texto: 'a cada R$ 1.000 de contribuição, na média dos planos de exemplo. A reserva do participante fica fora.', elos: [['apuracao', 'Apurar um mês'], ['produtos', 'Comparar planos']] },
    { visao: 'capitalizacao', numero: `R$ ${num(media(titulos, 'hoje'), 2)} para R$ ${num(media(titulos, 'tributo'), 2)}`, texto: 'a cada R$ 1.000 arrecadados, na média dos títulos de exemplo. Resgate e sorteio saem da base.', elos: [['apuracao', 'Apurar um mês'], ['produtos', 'Comparar títulos']] },
    { visao: 'newsletter', numero: 'Lei, julgado e notícia', texto: 'O que saiu sobre a reforma, com a fonte e o efeito de cada item nesta página.', elos: [['', 'Ler a edição atual']] },
  ];
  return (
    <div className="colunas seis">
      {portas.map((p) => (
        <div key={p.visao}>
          <h3>{visaoDe(p.visao)!.nome}</h3>
          <p className="numero-porta">{p.numero}</p>
          <p>{p.texto}</p>
          <p className="portas">
            {p.elos.map(([aba, texto]) => <button key={aba} type="button" className="elo" onClick={() => abrir({ visao: p.visao, aba })}>{texto}</button>)}
          </p>
        </div>
      ))}
    </div>
  );
}

const IDEIAS = [
  ['A base é a margem, não o prêmio', 'A companhia soma o que recebeu, tira comissão e, em muitos casos, sinistro, e só então aplica a alíquota. Por isso 10,85% não quer dizer 10,85% do prêmio.'],
  ['O tipo de segurado decide', 'Quem não toma crédito tem o sinistro deduzido da base. A empresa que toma crédito paga sobre uma base maior e recupera tudo na própria apuração.'],
  ['O tributo fica fora da receita', 'IBS e CBS são cobrados por cima do preço e passam só pelo balanço. Prêmio, índices e metas deixam de ser comparáveis com 2026.'],
  ['O corretor segue o próprio regime', 'No Simples, quase nada muda na guia. No lucro presumido, o que decide é se a companhia soma o tributo à comissão.'],
] as const;

export function Panorama({ codigo, mudar, abrir }: { codigo: string; mudar: (c: string) => void; abrir: (destino: Endereco) => void }) {
  return (
    <>
      <h2>Para onde vão R$ 1.000 de prêmio</h2>
      <p>Escolha um produto e compare o caminho do dinheiro antes e depois da virada. A altura de cada faixa acompanha o valor.</p>
      <Fluxo codigo={codigo} mudar={mudar} />
      <Secao titulo="Quatro ideias que explicam quase tudo">
        <ol className="ideias">
          {IDEIAS.map(([titulo, texto]) => <li key={titulo}><h4>{titulo}</h4><p>{texto}</p></li>)}
        </ol>
        <p><button type="button" className="elo" onClick={() => abrir({ visao: 'inicio', aba: 'passo-a-passo' })}>Ver a conta inteira, passo a passo</button></p>
      </Secao>
      <Secao titulo="Escolha por onde começar" intro="Cada frente tem produtos de exemplo, apuração, lançamentos, impactos e fontes.">
        <Portas abrir={abrir} />
      </Secao>
      <Secao titulo="Como ler cada número" intro="Todo número traz um selo. Contorno é lei ou fonte externa. Dourado é conta ou leitura nossa.">
        <LegendaAberta />
      </Secao>
    </>
  );
}
