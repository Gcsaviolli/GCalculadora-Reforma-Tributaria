import { useEffect, useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { Normas } from '../../componentes/Normas';
import { CampoNumero, DeOndeVem, Destaques, Linha, Secao, Segmento, Selo, Selos, useNumero } from '../../componentes/ui';
import { normasDe } from '../../comum/catalogos';
import { CONDICOES, contratoPara, creditoDaCompra, FATIA_DO_DAS, GRUPOS, PERFIS, type Fornecedor, type Perfil, type Repasse, type Resposta } from '../../comum/credito';
import { pct, reais } from '../../comum/formato';
import { lerEndereco, type Abrir } from '../../comum/rotas';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../../motor/regras';

const RESPOSTA: Record<Resposta, [sinal: string, texto: string]> = { sim: ['✓', 'Toma crédito'], nao: ['✕', 'Não toma'], depende: ['?', 'Depende do regime'] };
const REPASSE: Record<Repasse, string> = { cheio: 'Credita tudo', parte: 'Credita pouco', nao: 'Não credita', depende: 'Depende do regime', nao_se_aplica: 'Não se aplica' };
const RECEITA_SIMPLES = `${reais(ALIQUOTAS.estimativas.receita_anual_corretora_simples / 1000, 0)} mil por ano`;
const EXEMPLO = { premio: 1000, comissao: 200 };

function Etiqueta({ de }: { de: Perfil }) {
  const [sinal, texto] = RESPOSTA[de.credita];
  return <span className={`credita ${de.credita}`}><i aria-hidden="true">{sinal}</i>{de.novidade ?? texto}</span>;
}

/** Quanto volta no seguro de exemplo. Só para quem contrata seguro, e não para quem vende. */
function NoExemplo({ p }: { p: Perfil }) {
  if (p.grupo === 'mercado') return null;
  const x = contratoPara(p.credita === 'sim', EXEMPLO);
  return (
    <p className="no-seguro">
      <b>{reais(x.volta)}</b> voltam em um seguro de {reais(EXEMPLO.premio, 0)} com {reais(EXEMPLO.comissao, 0)} de comissão.{' '}
      {x.volta > 0 ? `São ${reais(x.tributo)} do prêmio e ${reais(x.corretagem)} da corretagem, com corretor fora do DAS.` : 'O tributo fica no custo do seguro.'}
      <Selo grau="exemplo" />
    </p>
  );
}

function Caso({ p, aberto, abrir }: { p: Perfil; aberto: boolean; abrir: Abrir }) {
  return (
    <details className={`caso ${p.credita}`} id={`credito-${p.id}`} open={aberto}>
      <summary>
        <Etiqueta de={p} />
        <span className="nome"><b>{p.nome}</b><small>{p.exemplo}</small></span>
        <span className="resumo">{p.resumo}</span>
      </summary>
      <div className="caso-corpo">
        <NoExemplo p={p} />
        <dl>
          <div><dt>Nas compras</dt><dd>{p.compras}</dd></div>
          <div><dt>No seguro</dt><dd>{p.seguro}</dd></div>
          <div><dt>O cliente dele</dt><dd><strong>{REPASSE[p.repassa.tipo]}.</strong> {p.repassa.texto}</dd></div>
          <div><dt>Cuidado</dt><dd>{p.cuidado}</dd></div>
        </dl>
        <p className="apoio">Norma: <Normas ids={normasDe(p.regras).map((n) => n.id)} abrir={abrir} />{p.tela && <button type="button" className="elo" onClick={() => abrir(lerEndereco(p.tela!))}>Ver na prática</button>}</p>
      </div>
    </details>
  );
}

function QuantoVolta() {
  const [compra, setCompra] = useState<'seguro' | 'comum'>('seguro');
  const [de, setDe] = useState<Fornecedor>('regular');
  const premio = useNumero(1000);
  const comissao = useNumero(20, { max: 100 });
  const pago = useNumero(1000);
  const seguro = compra === 'seguro';
  const valorComissao = Math.round(premio.valor * comissao.valor) / 100;
  const x = contratoPara(true, { premio: premio.valor, comissao: valorComissao }, de);
  const volta = seguro ? x.volta : creditoDaCompra(pago.valor, de);
  return (
    <>
      <div className="controles">
        <Segmento titulo="O que você comprou" valor={compra} mudar={setCompra} opcoes={[['seguro', 'Um seguro'], ['comum', 'Outro serviço ou produto']]} />
        {seguro ? (
          <>
            <CampoNumero rotulo="Prêmio sem tributo (R$)" dica="Está na apólice ou na proposta." campo={premio} />
            <CampoNumero rotulo="Comissão (% do prêmio)" dica="Pergunte ao corretor." campo={comissao} max={100} />
          </>
        ) : <CampoNumero rotulo="Valor pago (R$)" dica="O total da nota, com o tributo." campo={pago} />}
        <Segmento titulo={seguro ? 'O corretor está' : 'O fornecedor está'} valor={de} mudar={setDe} opcoes={[['regular', 'Fora do DAS'], ['simples', 'No Simples, tudo no DAS']]} />
      </div>
      <Destaques
        itens={[
          { valor: `${seguro ? '' : 'até '}${reais(volta)}`, texto: 'voltam para quem está no regime regular' },
          { valor: reais(0), texto: 'voltam para pessoa física, MEI e Simples no DAS' },
        ]}
      />
      <dl className="conta-credito">
        {seguro ? (
          <>
            <Linha nome="Tributo do prêmio" valor={reais(x.tributo)} graus={['norma']} nota={`${pct(aliquotaFinanceira(2027).total, 2)} sobre ${reais(x.base)}, que é o prêmio menos a comissão`} />
            <Linha nome="Tributo da corretagem" valor={reais(x.corretagem)} graus={[de === 'regular' ? 'norma' : 'estimativa']} nota={de === 'regular' ? `${pct(aliquotaCorretagem(2027), 2)} sobre a comissão sem o ISS de 5%, se o corretor identificar você na nota` : `${pct(FATIA_DO_DAS, 2)} da comissão, em corretora de ${RECEITA_SIMPLES}, se ela identificar você na nota`} />
          </>
        ) : (
          <Linha nome="Tributo contido na nota" valor={reais(volta)} graus={[de === 'regular' ? 'norma' : 'estimativa']} nota={de === 'regular' ? `alíquota geral de ${pct(ALIQUOTAS.aliquota_geral.total)}. ICMS ou ISS dentro do preço diminuem o crédito` : `${pct(FATIA_DO_DAS, 2)} do valor, em prestador do Anexo III com ${RECEITA_SIMPLES}`} />
        )}
        <Linha nome="Crédito" valor={reais(volta)} total />
      </dl>
    </>
  );
}

export function Credito({ item, abrir }: { item?: string; abrir: Abrir }) {
  useEffect(() => {
    if (item) document.getElementById(`credito-${item}`)?.scrollIntoView();
  }, [item]);
  return (
    <>
      <h2>Quem toma crédito, e quem não toma</h2>
      <p><Texto>Crédito é o IBS e a CBS que você pagou em uma compra e abate do que deve. Pagar tributo na compra não basta. São três condições, e as três precisam valer ao mesmo tempo.</Texto></p>
      <ol className="condicoes">
        {CONDICOES.map((c) => <li key={c.titulo}><b>{c.titulo}</b><p>{c.texto}</p><Normas ids={normasDe([c.regra]).map((n) => n.id).slice(-1)} abrir={abrir} /></li>)}
      </ol>
      <Secao titulo="Ache o seu caso" intro="O selo diz a resposta. Toque para ver o que você credita, o que o seu cliente credita e o cuidado a tomar.">
        {GRUPOS.map((g) => (
          <div className="grupo-credito" key={g.id}>
            <h4>{g.nome}</h4>
            {PERFIS.filter((p) => p.grupo === g.id).map((p) => <Caso key={p.id} p={p} aberto={p.id === item} abrir={abrir} />)}
          </div>
        ))}
      </Secao>
      <Secao titulo="Quanto volta para você" intro="Troque os valores. A conta usa as alíquotas de 2027.">
        <QuantoVolta />
        <p className="apoio"><Selos graus={['exemplo']} />Os valores que aparecem ao abrir são inventados. No seguro, a conta considera só prêmio e comissão, sem rendimento das reservas nem devolução.</p>
      </Secao>
      <DeOndeVem ids={['regime-regular-credita', 'simples-nao-credita', 'quem-nao-e-contribuinte', 'imune-anula-credito', 'presumido-sem-credito-hoje', 'uso-pessoal', 'quando-nasce-o-credito', 'credito-do-segurado', 'credito-sobre-corretagem', 'comissao-de-quem-credita', 'deduzir-ou-creditar', 'resseguro-mantem-credito', 'resseguro-sem-credito-ao-comprador', 'aliquota-geral', 'nanoempreendedor', 'simples-aliquota', 'exemplos-ficticios']} />
    </>
  );
}
