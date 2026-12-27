import { Barras, LegendaPontos, LinhaPontos } from '../../componentes/graficos';
import { PassoAPasso } from '../../componentes/PassoAPasso';
import { DeOndeVem, Destaques, Linha, Secao } from '../../componentes/ui';
import { REGIMES, simplesNacional, type Regime, type ResultadoCorretor } from '../../motor/corretor';
import { ALIQUOTAS, ANOS } from '../../motor/regras';
import { calcularMes, FAIXAS, noSimples, NOMES_REGIME, type Cenario } from '../../comum/comissao';
import type { Grau } from '../../comum/catalogos';
import { passosDoCorretor } from '../../comum/passos';
import { comSinal, mais, menos, pct, reais } from '../../comum/formato';

function manchete({ regime, novo }: Cenario): [titulo: string, texto: string] {
  if (regime === 'pf')
    return novo.nano
      ? ['Você fica fora de IBS e CBS', `Com receita anual abaixo de R$ 55 mil, a pessoa física não é contribuinte. O ISS do município continua.${novo.duvida ? ' Atenção: entre R$ 40.500 e R$ 55 mil isso depende da lei orçamentária.' : ''}`]
      : ['Você passa a pagar IBS e CBS', 'Hoje a pessoa física não paga PIS nem Cofins. Acima do limite, entra na regra geral, com inscrição e nota.'];
  return {
    simples: ['Sua guia continua do mesmo tamanho', 'IBS e CBS ocupam o lugar de PIS e Cofins dentro do DAS. O que muda é o crédito informado na nota.'],
    hibrido: ['Você paga IBS e CBS fora do DAS', 'É o chamado Simples híbrido. O cliente empresa ganha crédito cheio. O resultado depende de quem arca com o tributo. A próxima opção abre em março, com efeito em julho.'],
    presumido: ['Sua alíquota sobre a comissão mais que dobra', 'Saem 3,65% de PIS e Cofins e entram 8,85%. O que decide é se a companhia soma o tributo à comissão.'],
    real: ['Sua alíquota sobre a comissão cai um pouco', 'Saem 9,25% de PIS e Cofins e entram 8,85%. A comparação muda com os créditos de cada lado.'],
  }[regime] as [string, string];
}

const PIS_COFINS: Partial<Record<Regime, [grau: Grau, nota: string]>> = {
  pf: ['interpretacao', ''],
  presumido: ['jurisprudencia', '3,65% da comissão sem o ISS'],
  real: ['orientacao', '9,25% da comissão sem o ISS, menos créditos'],
};

function Coluna({ titulo, c, x }: { titulo: string; c: Cenario; x: ResultadoCorretor }) {
  const regraNova = x.ano >= 2027;
  const simples = noSimples(c.regime);
  const destaca = x.destaque > 0;
  const nomeGuia = !regraNova ? 'DAS' : c.regime === 'hibrido' ? 'DAS sem IBS e CBS' : x.faixa === 6 ? 'DAS mais o IBS pago fora dele' : 'DAS';
  const pis = PIS_COFINS[c.regime];
  return (
    <div>
      <h3>{titulo}</h3>
      <dl>
        <Linha nome={destaca && c.modo === 'dentro' ? 'Comissão sem o tributo' : 'Comissão'} valor={reais(x.valor)} />
        {destaca && <Linha nome="IBS e CBS destacados, 8,85%" valor={mais(x.destaque)} graus={['norma']} nota="sobre a comissão sem o ISS" />}
        {destaca && <Linha nome="Companhia paga ao todo" valor={reais(x.total_pago)} total />}
        {x.iss > 0 && <Linha nome={`ISS, ${pct(c.iss, 2)}`} valor={menos(x.iss)} nota="alíquota que você informou acima" />}
        {simples && <Linha nome={nomeGuia} valor={menos(x.guia)} graus={['norma']} nota={`faixa ${x.faixa}, ${FAIXAS[x.faixa! - 1]}, alíquota efetiva de ${pct(x.aliquota_efetiva, 2)}`} />}
        {!simples && !regraNova && pis && <Linha nome="PIS e Cofins" valor={x.guia ? menos(x.guia) : 'não paga'} graus={[pis[0]]} nota={pis[1]} />}
        {destaca && <Linha nome="IBS e CBS a recolher" valor={menos(x.recolhe)} nota={x.credito_usado ? `destacado menos ${reais(x.credito_usado)} de créditos` : 'todo o destacado, sem créditos'} />}
        {x.nano && <Linha nome="IBS e CBS" valor="não paga" graus={['norma']} nota="abaixo do limite de receita" />}
        <Linha nome="Fica com você" valor={reais(x.liquido)} nota={`antes de despesas${simples ? '' : ', IR e INSS'}`} total />
        {regraNova && <Linha nome="Crédito de quem paga" valor={reais(x.credito_cliente)} graus={['norma']} nota="se for contribuinte no regime regular" />}
      </dl>
    </div>
  );
}

