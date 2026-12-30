import tempo from '@regras/linha_do_tempo.json';
import { Curva } from '../../componentes/Curva';
import { Tabela } from '../../componentes/dados';
import { Bloco, BotaoAgenda, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal } from '../../componentes/Regras';
import { Fontes, Selo } from '../../componentes/Selos';
import type { Grau } from '../../comum/catalogos';
import { num, pct, taxa } from '../../comum/formato';
import { agendaDasDatas } from '../../comum/noticias';
import type { Abrir } from '../../comum/rotas';
import { aliquotaCorretagem, aliquotaFinanceira, ANOS, fracaoIss } from '../../motor/regras';

type Evento = (typeof tempo.eventos)[number];
const LINHAS = ANOS.map((ano) => ({ ano, seguro: aliquotaFinanceira(ano).total, corretagem: aliquotaCorretagem(ano), iss: fracaoIss(ano) }));
const DE_2027 = aliquotaFinanceira(2027);
const emPontos = (x: number) => Math.round(x * 10_000) / 100;
const doAno = (ano: number) => tempo.eventos.filter((e) => e.ano === ano);

const Eventos = ({ itens }: { itens: Evento[] }) => (
  <ol className="tempo">
    {itens.map((e) => (
      <li key={e.titulo}>
        <time>{e.quando}</time>
        <div>
          <h3>{e.titulo}</h3>
          <p>{e.texto}</p>
          <p className="ficha"><span><Selo grau={e.grau as Grau} /></span><span>Fonte: <Fontes fontes={e.fontes} /></span></p>
        </div>
      </li>
    ))}
  </ol>
);

/** O caminho até 2033: as alíquotas que a lei já fixou e o que acontece em cada ano. */
export function Calendario({ abrir }: { abrir: Abrir }) {
  return (
    <Pagina
      titulo="O caminho até 2033 já está escrito"
      guia="A lei fixou a soma de IBS e CBS do seguro em cada ano. Ela sobe devagar. Na corretagem sobe mais, porque ocupa o lugar do ISS, que vai acabando."
      acoes={<><BotaoAgenda arquivo="reforma-no-seguro" prazos={agendaDasDatas()} leve={false} /><BotaoImprimir /><BotaoCompartilhar titulo="Reforma no seguro, ano a ano até 2033" /></>}
    >
      <Bloco titulo="A alíquota de cada ano">
        <div className="duas curva-e-tabela">
          <Curva
            titulo="Soma de IBS e CBS, em %"
            xs={[...ANOS]}
            series={[{ nome: 'Seguro', cor: 'nova', valores: LINHAS.map((l) => emPontos(l.seguro)) }, { nome: 'Corretagem', cor: 'texto', lado: 'baixo', valores: LINHAS.map((l) => emPontos(l.corretagem)) }]}
            nomesNo="comeco"
            pontos
            formatoX={String}
            formatoY={(y) => `${num(y, y % 1 ? 2 : 0)}%`}
            passoX={1}
            passoY={1}
          />
          <Tabela
            empilha={false}
            linhas={LINHAS}
            chave={(l) => String(l.ano)}
            colunas={[
              { nome: 'Ano', valor: (l) => l.ano },
              { nome: 'Seguro', valor: (l) => pct(l.seguro, 2), numero: true },
              { nome: 'Corretagem', valor: (l) => pct(l.corretagem, 2), numero: true },
              { nome: 'ISS que resta', valor: (l) => (l.iss ? pct(l.iss, 0) : 'Acabou'), numero: true },
            ]}
          />
        </div>
        <p className="apoio">Em 2027 a cobrança começa em março. A divisão entre CBS e IBS sai por ato, ano a ano. A de 2027 é de {taxa(DE_2027.cbs!, 3)} e {taxa(DE_2027.ibs!, 3)} no seguro, e de {taxa(DE_2027.cbs_com_iss!, 3)} e {taxa(DE_2027.ibs_com_iss!, 3)} na corretagem. <BaseLegal regras={['aliquota-do-seguro', 'aliquota-da-corretagem', 'iss-diminui', 'divisao-ate-2028', 'divisao-de-2028']} /></p>
      </Bloco>
      <Bloco titulo="2027, prazo por prazo" intro="É o ano com mais datas. As que vencem até março pedem ação agora."><Eventos itens={doAno(2027)} /></Bloco>
      <Bloco titulo="De 2028 a 2033"><Eventos itens={ANOS.filter((a) => a > 2027).flatMap(doAno)} /></Bloco>
      <Bloco titulo="Como se chegou aqui">
        <Dobra titulo="O que aconteceu em 2026" nota="Alíquotas, regulamento e adiamento"><Eventos itens={doAno(2026)} /></Dobra>
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'colaborador/seguradora', nome: 'Os prazos da sua área', texto: 'Tarefas com data, por área, para pôr na agenda.' },
          { para: 'geral/resumo', texto: 'Entenda por que a base muda mais do que a alíquota.' },
          { para: 'geral/iss', texto: 'Quanto a sua cidade cobra hoje na corretagem.' },
        ]}
      />
    </Pagina>
  );
}
