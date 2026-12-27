import type { ReactNode } from 'react';
import { Controle, Escolher } from '../../componentes/controles';
import { Dif, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Aviso, Bloco, BotaoCompartilhar, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { useCenario } from '../../comum/cenario';
import { NOMES_REGIME } from '../../comum/comissao';
import { CORRETORA, corretoraCom, LIMITES_CORRETORA, mesDaCorretora, REGIMES_DA_CORRETORA } from '../../comum/executivo';
import { pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { aliquotaCorretagem, ANOS, fracaoIss } from '../../motor/regras';
import { Painel } from '../../componentes/Painel';

const inteiro = (x: number) => reais(x, 0);

export function ImpactoCorretora({ troca, abrir }: { troca: ReactNode; abrir: Abrir }) {
  const { valores: c, mudar, mudou, voltar } = useCenario('corretora', { visao: 'executivo', aba: 'impacto' }, CORRETORA, LIMITES_CORRETORA);
  const { regime, hoje, nova } = corretoraCom(c);
  const painel = (
    <Painel mudou={mudou} voltar={voltar} aoVivo={hoje && nova ? [['Hoje', inteiro(hoje.liquido)], ['Regra nova', inteiro(nova.liquido)]] : []}>
      <div><Controle rotulo="Comissão do mês" valor={c.comissao} min={5000} max={400_000} passo={5000} formato={inteiro} mudar={(comissao) => mudar({ comissao })} dica={`${inteiro(c.comissao * 12)} por ano.`} /></div>
      <div><Escolher titulo="Regime da corretora" valor={c.regime} opcoes={REGIMES_DA_CORRETORA.map(([, nome], i) => [i, nome] as const)} mudar={(r) => mudar({ regime: r })} /></div>
      <div><Escolher titulo="A companhia" valor={c.dentro} opcoes={[[0, 'Soma o tributo'], [1, 'Mantém o total']]} mudar={(dentro) => mudar({ dentro })} /></div>
      <div>
        <Controle rotulo="ISS do município" valor={c.iss} min={2} max={5} passo={0.5} formato={(v) => pct(v / 100, 1)} mudar={(iss) => mudar({ iss })} dica="Só conta fora do Simples." />
        <Controle rotulo="Compras com nota" valor={c.compras} max={50_000} passo={500} formato={inteiro} mudar={(compras) => mudar({ compras })} dica="Sistema, aluguel e publicidade do mês. Só dão crédito fora do DAS." />
      </div>
    </Painel>
  );
  if (!hoje || !nova)
    return (
      <Pagina troca={troca} titulo="Essa receita não cabe no Simples" guia="O teto é de R$ 4,8 milhões por ano. Diminua a comissão ou escolha outro regime.">
        <div className="mesa">{painel}</div>
      </Pagina>
    );
  const muda = nova.liquido - hoje.liquido;
  const titulo = Math.abs(muda) < 0.01 ? 'A comissão líquida fica igual' : `${muda > 0 ? 'Sobram' : 'Faltam'} ${inteiro(Math.abs(muda))} por mês na corretora`;
  const regimes = REGIMES_DA_CORRETORA.map(([id, nome]) => {
    const h = mesDaCorretora(c, id === 'hibrido' ? 'simples' : id, 2026);
    return { id, nome, h, fora: mesDaCorretora(c, id, 2027, 'fora'), dentro: mesDaCorretora(c, id, 2027, 'dentro') };
  });
  const anos = ANOS.map((ano) => ({ ano, x: mesDaCorretora(c, regime, ano)! }));
  return (
    <Pagina
      troca={troca}
      titulo={titulo}
      guia={`Conta de um mês, no regime ${NOMES_REGIME[regime]}, ${regime === 'simples' ? 'sem tributo somado à nota' : c.dentro ? 'com a companhia mantendo o total que paga hoje' : 'com a companhia somando o tributo à comissão'}. Mude o regime e a comissão para ver o seu caso.`}
      acoes={<><Ir para="executivo/resumo/corretora" abrir={abrir} className="botao">Levar para a reunião</Ir><BotaoCompartilhar titulo="Impacto da reforma na corretora" /></>}
    >
      <Numeros
        className="do-topo"
        itens={[
          { rotulo: 'Fica na corretora', antes: hoje.liquido, depois: nova.liquido, formato: inteiro, tom: tomDe(muda, false), nota: 'Comissão menos ISS, DAS, PIS e Cofins ou IBS e CBS. Antes de IR, salários e custos.' },
          { rotulo: 'A companhia paga', antes: hoje.total_pago, depois: nova.total_pago, formato: inteiro, tom: tomDe(nova.total_pago - hoje.total_pago), nota: 'Total da nota da comissão.' },
          { rotulo: 'O cliente empresa credita', antes: 0, depois: nova.credito_cliente, formato: inteiro, tom: tomDe(nova.credito_cliente, false), diferenca: 'Novo argumento', nota: 'Só quem está no regime regular e aparece na nota.' },
        ]}
      />
      <div className="mesa">
        {painel}
        <Bloco titulo="Quem paga o tributo muda tudo" intro="O que fica na corretora em cada regime, conforme a companhia some o tributo ou mantenha o total de hoje.">
          <Tabela
            linhas={regimes}
            chave={(l) => l.id}
            total={(l) => l.id === regime}
            colunas={[
              { nome: 'Regime', valor: (l) => l.nome },
              { nome: 'Fica hoje', numero: true, valor: (l) => (l.h ? inteiro(l.h.liquido) : 'não cabe') },
              { nome: 'Tributo somado', numero: true, valor: (l) => (l.h && l.fora ? <>{inteiro(l.fora.liquido)} <Dif valor={l.fora.liquido - l.h.liquido} tom={tomDe(l.fora.liquido - l.h.liquido, false)}>{inteiro(Math.abs(l.fora.liquido - l.h.liquido))}</Dif></> : 'não cabe') },
              { nome: 'Total mantido', numero: true, valor: (l) => (l.h && l.dentro ? <>{inteiro(l.dentro.liquido)} <Dif valor={l.dentro.liquido - l.h.liquido} tom={tomDe(l.dentro.liquido - l.h.liquido, false)}>{inteiro(Math.abs(l.dentro.liquido - l.h.liquido))}</Dif></> : 'não cabe') },
            ]}
          />
          <Aviso>
            <p>Compare cada regime com ele mesmo. O DAS já inclui IR e parte do INSS, e os outros não. A comparação completa entre regimes está em <Ir para="autonomo/regime" abrir={abrir}>Pessoa física ou empresa</Ir>.</p>
          </Aviso>
          <Regras regras={['somado-ou-contido', 'aliquota-da-corretagem', 'simples-nao-credita', 'pis-cofins-presumido', 'janelas-do-hibrido']} />
        </Bloco>
        {regime !== 'simples' && <Bloco titulo="Ano a ano até 2033" intro="O ISS diminui de 2029 a 2032 e acaba em 2033. No mesmo período, a alíquota da corretagem sobe até alcançar a do seguro.">
          <Tabela
            empilha={false}
            linhas={anos}
            chave={(l) => String(l.ano)}
            colunas={[
              { nome: 'Ano', valor: (l) => l.ano },
              { nome: 'IBS e CBS', numero: true, valor: (l) => pct(aliquotaCorretagem(l.ano), 2) },
              { nome: 'ISS', numero: true, valor: (l) => pct((c.iss / 100) * fracaoIss(l.ano), 1) },
              { nome: 'Fica na corretora', numero: true, valor: (l) => <b>{inteiro(l.x.liquido)}</b> },
            ]}
          />
          <Regras regras={['iss-diminui', 'aliquota-da-corretagem']} />
        </Bloco>}
        <Aviso titulo="O que esta conta deixa de fora">
          <p>IR e INSS da empresa e dos sócios, salários e repasses a prepostos. As compras contam todas como do regime regular, que dá crédito cheio.</p>
        </Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'executivo/decisoes/corretora', texto: 'Regime, tributo da comissão, notas, clientes empresa e prepostos.' },
          { para: 'colaborador/corretora', nome: 'O que cada área precisa fazer', texto: 'Emissão, financeiro, comercial e gestão.' },
          { para: 'geral/iss', texto: 'A alíquota da corretagem em cada município.' },
        ]}
      />
    </Pagina>
  );
}
