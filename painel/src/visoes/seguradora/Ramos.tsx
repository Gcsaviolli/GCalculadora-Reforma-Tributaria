import { useRef, useState } from 'react';
import { LegendaPontos, LinhaPontos } from '../../componentes/graficos';
import { CampoLista, Destaques, Guia, Linha, Marcar, Origem, Segmento } from '../../componentes/ui';
import { CENARIOS, produto, type Cenario } from '../../comum/catalogos';
import { ANOS, aliquotaFinanceira } from '../../motor/regras';
import { comSinal, num, opcoesDeAno, plural, porMil } from '../../comum/formato';
import { carteira, compararRamo, type OpcoesRamo } from '../../comum/ramos';

const NOMES_ANO = opcoesDeAno(ANOS);
const cor = (d: number) => ({ '--c': d < 0 ? 'var(--melhora)' : 'var(--piora)' }) as React.CSSProperties;

function Ficha({ x, o }: { x: ReturnType<typeof compararRamo>; o: OpcoesRamo }) {
  const { ramo: r, hoje, novo } = x;
  return (
    <>
      <h3>{r.nome}</h3>
      <small>Ramo SUSEP {r.codigo}. R$ {num(r.premio_milhoes)} mi de prêmio por ano na GCS Seguradora, valor inventado. Tributo por R$ 1.000.</small>
      <p>{produto(r.codigo).contexto}.</p>
      <h4>Hoje: {porMil(hoje.total)}</h4>
      <dl>
        <Linha nome="IOF" valor={porMil(hoje.iof)} graus={['norma']} nota={`${num(r.iof, 2)}% do prêmio`} />
        <Linha nome="PIS e Cofins" valor={porMil(hoje.pis_cofins)} graus={['norma']} nota="4,65% do prêmio retido menos sinistro retido" />
        {o.corretor && <Linha nome="Tributos do corretor" valor={porMil(hoje.corretor)} graus={['estimativa']} nota="ISS de 5% e 3,65% sobre o restante" />}
      </dl>
      <h4>Em {o.ano}: {porMil(novo.total)}</h4>
      <dl>
        <Linha nome="Prêmio" valor={porMil(1)} graus={['norma']} nota="art. 223, I, a" />
        {novo.rendimento > 0 && <Linha nome="Rendimento das reservas" valor={`+ ${porMil(novo.rendimento)}`} graus={['estimativa']} nota="a lei inclui no art. 223, I, b, e o valor é nosso" />}
        {o.credito ? <Linha nome="Sinistros" valor="não deduz" graus={['norma']} nota="segurado com crédito, art. 223, II, a" /> : <Linha nome="Sinistros" valor={`− ${porMil(novo.sinistro)}`} graus={['norma']} nota="art. 223, II, a" />}
        <Linha nome="Comissões" valor={`− ${porMil(novo.comissao)}`} graus={['norma']} nota="art. 223, II, c" />
        <Linha nome="Margem tributada" valor={porMil(novo.base)} nota={novo.margem < 0 ? 'negativa: o saldo compensa meses seguintes, art. 301' : ''} total />
        <Linha nome={`IBS e CBS, ${num(aliquotaFinanceira(o.ano).total * 100, 2)}%`} valor={porMil(novo.tributo)} graus={['norma']} nota="art. 233" />
        {o.corretor && <Linha nome="Tributos do corretor" valor={porMil(novo.corretor)} graus={['estimativa']} nota="IBS, CBS e ISS sobre a comissão" />}
      </dl>
      {o.credito && <p><small>A empresa no regime regular recupera {porMil(novo.tributo)} como crédito (art. 223, § 1º). Os {porMil(hoje.total)} de hoje não voltam.</small></p>}
      <h4>O mesmo cálculo em cinco cenários</h4>
      <div className="cenarios">
        {(Object.keys(CENARIOS) as Cenario[]).map((j) => {
          const d = compararRamo(r, o, j).diferenca;
          return <span key={j} style={cor(d)}>{CENARIOS[j]}<br />{comSinal(d * 1000, (v) => num(v))}</span>;
        })}
      </div>
      {!o.credito && (
        <p><small>
          {r.sinal !== 'depende'
            ? 'O sinal é o mesmo em todos os cenários, com e sem reserva, com e sem corretor (teste para 2027).'
            : 'O sinal muda conforme o sinistro, a comissão, a reserva ou o corretor. Depende da carteira.'}
        </small></p>
      )}
    </>
  );
}