const FUNDAMENTOS_REGIME: Record<Regime, string[]> = {
  pf: ['pessoa-fisica-hoje', 'nanoempreendedor', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido'],
  simples: ['simples-aliquota', 'simples-iss-retido', 'credito-de-quem-paga-comissao'],
  hibrido: ['simples-aliquota', 'aliquota-da-corretagem', 'iss-fora-da-base', 'somado-ou-contido', 'credito-de-quem-paga-comissao', 'creditos-das-compras', 'simples-iss-retido', 'prazo-de-pagamento'],
  presumido: ['pis-cofins-presumido', 'iss-fora-da-base', 'aliquota-da-corretagem', 'somado-ou-contido', 'creditos-das-compras', 'credito-de-quem-paga-comissao', 'prazo-de-pagamento'],
  real: ['pis-cofins-real', 'iss-fora-da-base', 'aliquota-da-corretagem', 'somado-ou-contido', 'creditos-das-compras', 'credito-de-quem-paga-comissao', 'prazo-de-pagamento'],
};

const PISO = 70;
const naRegua = (porCem: number) => Math.max(0, ((porCem - PISO) / (100 - PISO)) * 100);

export function SeuRegime({ c }: { c: Cenario }) {
  const { hoje, novo, outroModo } = c;
  const [titulo, texto] = manchete(c);
  const diferenca = novo.liquido - hoje.liquido;
  const destaca = novo.destaque > 0;
  const somado = c.modo === 'fora';
  return (
    <>
      <h2>{titulo}</h2>
      <p>{texto}</p>
      <Destaques
        itens={[
          { valor: `${reais(hoje.liquido)} para ${reais(novo.liquido)}`, texto: 'ficam com você por mês, hoje e em março de 2027' },
          { valor: Math.abs(diferenca) < 0.005 ? 'Sem mudança' : comSinal(diferenca), texto: `por mês${destaca ? (somado ? ', com o tributo somado à comissão' : ', com o tributo dentro da comissão') : ''}` },
          destaca && { valor: comSinal(outroModo.liquido - hoje.liquido), texto: `por mês, se o tributo ${somado ? 'ficar dentro da comissão atual' : 'for somado à comissão'}` },
        ]}
      />
      <div className="lado">
        <Coluna titulo="Até fevereiro de 2027" c={c} x={hoje} />
        <Coluna titulo="De março em diante" c={c} x={novo} />
      </div>
      <PassoAPasso passos={passosDoCorretor({ comissao: c.comissao, regime: c.regime, ano: 2027, aliquota_iss: c.iss, modo: c.modo, credito_compras: c.creditoCompras, credito_pis_cofins: c.creditoPisCofins })} />
      {noSimples(c.regime) ? (
        <Secao titulo="A alíquota efetiva sobe com a receita" intro="Alíquota no topo de cada faixa em 2027. A sua faixa está destacada.">
          <Barras
            maximo={0.2}
            formato={(x) => pct(x, 2)}
            itens={ALIQUOTAS.simples_anexo_iii.faixas.map((f, i) => ({ nome: `Faixa ${i + 1}, ${FAIXAS[i]}`, valor: simplesNacional({ receita_anual: f.teto, ano: 2027 })!.aliquota_efetiva, destaque: i + 1 === novo.faixa }))}
          />
        </Secao>
      ) : (
        <Secao titulo="Tributos sobre a comissão, ano a ano" intro="ISS mais PIS e Cofins em 2026. Depois, ISS mais IBS e CBS a recolher. O ISS cai a partir de 2029 e acaba em 2033. Em 2027, os dois primeiros meses ainda seguem a regra atual.">
          <Barras formato={reais} itens={[2026, ...ANOS].map((ano) => ({ nome: String(ano), valor: calcularMes(c, ano)!.carga, destaque: ano > 2026 }))} />
        </Secao>
      )}
      <Secao titulo="A mesma comissão nos cinco regimes" intro="O que sobra depois dos tributos, por R$ 100 de comissão. Compare cada linha só com ela mesma: o DAS do Simples já inclui IR, CSLL e INSS da empresa, e os outros regimes não.">
        <LegendaPontos antes="Hoje" melhor="2027, você fica com mais ou igual" pior="2027, você fica com menos" />
        {REGIMES.map((r) => {
          const limpo = { ...c, creditoCompras: 0, creditoPisCofins: 0 };
          const a = calcularMes(limpo, 2026, c.modo, r);
          const b = calcularMes(limpo, 2027, c.modo, r);
          if (!a || !b) return null;
          const [x, y] = [(a.liquido / c.comissao) * 100, (b.liquido / c.comissao) * 100];
          return <LinhaPontos key={r} nome={NOMES_REGIME[r]} nota={r === c.regime ? 'seu regime' : undefined} antes={naRegua(x)} depois={naRegua(y)} valor={reais(y)} melhora={y - x > -0.005} />;
        })}
        <p className="apoio">A escala começa em R$ 70. Tributo novo {somado ? 'somado à' : 'dentro da'} comissão, sem créditos de compras.</p>
      </Secao>
      <p className="aviso" style={{ marginTop: 36 }}>
        <b>Corretor de seguros não pode ser MEI.</b> A atividade não está na{' '}
        <a href="http://normas.receita.fazenda.gov.br/sijut2consulta/anexoOutros.action?idArquivoBinario=54995">lista de ocupações permitidas</a>. Quem começa escolhe entre a pessoa física, que fica fora de IBS e CBS se receber pouco, e a empresa no Simples.
      </p>
      <DeOndeVem ids={[...FUNDAMENTOS_REGIME[c.regime], 'corretor-nao-e-mei', 'inicio-em-marco', 'divisao-ate-2028']} />
    </>
  );
}
