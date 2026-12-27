import { Par, tomDe } from '../../componentes/dados';
import { Bloco, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { listaDe, vendasPorTipo, type NaLista } from '../../comum/contratos';
import { reais } from '../../comum/formato';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { AVISO } from '../../comum/vidas';
import type { Frente } from '../../motor/vida';

const SEGUROS = listaDe('seguradora');
const RESSEGUROS = listaDe('resseguradora');
const VENDAS = vendasPorTipo();
const juntar = (nomes: string[]) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes.join(''));

function Lista({ frente, itens, teto, abrir }: { frente: Frente; itens: NaLista[]; teto: number; abrir: Abrir }) {
  return (
    <>
      <p className="regua-da-lista"><span aria-hidden="true">Contrato</span><span>Tributo por R$&nbsp;100 de prêmio, hoje e na regra nova</span></p>
      <ul className="lista-de-contratos">
        {itens.map(({ p, hoje, nova }) => (
          <li key={p.id}>
            <Ir para={telaDoContrato(frente, p.id)} abrir={abrir}>
              <span className="nome"><b>{p.nome}</b><small>{p.quem}</small></span>
              <Par antes={hoje} depois={nova} teto={teto} tom={tomDe(nova - hoje)} />
              <span className="vai"><span><span className="do-celular">Hoje </span>{reais(hoje)}</span><b><span className="do-celular">Nova </span>{reais(nova)}</b></span>
            </Ir>
          </li>
        ))}
      </ul>
    </>
  );
}

const tetoDe = (l: NaLista[]) => Math.max(...l.flatMap((x) => [x.hoje, x.nova]));

export function Seguros({ abrir }: { abrir: Abrir }) {
  const porDiferenca = [...SEGUROS].sort((a, b) => a.nova - a.hoje - (b.nova - b.hoje));
  const cai = porDiferenca.filter((l) => l.x.diferenca < 0);
  const sobe = porDiferenca.filter((l) => l.x.diferenca >= 0).reverse();
  const recuperam = sobe.filter((l) => l.x.credito_do_cliente > 0).map((l) => l.p.nome.toLowerCase());
  const teto = tetoDe(SEGUROS);
  return (
    <Pagina titulo={`Em ${cai.length} de ${SEGUROS.length} seguros, o contrato paga menos tributo`} guia="Cada contrato vai da proposta ao último pagamento, pela regra de hoje e pela nova. Abra um deles para ver etapa por etapa, com os lançamentos, e troque os valores pelos seus.">
      <Bloco titulo={`O tributo cai em ${cai.length}`} intro="Acaba o IOF de 7,38%, ou a indenização foi maior que o prêmio. Nesse último caso, o valor fica negativo e reduz o tributo dos outros contratos."><Lista frente="seguradora" itens={cai} teto={teto} abrir={abrir} /></Bloco>
      <Bloco titulo={`O tributo sobe em ${sobe.length}`} intro={`Hoje o IOF é baixo ou zero, ou o resseguro leva o risco e deixa de reduzir a base. Em ${juntar(recuperam)}, a empresa segurada recupera o tributo como crédito.`}><Lista frente="seguradora" itens={sobe} teto={teto} abrir={abrir} /></Bloco>
      <p className="apoio ao-fim">{AVISO}</p>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'contratos/creditos', texto: 'Gasto por gasto, o que abate a base e o que vira crédito.' },
          { para: 'executivo/impacto/seguradora', nome: 'A companhia inteira', texto: 'O efeito da carteira toda em tributo, lucro, preço e caixa.' },
          { para: 'contratos/calcular/seguradora', nome: 'Calcular um mês', texto: 'A apuração do mês com os seus números.' },
        ]}
      />
    </Pagina>
  );
}

export function Resseguros({ abrir }: { abrir: Abrir }) {
  const local = RESSEGUROS.filter((l) => l.p.perfil === 'local');
  const fora = RESSEGUROS.filter((l) => l.p.perfil !== 'local');
  const teto = tetoDe(RESSEGUROS);
  return (
    <Pagina titulo="No resseguro, o prêmio fica sem tributo e as compras viram crédito" guia="A alíquota é zero em qualquer tipo de resseguradora. A diferença está nas compras: só a local, com sede no Brasil, aparece aqui tomando crédito.">
      <Bloco titulo="Resseguradora local" intro="PIS e Cofins acabam. O tributo que veio nas compras volta como crédito, por isso o valor novo é negativo."><Lista frente="resseguradora" itens={local} teto={teto} abrir={abrir} /></Bloco>
      <Bloco titulo="Admitida ou eventual" intro="O prêmio também fica com alíquota zero, sem crédito das compras nesta conta. Hoje, a admitida que fecha contratos aqui paga PIS e Cofins como a local. Nas outras, quem paga é a cedente, na importação."><Lista frente="resseguradora" itens={fora} teto={teto} abrir={abrir} /></Bloco>
      <p className="apoio ao-fim">{AVISO}</p>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'executivo/impacto/resseguradora', nome: 'Um mês da resseguradora', texto: 'O efeito em tributo, resultado e caixa, com as suas hipóteses.' },
          { para: 'colaborador/resseguradora', nome: 'O que cada área precisa fazer', texto: 'Contas, compras e pedido de ressarcimento.' },
          { para: 'contratos/calcular/resseguradora', nome: 'Calcular um mês', texto: 'O crédito das compras com os seus números.' },
        ]}
      />
    </Pagina>
  );
}

const TIPOS_DE_VENDA = [
  ['uma', 'A comissão entra uma vez e fica', 'O caso mais comum: uma nota na venda. A indenização paga ao cliente não mexe nela.'],
  ['volta', 'Uma parte da comissão volta', 'O seguro acaba antes ou diminui, e o corretor devolve a parte dele. O tributo acompanha a comissão que ficou.'],
  ['repete', 'A comissão vem em mais de uma nota', 'Cada parcela ou endosso pede outra nota, com a alíquota do ano em que ela sai.'],
] as const;

export function Vendas({ abrir }: { abrir: Abrir }) {
  return (
    <Pagina titulo="A comissão de cada contrato, da venda ao fim" guia="São os contratos do Seguro, vistos por quem vendeu. Abra o mais parecido com o seu e escolha o regime, o ISS e quem paga o tributo.">
      {TIPOS_DE_VENDA.map(([id, titulo, intro]) => (
        <Bloco key={id} titulo={titulo} intro={intro}>
          <ul className="lista-de-contratos de-venda">
            {VENDAS[id].map(({ p, comissao }) => (
              <li key={p.id}>
                <Ir para={telaDoContrato('corretor', p.id)} abrir={abrir}>
                  <span className="nome"><b>{p.nome}</b><small>{p.para_o_corretor}</small></span>
                  <span className="vai"><b>{reais(comissao)}</b><small>de comissão</small></span>
                </Ir>
              </li>
            ))}
          </ul>
        </Bloco>
      ))}
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/quanto', texto: 'O mês inteiro: tributos, INSS, contador e o que fica.' },
          { para: 'autonomo/nota', texto: 'Os campos da nota de cada negócio, preenchidos.' },
          { para: 'executivo/impacto/corretora', nome: 'A corretora inteira', texto: 'Regime, comissão e repasse do tributo, ano a ano.' },
        ]}
      />
    </Pagina>
  );
}
