import { Texto } from '../../componentes/Balao';
import { Ajustar, Escolher } from '../../componentes/controles';
import { Cascata, Conta, Numeros, Tabela, tomDe, type Medida } from '../../componentes/dados';
import { Lancamentos } from '../../componentes/Lancamentos';
import { Normas } from '../../componentes/Normas';
import { Bloco, BotaoCompartilhar, BotaoImprimir, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { ajustar, controlesDe, motivosDaMudanca, podeTrocarCliente } from '../../comum/ajustes';
import { normasDe } from '../../comum/catalogos';
import { useCenario, type Limites } from '../../comum/cenario';
import { planoDe } from '../../comum/contabil';
import { sobraDe, tituloDe } from '../../comum/contratos';
import { creditoDaCorretagem } from '../../comum/credito';
import { IMPORTACAO_NO_RESSEGURO } from '../../comum/executivo';
import { comSinal, pct, plural, reais } from '../../comum/formato';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { produtosDe, somar, vidaDe, type Produto } from '../../comum/vidas';
import { TIPOS_RESSEGURADORA, type TipoResseguradora } from '../../motor/apuracao';
import { r2 } from '../../motor/base';
import { calcularCorretor } from '../../motor/corretor';
import { MOVIMENTOS, type EtapaCalculada, type Frente, type Vida } from '../../motor/vida';
import { Etapas, OndeEstou } from './Etapas';

const CLIENTES = [[0, 'Não toma crédito'], [1, 'Toma crédito']] as const;
const perfilDe = (credita: number) => (credita ? 'com_credito' : 'sem_credito');
const efeito = (v: number) => (v ? comSinal(v) : 'nada');

/** O que cada movimento da etapa faz na conta de hoje e na nova, com o motivo. */
function Movimentos({ frente, perfil, etapa }: { frente: Frente; perfil: string; etapa: EtapaCalculada }) {
  const { movimentos } = MOVIMENTOS[frente];
  const porque = (classe: string) => {
    const { porque: p } = movimentos[classe];
    return typeof p === 'string' ? p : p[perfil];
  };
  return (
    <Tabela
      linhas={etapa.movimentos}
      chave={(m) => m.classe}
      colunas={[
        { nome: 'O que aconteceu', valor: (m) => <>{movimentos[m.classe].nome}<small>{porque(m.classe)}. <BaseLegal regras={[movimentos[m.classe].regra]} /></small></> },
        { nome: 'Valor', numero: true, valor: (m) => reais(m.valor) },
        { nome: 'No PIS e na Cofins de hoje', numero: true, valor: (m) => <span className="de-hoje">{efeito(r2(m.hoje + m.importacao))}</span> },
        { nome: 'No IBS e na CBS', numero: true, valor: (m) => <b>{efeito(r2(m.novo - m.credito))}</b> },
      ]}
    />
  );
}

function numeros(frente: Frente, x: Vida): Medida[] {
  const sobra = sobraDe(frente, x);
  const daCompanhia: Medida = {
    rotulo: frente === 'seguradora' ? 'Sobra para a companhia' : 'Sobra para a resseguradora',
    antes: sobra.hoje,
    depois: sobra.nova,
    formato: reais,
    tom: tomDe(sobra.nova - sobra.hoje, false),
    diferenca: comSinal(r2(sobra.nova - sobra.hoje)),
    nota: 'Antes de pessoal, outras despesas e IR.',
  };
  if (frente === 'resseguradora') {
    const hoje = r2(x.hoje + x.importacao);
    return [
      { rotulo: x.importacao ? 'Quem cede paga na importação' : 'Tributo sobre o contrato', antes: hoje, depois: x.novo, formato: reais, tom: tomDe(x.novo - hoje), diferenca: comSinal(r2(x.novo - hoje)), nota: x.importacao ? 'PIS e Cofins de importação hoje. IBS e CBS com alíquota zero na regra nova.' : 'PIS e Cofins hoje. IBS e CBS com alíquota zero na regra nova.' },
      ...(x.credito ? [{ rotulo: 'Crédito das compras', antes: 0, depois: x.credito, formato: reais, tom: 'bom' as const, diferenca: comSinal(x.credito), nota: 'O tributo da nota do fornecedor, que volta.' }] : []),
      daCompanhia,
    ];
  }
  const cliente = r2(x.cliente_novo - x.credito_do_cliente);
  return [
    { rotulo: 'Tributo da companhia', antes: x.hoje, depois: x.liquido, formato: reais, tom: tomDe(x.diferenca), diferenca: comSinal(x.diferenca), nota: `PIS e Cofins hoje. IBS e CBS${x.credito ? ', menos o crédito das compras,' : ''} na regra nova.` },
    { rotulo: 'O cliente paga', antes: x.cliente_hoje, depois: cliente, formato: reais, tom: tomDe(cliente - x.cliente_hoje), diferenca: comSinal(r2(cliente - x.cliente_hoje)), nota: `${x.iof ? `O IOF de ${reais(x.iof)} acaba, e o prêmio fica igual.` : 'O prêmio fica igual, e este seguro não paga IOF.'}${x.credito_do_cliente ? ` A empresa ainda recupera ${reais(x.credito_do_cliente)}.` : ''}` },
    daCompanhia,
  ];
}

const REGRAS_FIXAS: Record<Frente, string[]> = {
  seguradora: ['da-competencia-ao-caixa', 'premio-ganho', 'iof-de-hoje', 'credito-do-segurado', 'aliquota-do-seguro', 'base-negativa', 'contas-da-cbs', 'estimar-e-aferir', 'prazo-de-pagamento', 'entregas-da-dere', 'leitura-das-contas', 'exemplos-ficticios'],
  resseguradora: ['resseguro-aliquota-zero', 'tipos-de-resseguradora', 'contas-da-cbs', 'entregas-da-resseguradora-e-da-corretora', 'leitura-das-contas', 'exemplos-ficticios'],
};
const DO_TIPO: Record<TipoResseguradora, string[]> = { local: [], admitida: ['admitida-paga-como-local'], admitida_apoio: ['admitida-paga-como-local', 'resseguro-ao-exterior-hoje'], eventual: ['resseguro-ao-exterior-hoje'] };
const regrasDe = (frente: Frente, p: Produto) => {
  const usadas = p.etapas.flatMap((e) => e.movimentos.map(([c]) => MOVIMENTOS[frente].movimentos[c]));
  return [...new Set([...usadas.flatMap((m) => [m.regra, m.regra_hoje ?? m.regra]), ...(frente === 'resseguradora' ? DO_TIPO[p.perfil as TipoResseguradora] : []), ...REGRAS_FIXAS[frente]])];
};

/** Quem é o segurado, quanto paga de IOF e quanto tempo o contrato dura. */
function Ficha({ frente, p }: { frente: Frente; p: Produto }) {
  const anos = [...new Set(p.etapas.map((e) => e.ano))];
  return (
    <dl className="em-linhas do-contrato">
      <div><dt>{frente === 'seguradora' ? 'Segurado' : 'Resseguradora'}</dt><dd>{MOVIMENTOS[frente].perfis[p.perfil]}</dd></div>
      {frente === 'seguradora' && <div><dt>IOF de hoje</dt><dd>{p.iof ? pct(p.iof, 2) : 'Zero'}</dd></div>}
      <div><dt>Duração</dt><dd>{plural(p.etapas.length, 'etapa', 'etapas')}, {anos.length > 1 ? `de ${anos[0]} a ${anos.at(-1)}` : `em ${anos[0]}`}</dd></div>
    </dl>
  );
}

const negativo = (frente: Frente) => (frente === 'resseguradora' ? 'O total negativo é crédito a favor da resseguradora.' : 'O total negativo reduz a base de outros contratos com o mesmo tipo de cliente. Na regra nova, o que sobrar no mês vale por até cinco anos.');

function PorQueMuda({ frente, perfil, x }: { frente: Frente; perfil: string; x: Vida }) {
  const { motivos, semEfeito } = motivosDaMudanca(frente, perfil, x);
  if (!motivos.length) return null;
  return (
    <Bloco titulo="Por que o valor muda" intro={`Do PIS e da Cofins de hoje ao IBS e à CBS, parcela por parcela, na vida inteira do contrato.${x.iof ? ' O IOF fica fora, porque é do cliente.' : ''}`}>
      <Cascata
        titulo="Degraus entre o tributo de hoje e o da regra nova"
        formato={reais}
        degraus={[
          { nome: 'Tributo de hoje', valor: x.hoje, tipo: 'total' },
          ...motivos.map((m) => ({ nome: m.nome, nota: m.porque, valor: m.valor, tom: m.valor > 0 ? ('ruim' as const) : ('bom' as const) })),
          { nome: x.liquido < 0 ? 'Na regra nova, a favor' : 'Tributo na regra nova', valor: x.liquido, tipo: 'total' },
        ]}
      />
      <div className="ao-pe apoio">
        {(x.hoje < 0 || x.liquido < 0) && <p>{negativo(frente)}</p>}
        {semEfeito.length > 0 && <p>Passam pelo contrato sem mudar a conta nova: {semEfeito.map((s) => s.toLowerCase()).join(', ')}.</p>}
        {frente === 'seguradora' && (x.reajuste_neutro ?? 0) > 0.0005 && <p>Com o que aconteceu neste contrato, um reajuste de {pct(x.reajuste_neutro!, 2)} no prêmio cobriria a diferença.</p>}
      </div>
    </Bloco>
  );
}

/** O prêmio entra antes de a companhia saber o tributo final. */
function Cobranca({ p, x }: { p: Produto; x: Vida }) {
  const ajuste = x.ajuste_da_estimativa;
  return (
    <Bloco titulo="O que a companhia separa antes de saber o fim" intro={`O prêmio entra com o tributo dentro, e nesse dia ninguém sabe se haverá sinistro. A companhia estima que ${pct(p.margem_estimada ?? 0, 0)} do prêmio vai virar base e separa o tributo dessa parte.`}>
      <Conta
        linhas={[
          { nome: 'Separado do prêmio, por estimativa', valor: reais(x.estimado) },
          { nome: 'IBS e CBS do contrato, no fim', valor: reais(x.novo), nota: `sobre a base de ${reais(x.base)}` },
          ajuste !== 0 && { nome: ajuste > 0 ? 'Sobra' : 'Falta', valor: reais(Math.abs(ajuste)), nota: `fica na conta 211672 e ${ajuste > 0 ? 'reduz' : 'aumenta'} as estimativas seguintes, sem passar pelo resultado`, total: true },
        ]}
      />
      <Regras regras={['estimar-e-aferir']} />
    </Bloco>
  );
}

/** Para a empresa do regime regular, o seguro devolve dois tributos: o do prêmio e o da corretagem. */
function CreditoDoCliente({ comissao, x }: { comissao: number; x: Vida }) {
  const corretagem = creditoDaCorretagem(comissao, 'regular', 'dentro');
  return (
    <Bloco titulo="O que a empresa segurada recupera" intro="São dois créditos. O do prêmio vem da apólice. O da corretagem depende de o corretor pôr a empresa como segurada na nota.">
      <Conta
        linhas={[
          { nome: 'Tributo do prêmio', valor: reais(x.credito_do_cliente), nota: 'o que a companhia apurou sobre o prêmio sem a comissão' },
          { nome: 'Tributo da corretagem', valor: reais(corretagem), nota: `contido na comissão de ${reais(comissao)}, com corretor fora do DAS e ISS de 5%` },
          { nome: 'Volta para a empresa', valor: reais(r2(x.credito_do_cliente + corretagem)), total: true },
        ]}
      />
      <Regras regras={['credito-do-segurado', 'credito-sobre-corretagem']} />
    </Bloco>
  );
}

/** Quem paga o PIS e a Cofins de hoje depende do tipo de resseguradora, e de o risco ir ou não para o exterior. */
function QuemPagaHoje({ p }: { p: Produto }) {
  const tipo = TIPOS_RESSEGURADORA[p.perfil as TipoResseguradora];
  const parte = pct(IMPORTACAO_NO_RESSEGURO, 2);
  return (
    <>
      {tipo.cedente_importa ? (
        <li>A resseguradora não paga PIS e Cofins no Brasil. Quem cede paga na importação, sobre 15% do prêmio, o que dá {parte} dele. <BaseLegal regras={['resseguro-ao-exterior-hoje']} /></li>
      ) : (
        somar(p)('retrocessao') > 0 && <li>A retrocessão fica no Brasil. Se fosse ao exterior, a resseguradora pagaria hoje {parte} dela em PIS e Cofins de importação. <BaseLegal regras={['resseguro-ao-exterior-hoje']} /></li>
      )}
      {p.perfil === 'admitida' && <li>O representante desta admitida fecha contratos no Brasil, e por isso ela paga PIS e Cofins como a local. Com escritório só de apoio, quem paga é a cedente. <BaseLegal regras={['admitida-paga-como-local']} /></li>}
      {!tipo.credito_no_pais && <li>O crédito das compras no Brasil fica em zero, porque não foi localizada orientação para este tipo. <BaseLegal regras={['tipos-de-resseguradora']} /></li>}
    </>
  );
}

function Suposicoes({ frente, p, comissao }: { frente: Frente; p: Produto; comissao: number }) {
  const somado = comissao > 0 ? calcularCorretor({ comissao, regime: 'presumido' })!.destaque : 0;
  return (
    <Dobra titulo="O que este exemplo supõe" nota="Hipóteses da plataforma, e não regra">
      <ul className="pontos">
        {frente === 'seguradora' ? (
          <>
            <li>O prêmio é igual nas duas regras. Hoje o IOF vem somado a ele. Na regra nova, IBS e CBS já estão dentro. Se a companhia mudar o preço, a conta muda. <BaseLegal regras={['exemplos-ficticios', 'base-e-a-margem']} /></li>
            <li>O corretor recebe o mesmo total de hoje, com o tributo dentro. Se a companhia somar o tributo, paga até {reais(somado)} a mais e também reduz a base com esse valor. <BaseLegal regras={['comissao-deduzida-com-tributo', 'somado-ou-contido']} /></li>
            {somar(p)('resseguro') > 0 && <li>O resseguro vai a uma resseguradora que paga PIS e Cofins no Brasil. Se fosse a uma que opera do exterior, a companhia pagaria hoje mais {pct(IMPORTACAO_NO_RESSEGURO, 2)} do prêmio cedido. <BaseLegal regras={['resseguro-ao-exterior-hoje']} /></li>}
          </>
        ) : (
          <>
            <li>O prêmio cedido é igual nas duas regras. A cedente deixa de reduzir a base dela com esse prêmio e pode pedir desconto. <BaseLegal regras={['resseguro-cedido']} /></li>
            <li>PIS e Cofins de hoje não são reduzidos pela comissão paga à cedente. <BaseLegal regras={['intermediacao-hoje', 'comissao-a-cedente']} /></li>
            <QuemPagaHoje p={p} />
          </>
        )}
        {somar(p)('compra') > 0 && <li>As compras vêm todas de fornecedores do regime regular. Compra de quem está no Simples dá menos crédito. <BaseLegal regras={['aliquota-geral', 'simples-nao-credita']} /></li>}
        <li>Pessoas, empresas e valores são fictícios. As regras são reais.</li>
      </ul>
    </Dobra>
  );
}

/** Um contrato do início ao fim, pelas duas regras, com os valores que a pessoa pode trocar. */
export function Contrato({ frente, original, voltarALista, trocar, abrir }: { frente: Frente; original: Produto; voltarALista: () => void; trocar: (id: string) => void; abrir: Abrir }) {
  const seguro = frente === 'seguradora';
  const controles = controlesDe(frente, original);
  const inicio: Record<string, number> = { ...Object.fromEntries(controles.map((c) => [c.id, c.inicial])), credita: original.perfil === 'com_credito' ? 1 : 0 };
  const limites: Limites<typeof inicio> = Object.fromEntries(Object.keys(inicio).map((k) => [k, k === 'credita' ? [0, 1, 1] : [0, k === 'comissao' ? 100 : 1e9]] as const));
  const { valores: v, mudar, mudou, voltar } = useCenario(`contrato-${original.id}`, { visao: 'contratos', aba: seguro ? 'seguro' : 'resseguro' }, inicio, limites);
  const troca = podeTrocarCliente(frente, original);
  const p = ajustar(frente, original, v, troca ? perfilDe(v.credita) : original.perfil);
  const x = vidaDe(frente, p);
  const plano = planoDe(frente);
  const regras = regrasDe(frente, p);
  const produtos = produtosDe(frente);
  const seguinte = produtos[(produtos.indexOf(original) + 1) % produtos.length];
  const comissao = r2(somar(p)('comissao') - somar(p)('estorno_comissao'));
  const compartilhado = tituloDe(frente, p.nome, x);

  return (
    <Pagina
      troca={<OndeEstou todos={seguro ? 'Todos os seguros' : 'Todos os contratos de resseguro'} voltar={voltarALista} atual={original.id} opcoes={produtos} mudar={trocar} />}
      titulo={compartilhado}
      guia={mudou ? `${p.quem}. Os valores agora são os seus, e o texto das etapas continua contando o exemplo.` : `${p.quem}. ${p.licao}`}
      acoes={<><BotaoImprimir /><BotaoCompartilhar titulo={compartilhado} /></>}
    >
      <Numeros itens={numeros(frente, x)} />
      <div className="mesa">
        <Painel titulo="Este contrato" mudou={mudou} voltar={voltar} aoVivo={[['Hoje', reais(x.hoje)], ['Regra nova', reais(x.liquido)]]}>
          <Ficha frente={frente} p={p} />
          {troca && <div><Escolher titulo="Troque o segurado" valor={v.credita} mudar={(credita) => mudar({ credita })} opcoes={CLIENTES} /></div>}
          {controles.map((c) => (
            <div key={c.id}>
              <Ajustar rotulo={c.rotulo} dica={c.dica} valor={v[c.id]} mudar={(valor) => mudar({ [c.id]: valor })} regua={c.max} max={c.id === 'comissao' ? 100 : 1e9} passo={c.passo} unidade={c.id === 'comissao' ? '%' : 'R$'} />
            </div>
          ))}
        </Painel>
        <PorQueMuda frente={frente} perfil={p.perfil} x={x} />
        <Bloco titulo="O contrato, etapa por etapa" intro={seguro ? 'Hoje o prêmio conta aos poucos, conforme o risco corre. Na regra nova ele conta inteiro no dia em que entra, e cada dedução, no dia em que é paga.' : 'Cada etapa mostra o efeito no tributo na data em que aconteceu.'}>
          <Etapas
            medida="Tributo"
            menorEMelhor
            paradas={p.etapas.map((e, i) => {
              const etapa = x.etapas[i];
              return {
                quando: e.quando,
                titulo: e.titulo,
                hoje: etapa.acumulado_hoje,
                nova: etapa.acumulado_novo,
                children: (
                  <>
                    <p><Texto>{e.texto}</Texto></p>
                    {etapa.movimentos.length > 0 && <Movimentos frente={frente} perfil={p.perfil} etapa={etapa} />}
                    {etapa.lancamentos.length > 0 && (
                      <Dobra className="leve" titulo={<>Lançamentos na regra nova<span className="so-leitor">, {e.titulo}</span></>} nota={seguro ? `Alíquota de ${pct(etapa.aliquota, 2)} nesta etapa` : undefined}>
                        <Lancamentos itens={etapa.lancamentos} plano={plano} />
                      </Dobra>
                    )}
                  </>
                ),
              };
            })}
          />
        </Bloco>
        {seguro && x.credito_do_cliente > 0 && <CreditoDoCliente comissao={comissao} x={x} />}
        {seguro && <Cobranca p={p} x={x} />}
        <Bloco titulo="De onde vem">
          <Suposicoes frente={frente} p={p} comissao={comissao} />
          <div className="leva-a"><BaseLegal regras={regras} /></div>
          <p className="apoio normas-do-contrato">Normas por trás deste contrato: <Normas ids={normasDe(regras).map((n) => n.id)} abrir={abrir} /></p>
        </Bloco>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          ...(p.liga ? [{ para: p.liga.tela, nome: 'O outro lado do contrato', texto: `${p.liga.texto}.` }] : []),
          ...(seguro ? [{ para: telaDoContrato('corretor', p.id), nome: 'O lado do corretor', texto: `Quanto fica da comissão de ${reais(comissao)}, nota por nota.` }] : []),
          { para: `contratos/calcular/${frente}.${p.id}`, nome: 'Calcular um mês', texto: 'Os campos abrem com os valores deste contrato.' },
          { para: telaDoContrato(frente, seguinte.id), nome: seguinte.nome, texto: `${seguinte.quem}.` },
        ]}
      />
    </Pagina>
  );
}