export function Ramos() {
  const [publico, setPublico] = useState<'pf' | 'pj'>('pf');
  const [anoTexto, setAno] = useState('2027');
  const [reserva, setReserva] = useState(true);
  const [corretor, setCorretor] = useState(false);
  const [codigo, setCodigo] = useState('1061');
  const ficha = useRef<HTMLElement>(null);
  const o: OpcoesRamo = { ano: Number(anoTexto), credito: publico === 'pj', reserva, corretor };
  const x = carteira(o);
  const escolhido = x.itens.find((i) => i.ramo.codigo === codigo) ?? x.itens[0];
  const teto = Math.max(...x.itens.flatMap((i) => [i.hoje.total, i.novo.total])) * 1.03;
  const ramos = (n: number) => plural(n, 'ramo', 'ramos');
  return (
    <>
      <h2>Quem paga menos e quem paga mais, ramo a ramo</h2>
      <p>Tributo em reais a cada R$ 1.000 de prêmio, com sinistro, comissão, resseguro e reserva inventados para cada ramo da GCS Seguradora. A regra é a da lei e os números não são de mercado. Toque num ramo para abrir a conta.</p>
      <Origem id="ramos" />
      <div className="controles">
        <Segmento titulo="Quem contrata" valor={publico} mudar={setPublico} opcoes={[['pf', 'Pessoa ou sem crédito'], ['pj', 'Empresa com crédito']]} />
        <CampoLista rotulo="Comparar a regra atual com" dica="Ano da regra nova." largo valor={anoTexto} mudar={setAno} opcoes={NOMES_ANO} />
        {!o.credito && <Marcar rotulo="Rendimento das reservas" valor={reserva} mudar={setReserva} />}
        <Marcar rotulo="Corretor fora do Simples" valor={corretor} mudar={setCorretor} />
      </div>
      <Guia id="ramos" />
      <Destaques
        itens={[
          { valor: ramos(x.menores), texto: `${o.credito ? 'com valor menor na apólice' : 'com tributo menor'} em ${o.ano}` },
          { valor: ramos(x.itens.length - x.menores), texto: `${o.credito ? 'com valor maior na apólice, recuperável' : 'com tributo maior'} em ${o.ano}` },
          { valor: `R$ ${num(x.hoje, 1)} mi para R$ ${num(x.novo, 1)} mi`, texto: o.credito ? 'por ano nesta carteira de exemplo, se todos tiverem crédito' : 'por ano nesta carteira de exemplo, se ninguém tiver crédito' },
        ]}
      />
      <div className="principal">
        <div>
          <LegendaPontos antes="Regra atual" melhor={`${o.ano}, menor`} pior={`${o.ano}, maior`} extra={o.credito ? 'O IBS e a CBS voltam como crédito para a empresa.' : undefined} />
          {x.itens.map((i) => (
            <LinhaPontos
              key={i.ramo.codigo}
              nome={i.ramo.nome}
              nota={!o.credito && i.ramo.sinal === 'depende' ? 'sinal incerto' : undefined}
              antes={(i.hoje.total / teto) * 100}
              depois={(i.novo.total / teto) * 100}
              valor={comSinal(i.diferenca, porMil)}
              melhora={i.diferenca < 0}
              ativo={i === escolhido}
              titulo={`${i.ramo.nome}: ${porMil(i.hoje.total)} hoje, ${porMil(i.novo.total)} em ${o.ano}`}
              aoEscolher={() => {
                setCodigo(i.ramo.codigo);
                if (innerWidth <= 900) ficha.current?.scrollIntoView({ block: 'start' });
              }}
            />
          ))}
        </div>
        <aside className="ficha" aria-label="Detalhe do produto escolhido" tabIndex={0} aria-live="polite" ref={ficha}><Ficha x={escolhido} o={o} /></aside>
      </div>
    </>
  );
}
