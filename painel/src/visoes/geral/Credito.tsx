import { useEffect, useState } from 'react';
import { Digitar, Escolher } from '../../componentes/controles';
import { Conta } from '../../componentes/dados';
import { Bloco, BotaoCompartilhar, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { useCenario, type Limites } from '../../comum/cenario';
import { CONDICOES, contratoPara, creditoDaCompra, FATIA_DO_DAS, PERFIS, type Perfil, type Repasse, type Resposta } from '../../comum/credito';
import { nomeDoDestino } from '../../comum/destino';
import { num, pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { r2 } from '../../motor/base';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../../motor/regras';

const RESPOSTAS: Record<Resposta, [sinal: string, titulo: string]> = { sim: ['✓', 'Toma crédito'], nao: ['✕', 'Não toma'], depende: ['?', 'Depende do regime'] };
const REPASSE: Record<Repasse, string> = { cheio: 'Credita tudo', parte: 'Credita pouco', nao: 'Não credita', depende: 'Depende do regime', nao_se_aplica: 'Não se aplica' };
const RECEITA_SIMPLES = `${reais(ALIQUOTAS.estimativas.receita_anual_corretora_simples / 1000, 0)} mil por ano`;
const EXEMPLO = { premio: 1000, comissao: 200 };

/** Quanto volta no seguro de exemplo. Só para quem contrata seguro, e não para quem vende. */
function NoExemplo({ p }: { p: Perfil }) {
  if (p.grupo === 'mercado') return null;
  const x = contratoPara(p.credita === 'sim', EXEMPLO);
  return (
    <p className="no-exemplo">
      <b className="numero">{reais(x.volta)}</b>
      <span>voltam em um seguro de {reais(EXEMPLO.premio, 0)}, com {reais(EXEMPLO.comissao, 0)} de comissão. {x.volta > 0 ? `São ${reais(x.tributo)} do prêmio e ${reais(x.corretagem)} da corretagem, com corretor fora do DAS.` : 'O tributo fica no custo do seguro.'}</span>
    </p>
  );
}

function UmPerfil({ p, pedido, abrir }: { p: Perfil; pedido: boolean; abrir: Abrir }) {
  const [aberto, setAberto] = useState(pedido);
  useEffect(() => {
    if (!pedido) return;
    setAberto(true);
    document.getElementById(`credito-${p.id}`)?.scrollIntoView();
  }, [pedido, p.id]);
  return (
    <details className="dobra perfil" id={`credito-${p.id}`} open={aberto} onToggle={(e) => setAberto(e.currentTarget.open)}>
      <summary><span>{p.nome}{p.novidade && <em>Novidade</em>}<small>{p.exemplo}</small></span></summary>
      <div className="dentro">
        <p>{p.resumo}</p>
        <NoExemplo p={p} />
        <dl className="em-linhas">
          <div><dt>Nas compras</dt><dd>{p.compras}</dd></div>
          <div><dt>No seguro</dt><dd>{p.seguro}</dd></div>
          <div><dt>O cliente dele</dt><dd><b>{REPASSE[p.repassa.tipo]}.</b> {p.repassa.texto}</dd></div>
          <div><dt>Cuidado</dt><dd>{p.cuidado}</dd></div>
        </dl>
        <div className="leva-a">
          {p.tela && <Ir para={p.tela} abrir={abrir} className="elo">{nomeDoDestino(p.tela)}</Ir>}
          <BaseLegal regras={p.regras} />
        </div>
      </div>
    </details>
  );
}

function Lista({ resposta, item, abrir }: { resposta: Resposta; item?: string; abrir: Abrir }) {
  const [sinal, titulo] = RESPOSTAS[resposta];
  return (
    <div className={`lado ${resposta}`}>
      <h3><i aria-hidden="true">{sinal}</i>{titulo}</h3>
      {PERFIS.filter((p) => p.credita === resposta).map((p) => <UmPerfil key={p.id} p={p} pedido={p.id === item} abrir={abrir} />)}
    </div>
  );
}

const INICIO = { compra: 0, premio: EXEMPLO.premio, comissao: 20, pago: 1000, das: 0 };
const LIMITES: Limites<typeof INICIO> = { compra: [0, 1, 1], premio: [0, 1e9], comissao: [0, 100], pago: [0, 1e9], das: [0, 1, 1] };

function QuantoVolta() {
  const { valores: v, mudar, mudou, voltar } = useCenario('credito', { visao: 'geral', aba: 'credito' }, INICIO, LIMITES);
  const seguro = v.compra === 0;
  const de = v.das ? 'simples' : 'regular';
  const x = contratoPara(true, { premio: v.premio, comissao: r2((v.premio * v.comissao) / 100) }, de);
  const volta = seguro ? x.volta : creditoDaCompra(v.pago, de);
  const taxaDaCorretagem = v.das ? `${pct(FATIA_DO_DAS, 2)} da comissão, em corretora de ${RECEITA_SIMPLES}` : `${pct(aliquotaCorretagem(2027), 2)} sobre a comissão sem o ISS de 5%`;
  return (
    <Bloco titulo="Quanto volta para você" intro="Escreva os valores da sua apólice ou da nota. A conta usa as alíquotas de 2027 e vale para quem está no regime regular." acoes={<BotaoCompartilhar titulo="Quanto volta de crédito" />}>
      <div className="mesa">
        <Painel titulo="Os seus valores" mudou={mudou} voltar={voltar} aoVivo={[['Volta', reais(volta)]]}>
          <div><Escolher titulo="O que você comprou" valor={v.compra} mudar={(compra) => mudar({ compra })} opcoes={[[0, 'Um seguro'], [1, 'Outra compra']]} /></div>
          {seguro ? (
            <>
              <div><Digitar rotulo="Prêmio pago" dica="O total, com IBS e CBS dentro. Está no boleto." valor={v.premio} max={1e9} mudar={(premio) => mudar({ premio })} /></div>
              <div><Digitar rotulo="Comissão do corretor" dica="Parte do prêmio. Pergunte ao corretor." unidade="%" valor={v.comissao} max={100} mudar={(comissao) => mudar({ comissao })} /></div>
            </>
          ) : <div><Digitar rotulo="Valor pago" dica="O total da nota, com o tributo." valor={v.pago} max={1e9} mudar={(pago) => mudar({ pago })} /></div>}
          <div><Escolher titulo={seguro ? 'O corretor está' : 'O fornecedor está'} valor={v.das} mudar={(das) => mudar({ das })} opcoes={[[0, 'Fora do DAS'], [1, 'No DAS']]} /></div>
        </Painel>
        <div className="corrido">
          <p className="frase-do-topo"><b className="numero">{seguro ? '' : 'até '}{reais(volta)}</b> é o crédito de quem está no regime regular. Pessoa física, MEI e empresa no DAS não recuperam nada.</p>
          <Conta
            linhas={[
              seguro && { nome: 'Tributo do prêmio', valor: reais(x.tributo), nota: `${pct(aliquotaFinanceira(2027).total, 2)} sobre ${reais(x.base)}, que é o prêmio menos a comissão, dividido por ${num(1 + aliquotaFinanceira(2027).total, 4)}` },
              seguro && { nome: 'Tributo da corretagem', valor: reais(x.corretagem), nota: `${taxaDaCorretagem}, se a nota trouxer você como segurado` },
              !seguro && { nome: 'Tributo contido na nota', valor: reais(volta), nota: v.das ? `${pct(FATIA_DO_DAS, 2)} do valor, em prestador do Anexo III com ${RECEITA_SIMPLES}` : `alíquota geral de ${pct(ALIQUOTAS.aliquota_geral.total)}. ICMS ou ISS dentro do preço diminuem o crédito` },
              { nome: 'Crédito', valor: reais(volta), total: true },
            ]}
          />
          <Regras regras={seguro ? ['credito-do-segurado', 'credito-sobre-corretagem', ...(v.das ? ['credito-de-quem-paga-comissao'] : [])] : ['quando-nasce-o-credito', v.das ? 'simples-nao-credita' : 'aliquota-geral']} />
        </div>
      </div>
    </Bloco>
  );
}

export function Credito({ item, abrir }: { item?: string; abrir: Abrir }) {
  return (
    <Pagina titulo="Quem toma crédito, e quem não toma" guia="Crédito é o IBS e a CBS que você pagou em uma compra e abate do que deve. São três condições, e as três precisam valer ao mesmo tempo.">
      <ol className="condicoes">
        {CONDICOES.map((c, i) => (
          <li key={c.titulo}>
            <span className="numero" aria-hidden="true">{i + 1}</span>
            <div><h2>{c.titulo}</h2><p>{c.texto} <BaseLegal regras={[c.regra]} /></p></div>
          </li>
        ))}
      </ol>
      <Bloco titulo="Ache o seu caso" intro="Toque no nome para ver quanto volta em um seguro, o que o seu cliente credita e o cuidado a tomar.">
        <div className="duas lados">
          <div><Lista resposta="sim" item={item} abrir={abrir} /></div>
          <div>
            <Lista resposta="nao" item={item} abrir={abrir} />
            <Lista resposta="depende" item={item} abrir={abrir} />
          </div>
        </div>
      </Bloco>
      <QuantoVolta />
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'contratos/creditos', texto: 'Na companhia, o que abate a base e o que gera crédito.' },
          { para: 'autonomo/cliente/empresa', nome: 'Falar com o cliente empresa', texto: 'A mensagem pronta para explicar o crédito.' },
          { para: 'executivo/impacto/seguradora', nome: 'O peso do crédito na companhia', texto: 'Troque a parte de clientes empresa e veja a conta mudar.' },
        ]}
      />
    </Pagina>
  );
}
