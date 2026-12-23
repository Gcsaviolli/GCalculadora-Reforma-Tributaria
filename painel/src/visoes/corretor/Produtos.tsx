import { useRef, useState } from 'react';
import { Diario, LegendaPontos, LinhaPontos } from '../../componentes/graficos';
import { CampoLista, DeOndeVem, Guia, Linha, Origem, Secao, Segmento } from '../../componentes/ui';
import type { Regime } from '../../motor/corretor';
import { comissaoDaApolice, FAMILIAS, produto, RAMOS, ramo } from '../../comum/catalogos';
import { NOMES_REGIME, type Cenario } from '../../comum/comissao';
import { escalarDiario } from '../../comum/contabil';
import contas from '@regras/contas.json';
import { menos, pct, reais } from '../../comum/formato';

const comissaoDo = (codigo: string) => ramo(codigo).cenarios.base[1];
const FUNDAMENTOS_REGIME: Record<Regime, string[]> = {
  simples: ['simples-aliquota', 'credito-de-quem-paga-comissao'],
  pf: ['pessoa-fisica-hoje', 'nanoempreendedor', 'aliquota-da-corretagem'],
  hibrido: ['simples-aliquota', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido', 'credito-de-quem-paga-comissao'],
  presumido: ['pis-cofins-presumido', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido', 'credito-de-quem-paga-comissao'],
  real: ['pis-cofins-real', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido', 'credito-de-quem-paga-comissao'],
};

export function Produtos({ c }: { c: Cenario }) {
  const [familia, setFamilia] = useState('todas');
  const [regra, setRegra] = useState<'hoje' | 'novo'>('novo');
  const [escolhido, setEscolhido] = useState('0531');
  const ficha = useRef<HTMLElement>(null);
  const antes = c.hoje.liquido / c.comissao;
  const depois = c.novo.liquido / c.comissao;
  const lista = RAMOS.filter((r) => familia === 'todas' || r.familia === familia).sort((a, b) => comissaoDo(b.codigo) - comissaoDo(a.codigo));
  const teto = comissaoDo(lista[0].codigo) * 1.02;
  const r = ramo(lista.some((x) => x.codigo === escolhido) ? escolhido : lista[0].codigo);
  const premio = produto(r.codigo).premio;
  const comissao = comissaoDaApolice(r.codigo);
  // O mês do topo vira proporção e vale para a comissão deste ramo.
  const parte = (v: number) => (v / c.comissao) * comissao;
  return (
    <>
      <h2>Quanto cada seguro deixa na sua mão</h2>
      <p>Comissão por R$ 1.000 de prêmio, já sem os tributos do regime escolhido. São 41 produtos, cada um com uma apólice de exemplo. Os percentuais de comissão foram inventados. Compare com os do seu extrato.</p>
      <Origem id="corretor-produtos" />
      <div className="controles">
        <CampoLista rotulo="Tipo de seguro" dica="Filtra a lista abaixo." largo valor={familia} mudar={setFamilia} opcoes={[['todas', 'Todos os 41 produtos'], ...FAMILIAS.map((x) => [x, x] as const)]} />
      </div>
      <Guia id="corretor-produtos" />
      <div className="principal">
        <div>
          <LegendaPontos antes="Hoje" melhor="2027, você fica com mais ou igual" pior="2027, você fica com menos" />
          {lista.map((x) => {
            const q = comissaoDo(x.codigo);
            return (
              <LinhaPontos
                key={x.codigo}
                nome={x.nome}
                nota={`comissão de ${pct(q)}`}
                antes={((q * antes) / teto) * 100}
                depois={((q * depois) / teto) * 100}
                valor={reais(q * depois * 1000)}
                melhora={depois - antes > -1e-6}
                ativo={x.codigo === r.codigo}
                aoEscolher={() => {
                  setEscolhido(x.codigo);
                  if (innerWidth <= 900) ficha.current?.scrollIntoView({ block: 'start' });
                }}
              />
            );
          })}
        </div>
        <aside className="ficha" aria-label="Detalhe do produto escolhido" tabIndex={0} aria-live="polite" ref={ficha}>
          <h3>{r.nome}</h3>
          <p>{produto(r.codigo).contexto}.</p>
          <small>Apólice de exemplo com prêmio de {reais(premio)}. {NOMES_REGIME[c.regime]}.</small>
          <h4>Hoje</h4>
          <dl>
            <Linha nome={`Comissão, ${pct(comissaoDo(r.codigo))}`} valor={reais(comissao)} graus={['exemplo']} nota="percentual inventado" />
            <Linha nome="Tributos" valor={menos(comissao - parte(c.hoje.liquido))} />
            <Linha nome="Fica com você" valor={reais(parte(c.hoje.liquido))} total />
          </dl>
          <h4>De março em diante</h4>
          <dl>
            <Linha nome="Companhia paga" valor={reais(parte(c.novo.total_pago))} nota={c.novo.destaque ? 'com IBS e CBS destacados' : ''} />
            <Linha nome="Tributos" valor={menos(parte(c.novo.total_pago - c.novo.liquido))} />
            <Linha nome="Fica com você" valor={reais(parte(c.novo.liquido))} total />
            <Linha nome="Crédito informado na nota" valor={reais(parte(c.novo.credito_cliente))} nota={r.publico === 'pj' ? 'o segurado é empresa e pode valorizar' : 'o segurado é pessoa e não usa'} />
          </dl>
          <p><small>{c.novo.destaque ? '' : 'Neste caso não há tributo destacado à parte. '}Se a comissão deste ramo não muda, a diferença vem só do tributo.</small></p>
        </aside>
      </div>
      {c.regime !== 'pf' && (
        <Secao titulo={`Os lançamentos da comissão, ${r.nome.toLowerCase()}`} intro={`A mesma apólice, com comissão de ${reais(comissao)}, na proporção do mês informado no topo.`}>
          <div className="controles"><Segmento titulo="Regra" valor={regra} mudar={setRegra} opcoes={[['hoje', 'Até fevereiro de 2027'], ['novo', 'De março em diante']]} /></div>
          <Diario itens={escalarDiario(c[regra].lancamentos, comissao / c.comissao)} conta={(k) => contas.corretor[k as keyof typeof contas.corretor]} />
        </Secao>
      )}
      <DeOndeVem ids={['indices-dos-ramos', ...FUNDAMENTOS_REGIME[c.regime]]} />
    </>
  );
}
