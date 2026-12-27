import { Texto } from '../../componentes/Balao';
import { Controle, Digitar, Escolher } from '../../componentes/controles';
import { Conta, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Normas } from '../../componentes/Normas';
import { Aviso, Bloco, BotaoCompartilhar, BotaoImprimir, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { normasDe } from '../../comum/catalogos';
import { useCenario, type Limites } from '../../comum/cenario';
import { noSimples, NOMES_REGIME } from '../../comum/comissao';
import { comSinal, pct, reais } from '../../comum/formato';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { etapasDoCorretor, produtosDoCorretor, vidaDoCorretor, type Produto } from '../../comum/vidas';
import { REGIMES, type Regime } from '../../motor/corretor';
import { aliquotaCorretagem } from '../../motor/regras';
import { Etapas, OndeEstou } from './Etapas';

const PRODUTOS = produtosDoCorretor();
const INICIO = { regime: REGIMES.indexOf('simples'), mes: 50_000, iss: 5, dentro: 0 };
const LIMITES: Limites<typeof INICIO> = { regime: [0, REGIMES.length - 1, 1], mes: [1, 1e7], iss: [2, 5], dentro: [0, 1, 1] };

/** O que muda em cada regime, e as regras que sustentam a frase. */
const LEITURA: Record<Regime, readonly [texto: string, regras: string[]]> = {
  pf: ['A pessoa física não paga PIS nem Cofins hoje. Desde março ela paga IBS e CBS como a empresa, com nota e, na leitura desta página, com qualquer receita. INSS e IR ficam fora desta conta.', ['corretor-pf-e-contribuinte', 'pessoa-fisica-hoje', 'aliquota-da-corretagem']],
  simples: ['IBS e CBS entram no lugar de PIS e Cofins dentro do DAS, e a guia fica do mesmo tamanho. O que muda é a nota, que passa a informar um crédito pequeno para o cliente empresa.', ['simples-aliquota', 'simples-nao-credita']],
  hibrido: ['IBS e CBS saem do DAS e vão destacados na nota. O cliente empresa ganha crédito cheio, e o DAS diminui.', ['simples-aliquota', 'aliquota-da-corretagem', 'janelas-do-hibrido']],
  presumido: ['Saem 3,65% de PIS e Cofins, que o corretor paga do próprio bolso. Entram 8,85% de IBS e CBS destacados na nota.', ['pis-cofins-presumido', 'aliquota-da-corretagem']],
  real: ['Saem 9,25% de PIS e Cofins. Entram 8,85% de IBS e CBS destacados na nota.', ['pis-cofins-real', 'aliquota-da-corretagem']],
};

/** O contrato do Seguro pelo lado de quem vendeu: nota por nota, quanto fica da comissão. */
export function Corretagem({ p, voltarALista, trocar, abrir }: { p: Produto; voltarALista: () => void; trocar: (id: string) => void; abrir: Abrir }) {
  const { valores: v, mudar, mudou, voltar } = useCenario('corretagem', { visao: 'contratos', aba: 'corretagem' }, INICIO, LIMITES);
  const regime = REGIMES[v.regime];
  const destaca = regime !== 'simples';
  const x = vidaDoCorretor(p, regime, v.mes, v.iss / 100, v.dentro ? 'dentro' : 'fora');
  const etapas = etapasDoCorretor(p);
  const creditaEsteSeguro = p.perfil === 'com_credito';
  const seguinte = PRODUTOS[(PRODUTOS.indexOf(p) + 1) % PRODUTOS.length];
  const [leitura, regrasDoRegime] = LEITURA[regime];
  const temEstorno = etapas.some((e) => e.movimentos.some(([c]) => c === 'estorno_comissao'));
  const variasNotas = x !== null && x.etapas.filter((e) => e.comissao !== 0).length > 1;
  const regras = ['uma-nota-por-negocio', ...regrasDoRegime, ...(destaca ? ['somado-ou-contido', 'iss-fora-da-base', 'iss-diminui'] : []), 'credito-de-quem-paga-comissao', ...(temEstorno ? ['estorno-de-comissao'] : []), 'exemplos-ficticios'];
  const onde = <OndeEstou todos="Todos os contratos" voltar={voltarALista} atual={p.id} opcoes={PRODUTOS} mudar={trocar} />;
  const painel = (
    <Painel titulo="O corretor" mudou={mudou} voltar={voltar} aoVivo={x ? [['Fica hoje', reais(x.fica_hoje)], ['Regra nova', reais(x.fica_novo)]] : []}>
      <div><Escolher titulo="Como recebe" className="de-um" valor={v.regime} opcoes={REGIMES.map((r, i) => [i, NOMES_REGIME[r]] as const)} mudar={(r) => mudar({ regime: r })} /></div>
      {destaca && <div><Escolher titulo="A companhia" valor={v.dentro} opcoes={[[0, 'Soma o tributo'], [1, 'Mantém o total']]} mudar={(dentro) => mudar({ dentro })} /></div>}
      {noSimples(regime) && <div><Digitar rotulo="Comissão de todos os contratos no mês" dica="Define a faixa do Simples." valor={v.mes} max={1e7} mudar={(mes) => mudar({ mes: Math.max(1, mes) })} /></div>}
      {!noSimples(regime) && <div><Controle rotulo="ISS da cidade" valor={v.iss} min={2} max={5} passo={0.5} formato={(n) => pct(n / 100, 1)} mudar={(iss) => mudar({ iss })} dica={<Ir para="geral/iss" abrir={abrir}>Procurar a alíquota da cidade</Ir>} /></div>}
    </Painel>
  );

  if (!x)
    return (
      <Pagina troca={onde} titulo="Essa receita não cabe no Simples" guia="O teto é de R$ 4,8 milhões por ano. Diminua a comissão do mês ou escolha outro regime.">
        <div className="mesa">{painel}</div>
      </Pagina>
    );
  const sinal = Math.abs(x.diferenca) < 0.005 ? 'o mesmo de hoje' : `${reais(Math.abs(x.diferenca))} a ${x.diferenca > 0 ? 'mais' : 'menos'}`;
  const titulo = `${p.nome}: ficam ${reais(x.fica_novo)} da comissão, ${sinal}`;
  return (
    <Pagina troca={onde} titulo={titulo} guia={`${p.quem}. ${p.para_o_corretor}`} acoes={<><BotaoImprimir /><BotaoCompartilhar titulo={titulo} /></>}>
      <Numeros
        itens={[
          { rotulo: 'Fica com o corretor', antes: x.fica_hoje, depois: x.fica_novo, formato: reais, tom: tomDe(x.diferenca, false), diferenca: comSinal(x.diferenca), nota: regime === 'pf' ? 'Antes de INSS, IR e custos.' : noSimples(regime) ? 'Depois do DAS, que já tem IR e INSS da empresa.' : 'Antes de IR, contribuição social e custos.' },
          { rotulo: 'A companhia paga', antes: x.comissao, depois: x.pago, formato: reais, tom: tomDe(x.pago - x.comissao), diferenca: comSinal(x.destaque), nota: v.dentro && destaca ? 'O mesmo total, com o tributo dentro.' : destaca ? 'A comissão e o tributo somado.' : 'O total das notas.' },
          creditaEsteSeguro
            ? { rotulo: 'O segurado credita', antes: 0, depois: x.credito_cliente, formato: reais, tom: 'bom', diferenca: 'Novo argumento', nota: 'A empresa segurada está no regime regular e recupera este valor, se aparecer na nota.' }
            : { rotulo: 'Vai para tributos', antes: x.hoje, depois: x.novo, formato: reais, tom: tomDe(x.novo - x.hoje), diferenca: comSinal(x.novo - x.hoje), nota: 'O segurado deste contrato não toma crédito.' },
        ]}
      />
      <div className="mesa">
        {painel}
        <Bloco titulo="O que muda no regime escolhido">
          <p>{leitura}</p>
          {destaca && <p>{v.dentro ? 'Com o total mantido, o tributo sai de dentro da comissão, e o corretor recebe menos.' : 'Com o tributo somado, IBS e CBS só passam pela conta do corretor.'} A lei não diz quem arca. É a conversa a ter com cada companhia.</p>}
          <Regras regras={[...regrasDoRegime, ...(destaca ? ['somado-ou-contido'] : [])]} />
        </Bloco>
        <Bloco titulo="A comissão, etapa por etapa">
          <Etapas
            medida="Fica"
            menorEMelhor={false}
            paradas={etapas.map((e, i) => {
              const c = x.etapas[i];
              return {
                quando: e.quando,
                titulo: e.titulo,
                hoje: c.acumulado_hoje,
                nova: c.acumulado_novo,
                children: (
                  <>
                    <p><Texto>{e.corretor!}</Texto></p>
                    {c.comissao !== 0 && (
                      <Tabela
                        empilha={false}
                        linhas={[
                          [c.comissao < 0 ? 'Comissão devolvida' : 'A companhia paga', c.comissao, c.pago],
                          ['Tributos', -c.hoje, -c.novo],
                          ['Fica com o corretor', c.fica_hoje, c.fica_novo],
                        ] as [string, number, number][]}
                        chave={([nome]) => nome}
                        total={([nome]) => nome === 'Fica com o corretor'}
                        colunas={[
                          { nome: 'Nesta etapa', valor: ([nome]) => nome },
                          { nome: 'Hoje', numero: true, valor: ([, hoje]) => reais(hoje) },
                          { nome: 'Regra nova', numero: true, valor: ([, , nova]) => reais(nova) },
                        ]}
                      />
                    )}
                    {destaca && c.comissao !== 0 && <p className="apoio">IBS e CBS de {pct(aliquotaCorretagem(e.ano), 2)} em {e.ano}: {reais(c.destaque)}, {v.dentro ? 'dentro do total' : 'somados à nota'}.</p>}
                  </>
                ),
              };
            })}
          />
        </Bloco>
        {variasNotas && (
          <Bloco titulo="O contrato inteiro">
            <div className="duas">
              <div>
                <h3>Pela regra de hoje</h3>
                <Conta linhas={[{ nome: 'Comissão', valor: reais(x.comissao), nota: temEstorno ? 'já sem o que foi devolvido' : undefined }, { nome: 'Tributos', valor: reais(-x.hoje) }, { nome: 'Fica com o corretor', valor: reais(x.fica_hoje), total: true }]} />
              </div>
              <div>
                <h3>Pela regra nova</h3>
                <Conta linhas={[{ nome: 'A companhia paga', valor: reais(x.pago), nota: destaca ? `com ${reais(x.destaque)} de IBS e CBS` : undefined }, { nome: 'Tributos', valor: reais(-x.novo) }, { nome: 'Fica com o corretor', valor: reais(x.fica_novo), total: true }]} />
              </div>
            </div>
          </Bloco>
        )}
        {temEstorno && <Aviso titulo="A nota da comissão devolvida"><p>O tributo acompanha a comissão que ficou, mas ainda falta um modelo próprio de documento para o ajuste. <BaseLegal regras={['estorno-de-comissao']} /></p></Aviso>}
        <Bloco titulo="De onde vem">
          <div className="leva-a"><BaseLegal regras={[...new Set(regras)]} /></div>
          <p className="apoio normas-do-contrato">Normas por trás deste contrato: <Normas ids={normasDe(regras).map((n) => n.id)} abrir={abrir} /></p>
        </Bloco>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: telaDoContrato('seguradora', p.id), nome: 'O lado da companhia', texto: 'O mesmo contrato, com prêmio, indenização e lançamentos.' },
          { para: 'autonomo/nota', texto: 'A nota deste negócio, campo por campo.' },
          { para: 'autonomo/quanto', texto: 'O mês inteiro, com INSS, IR e contador.' },
          { para: telaDoContrato('corretor', seguinte.id), nome: seguinte.nome, texto: seguinte.para_o_corretor! },
        ]}
      />
    </Pagina>
  );
}
