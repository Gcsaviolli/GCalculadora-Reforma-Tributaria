import { useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { Escolha } from '../../componentes/Escolha';
import { AntesDepois } from '../../componentes/graficos';
import { Percurso } from '../../componentes/Percurso';
import { Normas } from '../../componentes/Normas';
import { CampoNumero, DeOndeVem, Destaques, Segmento, useNumero } from '../../componentes/ui';
import { noSimples } from '../../comum/comissao';
import { normasDe } from '../../comum/catalogos';
import { comSinal, pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { AVISO, escolher, etapasDoCorretor, produtosDe, produtosDoCorretor, vidaDoCorretor, type Produto } from '../../comum/vidas';
import type { Regime } from '../../motor/corretor';
import { aliquotaCorretagem } from '../../motor/regras';

const RECEITA = 50_000;
const PRODUTOS = produtosDoCorretor();
const DE_SEGURO = new Set(produtosDe('seguradora').map((p) => p.id));
const REGIMES: [Exclude<Regime, 'pf'>, string][] = [['simples', 'Simples'], ['hibrido', 'Simples híbrido'], ['presumido', 'Lucro presumido'], ['real', 'Lucro real']];
const LEITURA: Record<(typeof REGIMES)[number][0], string> = {
  simples: 'No Simples, IBS e CBS ocupam o lugar de PIS e Cofins dentro da guia. O valor pago fica igual. O que muda é o crédito informado na nota.',
  hibrido: 'No híbrido, IBS e CBS saem da guia e vão somados à nota. O cliente empresa ganha crédito cheio.',
  presumido: 'Saem PIS e Cofins de 3,65%, que o corretor paga do próprio bolso. Entram IBS e CBS somados à nota, quando a companhia aceita pagar por fora.',
  real: 'Saem PIS e Cofins de 9,25%. Entram IBS e CBS somados à nota, quando a companhia aceita pagar por fora.',
};
const REGRAS: Record<(typeof REGIMES)[number][0], string[]> = {
  simples: ['simples-aliquota'],
  hibrido: ['simples-aliquota', 'aliquota-da-corretagem', 'somado-ou-contido'],
  presumido: ['pis-cofins-presumido', 'aliquota-da-corretagem', 'somado-ou-contido'],
  real: ['pis-cofins-real', 'aliquota-da-corretagem', 'somado-ou-contido'],
};

/** O mesmo contrato das visões Seguradora e Previdência, pelo lado de quem vendeu. */
export function VidaDoCorretor({ item, mudar, abrir }: { item?: string; mudar: (id: string) => void; abrir: Abrir }) {
  const [regime, setRegime] = useState<(typeof REGIMES)[number][0]>('presumido');
  const mensal = useNumero(RECEITA);
  const iss = useNumero(5, { max: 5 });
  const p = escolher(PRODUTOS, item);
  const etapas = etapasDoCorretor(p);
  const calcular = (q: Produto) => vidaDoCorretor(q, regime, mensal.valor || RECEITA, iss.valor / 100);
  const x = calcular(p);
  const regras = ['uma-nota-por-negocio', ...REGRAS[regime], 'iss-fora-da-base', 'credito-de-quem-paga-comissao', ...(etapas.some((e) => e.movimentos.some(([c]) => c === 'estorno_comissao')) ? ['estorno-de-comissao'] : [])];
  return (
    <>
      <h2>A comissão de cada contrato, da venda ao encerramento</h2>
      <p>São os mesmos contratos das outras visões, pelo lado de quem vendeu. O valor é o que fica com o corretor, de hoje para a regra nova. {AVISO}</p>
      <div className="controles">
        <Segmento titulo="Regime do corretor" dica="Pessoa física está em Calcular um mês." ajuda={['corretor', 'Regime tributário']} quebra valor={regime} mudar={setRegime} opcoes={REGIMES} />
        <CampoNumero rotulo="Comissão por mês (R$)" dica="Todos os contratos juntos. Define a faixa do Simples." ajuda={['corretor', 'Comissão por mês']} campo={mensal} min={1} />
        {!noSimples(regime) && <CampoNumero rotulo="Alíquota de ISS (%)" dica="De 2% a 5%." ajuda={['corretor', 'Alíquota de ISS (%)']} campo={iss} max={5} />}
      </div>
      {!x ? <p className="erro">Com essa comissão por mês a corretora passa do limite do Simples, de R$ 4,8 milhões por ano. Escolha outro regime ou diminua o valor.</p> : <>
      <Escolha titulo="Contratos" produtos={PRODUTOS} atual={p.id} alvo="historia-corretor" mudar={mudar} resumo={(q) => { const v = calcular(q)!; return { hoje: v.fica_hoje, nova: v.fica_novo, piora: v.diferenca < 0 }; }} />
      <article className="historia" id="historia-corretor">
        <div className="historia-topo">
          <div>
            <p className="apoio">{p.familia}.</p>
            <h2>{p.nome}</h2>
            <p className="quem">{p.quem}.</p>
            <p><Texto>{LEITURA[regime]}</Texto></p>
          </div>
          <div className="resposta">
            <AntesDepois itens={[{ nome: 'Fica com o corretor', antes: x.fica_hoje, depois: x.fica_novo, piora: x.diferenca < 0 }]} nota={`De ${reais(x.comissao)} de comissão no contrato inteiro.`} />
          </div>
        </div>
        <Destaques
          itens={[
            { valor: x.diferenca ? comSinal(x.diferenca) : 'Sem mudança', texto: 'para o corretor no contrato inteiro', grau: 'exemplo' },
            x.destaque > 0 && { valor: reais(x.destaque), texto: 'de IBS e CBS somados às notas, que só passam pela conta dele' },
            { valor: reais(x.credito_cliente), texto: 'é o crédito que as notas informam, para quem puder usar' },
          ]}
        />
        <Percurso
          key={p.id}
          texto="Fica com o corretor"
          paradas={etapas.map((e, i) => {
            const c = x.etapas[i];
            return {
              quando: e.quando,
              titulo: e.titulo,
              hoje: c.acumulado_hoje,
              nova: c.acumulado_novo,
              conteudo: (
                <>
                  <p><Texto>{e.corretor!}</Texto></p>
                  {c.comissao !== 0 && (
                    <dl className="comissao">
                      <div><dt>{c.comissao < 0 ? 'Comissão devolvida' : 'Comissão'}</dt><dd>{reais(c.comissao)}</dd></div>
                      <div><dt>Tributos pela regra de hoje</dt><dd>{reais(c.hoje)}</dd></div>
                      <div><dt>Tributos pela regra nova{c.destaque !== 0 && <small>{reais(c.destaque)} vêm somados à nota</small>}</dt><dd>{reais(c.novo)}</dd></div>
                      <div className="total"><dt>Fica com o corretor</dt><dd>{reais(c.fica_hoje)} para {reais(c.fica_novo)}</dd></div>
                    </dl>
                  )}
                  {regime !== 'simples' && <p className="apoio">Alíquota de IBS e CBS nesta etapa: {pct(aliquotaCorretagem(e.ano), 2)}.</p>}
                </>
              ),
            };
          })}
          resultado={
            <>
              <h3>O contrato inteiro</h3>
              <dl className="comissao">
                <div><dt>Comissão, já sem o que foi devolvido</dt><dd>{reais(x.comissao)}</dd></div>
                <div><dt>Tributos pela regra de hoje</dt><dd>{reais(x.hoje)}</dd></div>
                <div><dt>Tributos pela regra nova{x.destaque !== 0 && <small>{reais(x.destaque)} vêm somados às notas</small>}</dt><dd>{reais(x.novo)}</dd></div>
                <div className="total"><dt>Fica com o corretor</dt><dd>{reais(x.fica_hoje)} para {reais(x.fica_novo)}</dd></div>
              </dl>
            </>
          }
        />
        <p className="portas">
          <button type="button" className="elo" onClick={() => abrir({ visao: DE_SEGURO.has(p.id) ? 'seguradora' : 'previdencia', aba: 'vida', item: p.id })}>Ver o lado da {DE_SEGURO.has(p.id) ? 'companhia' : 'entidade'} neste contrato</button>
          <button type="button" className="elo" onClick={() => abrir({ visao: 'corretor', aba: 'nota' })}>Ver a nota preenchida</button>
        </p>
        <p className="apoio">Sustentam esta história: <Normas ids={normasDe(regras).map((n) => n.id)} abrir={abrir} /></p>
        <DeOndeVem ids={[...regras, 'exemplos-ficticios']} />
      </article>
      </>}
    </>
  );
}
