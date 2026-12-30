import { memo, useDeferredValue, type ReactNode } from 'react';
import { Controle, Escolher } from '../../componentes/controles';
import { Cascata, Dif, Divergente, emMi, mi, milhoes, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Aviso, Bloco, BotaoCompartilhar, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { Regras } from '../../componentes/Regras';
import { useCenario } from '../../comum/cenario';
import { AVISO_COMPANHIA, LINHAS_ATIVO, LINHAS_DRE, LINHAS_PASSIVO, NOMES_GRUPO, PREMISSAS, VENDAS_DO_ANO } from '../../comum/companhia';
import { custoPor100, ESPACO_POR_PRODUTO, IMPORTACAO_NO_RESSEGURO, LIMITES_SEGURADORA, motivosDoTributo, numerosDaSeguradora, REAJUSTE_MAXIMO, SEGURADORA, seguradoraCom, type CenarioSeguradora } from '../../comum/executivo';
import { comSinal, milhares, pct, reais, taxa } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { r2 } from '../../motor/base';
import { ALIQUOTAS, aliquotaFinanceira, ANOS } from '../../motor/regras';

const porcento = (v: number) => `${v}%`;
const doPremio = (v: number) => taxa(v / 100);
const soma = (l: Record<string, number>) => Object.values(l).reduce((s, v) => s + v, 0);

/** Sete anos são sete companhias inteiras. A tabela espera a pessoa parar de arrastar. */
const AnoAAno = memo(function AnoAAno({ c }: { c: CenarioSeguradora }) {
  const anos = ANOS.map((ano) => ({ ano, r: seguradoraCom({ ...c, reajuste: 0, ano }) }));
  return (
    <Tabela
      empilha={false}
      linhas={anos}
      chave={(l) => String(l.ano)}
      total={(l) => l.ano === c.ano}
      colunas={[
        { nome: 'Ano', valor: (l) => l.ano },
        { nome: 'Alíquota', numero: true, valor: (l) => pct(aliquotaFinanceira(l.ano).total, 2) },
        { nome: 'Tributo do ano', numero: true, valor: (l) => mi(l.r.companhia.apuracao.a_recolher) },
        { nome: 'Reajuste que mantém o lucro', numero: true, valor: (l) => (l.r.reajuste_neutro === null ? 'Não há' : pct(l.r.reajuste_neutro)) },
      ]}
    />
  );
});

export function ImpactoSeguradora({ troca, abrir }: { troca: ReactNode; abrir: Abrir }) {
  const { valores: c, mudar, mudou, voltar } = useCenario('seguradora', { visao: 'executivo', aba: 'impacto' }, SEGURADORA, LIMITES_SEGURADORA);
  const r = seguradoraCom(c);
  const x = r.companhia;
  const [hoje, nova] = [x.hoje.dre, x.nova.dre];
  const a = x.apuracao;
  const clientes = x.carteira.grupos.map((g) => ({ ...g, ...custoPor100(g) }));
  const [pf, , comCredito] = clientes;
  const totalPremio = clientes.reduce((s, g) => s + g.premio, 0);
  const motivos = motivosDoTributo(c, r);
  const neutro = r.reajuste_neutro === null ? null : r2(r.reajuste_neutro * 100);
  const cabe = neutro !== null && neutro > 0 && neutro < REAJUSTE_MAXIMO;
  const direcao = a.a_recolher < a.pis_cofins_hoje ? 'cai' : 'sobe';
  const { pis_cofins_companhia } = ALIQUOTAS.regra_atual;
  const comissoes = numerosDaSeguradora(c, r).tributo_das_comissoes.valor;
  const adiada = useDeferredValue(c);

  const planilha = () =>
    baixarCsv('gcs-seguradora-hoje-e-regra-nova', [
      ['GCS Seguradora, exemplo fictício. Hoje e na regra nova', String(c.ano)],
      ['Linha', 'Hoje', 'Regra nova', 'Diferença'],
      ['Tributo da companhia no ano', a.pis_cofins_hoje, a.a_recolher, r2(a.a_recolher - a.pis_cofins_hoje)],
      ...motivos.map((m) => [`Motivo: ${m.nome}`, '', '', m.valor]),
      ['IOF pago pelos clientes', a.iof_hoje, 0, -a.iof_hoje],
      ['Caixa gerado no ano', x.hoje.caixa_do_ano, x.nova.caixa_do_ano, r2(x.nova.caixa_do_ano - x.hoje.caixa_do_ano)],
      ...LINHAS_DRE.map(([k, nome]) => [nome, hoje[k], nova[k], r2(nova[k] - hoje[k])]),
      ...LINHAS_ATIVO.map(([k, nome]) => [`Ativo: ${nome}`, x.hoje.balanco.ativo[k], x.nova.balanco.ativo[k], r2(x.nova.balanco.ativo[k] - x.hoje.balanco.ativo[k])]),
      ...LINHAS_PASSIVO.map(([k, nome]) => [`Passivo: ${nome}`, x.hoje.balanco.passivo[k], x.nova.balanco.passivo[k], r2(x.nova.balanco.passivo[k] - x.hoje.balanco.passivo[k])]),
      ...clientes.map((g) => [`Preço por R$ 100 de prêmio: ${NOMES_GRUPO[g.grupo][0]}`, r2(g.hoje), r2(g.novo), r2(g.novo - g.hoje)]),
    ]);

  return (
    <Pagina
      troca={troca}
      titulo={`O tributo da companhia ${direcao} de ${reais(a.pis_cofins_hoje / 1e6, 1)} para ${milhoes(a.a_recolher)} por ano`}
      guia={`A GCS Seguradora é fictícia e vende ${milhoes(VENDAS_DO_ANO, 0)} de seguro por ano. Mude o preço e a carteira e veja o efeito em tributo, lucro, cliente e caixa.`}
      acoes={
        <>
          <Ir para="executivo/resumo/seguradora" abrir={abrir} className="botao">Levar para a reunião</Ir>
          <button type="button" className="botao leve" onClick={planilha}><Icone nome="baixar" />Baixar planilha</button>
          <BotaoCompartilhar titulo="Impacto da reforma na seguradora" />
        </>
      }
    >
      <Numeros
        itens={[
          { rotulo: 'Tributo da companhia', antes: a.pis_cofins_hoje, depois: a.a_recolher, formato: emMi, tom: tomDe(a.a_recolher - a.pis_cofins_hoje), nota: 'PIS e Cofins hoje. IBS e CBS na regra nova, já sem o crédito das compras.' },
          { rotulo: 'Lucro do ano', antes: hoje.lucro, depois: nova.lucro, formato: emMi, tom: tomDe(nova.lucro - hoje.lucro, false), nota: 'Depois do imposto de renda.' },
          { rotulo: 'Preço para quem não credita', antes: pf.hoje, depois: pf.novo, formato: reais, tom: tomDe(pf.novo - pf.hoje), nota: 'Por R$\u00a0100 de prêmio de hoje. O IOF é do cliente e acaba.' },
          { rotulo: 'Caixa gerado no ano', antes: x.hoje.caixa_do_ano, depois: x.nova.caixa_do_ano, formato: emMi, tom: tomDe(x.nova.caixa_do_ano - x.hoje.caixa_do_ano, false), nota: 'Tudo o que entra menos tudo o que sai.' },
        ]}
      />
      <div className="mesa">
        <Painel mudou={mudou} voltar={voltar} aoVivo={[['Tributo', mi(a.a_recolher)], ['Lucro', mi(nova.lucro)], ['Preço PF', reais(pf.novo)]]}>
          <div>
            <Escolher
              titulo="O que fica igual a hoje" valor={c.reajuste} mudar={(reajuste) => mudar({ reajuste })}
              opcoes={[[0, 'O prêmio'], ...(cabe ? [[neutro, 'O lucro'] as const] : []), [REAJUSTE_MAXIMO, 'O que o cliente paga']]}
            />
            <Controle
              rotulo="Reajuste do prêmio" valor={c.reajuste} max={REAJUSTE_MAXIMO} passo={0.01} formato={doPremio} mudar={(reajuste) => mudar({ reajuste })}
              marca={cabe ? { valor: neutro, nome: 'lucro igual' } : undefined}
              dica={cabe ? `Com ${doPremio(neutro)}, o lucro volta ao de hoje. Com ${doPremio(REAJUSTE_MAXIMO)}, quem não credita paga o mesmo que paga com IOF.` : `Com ${doPremio(REAJUSTE_MAXIMO)}, quem não credita paga o mesmo que paga hoje com IOF.`}
            />
          </div>
          <div><Escolher className="anos" titulo="Ano" valor={c.ano} opcoes={ANOS.map((ano) => [ano, String(ano)] as const)} mudar={(ano) => mudar({ ano })} /></div>
          <div>
            <Controle rotulo="Prêmio que vem de empresas" valor={c.pj} min={5} max={95} passo={5} formato={porcento} mudar={(pj) => mudar({ pj })} />
            <Controle rotulo="Empresas que creditam" valor={c.credita} min={5} max={95} passo={5} formato={porcento} mudar={(credita) => mudar({ credita })} dica="Lucro real, presumido e Simples híbrido." />
          </div>
          <Dobra titulo="Mais duas hipóteses">
            <Controle rotulo="Indenização da empresa" valor={c.indenizacao} min={50} max={200} passo={5} formato={porcento} mudar={(indenizacao) => mudar({ indenizacao })} dica="Comparada com a da pessoa física, por real de prêmio." />
            <Controle rotulo="Comissão da empresa" valor={c.comissao} min={50} max={150} passo={5} formato={porcento} mudar={(comissao) => mudar({ comissao })} dica="Comparada com a da pessoa física, por real de prêmio." />
          </Dobra>
        </Painel>

        <Bloco titulo={`Por que o tributo ${direcao}`} intro={`A apuração passa da competência para o caixa, e a alíquota passa de ${taxa(pis_cofins_companhia)} para ${taxa(aliquotaFinanceira(c.ano).total)}. O IOF não entra nesta conta, porque é do cliente.`}>
          <Cascata
            titulo="Degraus entre o PIS e a Cofins de hoje e o IBS e a CBS do ano"
            formato={mi}
            degraus={[
              { nome: 'PIS e Cofins de hoje', valor: a.pis_cofins_hoje, tipo: 'total' },
              ...motivos.map((m) => ({ ...m, tom: tomDe(m.valor) })),
              { nome: 'IBS e CBS do ano', valor: a.a_recolher, tipo: 'total' },
            ]}
          />
          <p><Ir para="dere/mes" abrir={abrir} className="elo">Ver a mesma conta mês a mês, na DeRE</Ir></p>
          <Regras regras={['pis-cofins-de-hoje', 'da-competencia-ao-caixa', 'base-e-a-margem', 'sinistro-conforme-segurado', 'rendimento-das-reservas', 'aliquota-geral']} />
        </Bloco>

        <Bloco titulo="Quem ganha e quem perde com esse preço" intro={`O cliente deixa de pagar ${milhoes(a.iof_hoje)} de IOF, que a companhia só repassava. O preço decide quem fica com essa diferença.`}>
          <Divergente
            subirEBom
            titulo="Efeito do ano para clientes e companhia"
            desce="Perde"
            sobe="Ganha"
            itens={[
              { id: 'clientes', nome: 'Clientes', nota: 'O que deixam de pagar, já contado o crédito das empresas', valor: r.ganho_dos_clientes, texto: comSinal(r.ganho_dos_clientes, mi) },
              { id: 'companhia', nome: 'Companhia', nota: 'Lucro depois do imposto de renda', valor: r.ganho_da_companhia, texto: comSinal(r.ganho_da_companhia, mi) },
            ]}
          />
          <Tabela
            titulo={`O que cada cliente paga por R$ 100 de prêmio de hoje, em ${c.ano}`}
            linhas={clientes}
            chave={(g) => g.grupo}
            colunas={[
              { nome: 'Cliente', valor: (g) => <>{NOMES_GRUPO[g.grupo][0]}<small>{NOMES_GRUPO[g.grupo][1]}</small></> },
              { nome: 'Parte do prêmio', numero: true, valor: (g) => pct(g.premio / totalPremio, 0) },
              { nome: 'Hoje, com IOF', numero: true, valor: (g) => reais(g.hoje) },
              { nome: 'Regra nova, depois do crédito', numero: true, valor: (g) => <b>{reais(g.novo)}</b> },
              { nome: 'Diferença', numero: true, valor: (g) => <Dif valor={g.novo - g.hoje} tom={tomDe(g.novo - g.hoje)} /> },
            ]}
          />
          <Regras regras={['iof-de-hoje', 'credito-do-segurado', 'regime-regular-credita']} />
        </Bloco>

        <Bloco titulo="Onde cabe reajuste" intro="Quem paga 7,38% de IOF ganha espaço no preço quando ele acaba. Quem paga 0,38% ou nada sente o reajuste inteiro. O tributo da companhia está por R$ 100 de prêmio em cada contrato de exemplo.">
          <Tabela
            linhas={ESPACO_POR_PRODUTO}
            chave={(p) => p.id}
            empilha={false}
            colunas={[
              { nome: 'Produto', valor: (p) => <><Ir para={telaDoContrato('seguradora', p.id)} abrir={abrir}>{p.nome}</Ir>{p.nova < 0 && <small>Sinistro maior que o prêmio</small>}</> },
              { nome: 'IOF que acaba', numero: true, valor: (p) => (p.iof ? taxa(p.iof) : 'Não paga') },
              { nome: 'Hoje', numero: true, valor: (p) => reais(p.hoje) },
              { nome: 'Regra nova', numero: true, valor: (p) => <b>{reais(p.nova)}</b> },
            ]}
          />
        </Bloco>

        <Bloco titulo="Ano a ano até 2033" intro="A alíquota do seguro sobe a partir de 2029. A tabela mantém o prêmio de hoje e mostra o reajuste que devolveria o lucro em cada ano.">
          <AnoAAno c={adiada} />
        </Bloco>

        <Bloco titulo="As contas por trás">
          <Dobra titulo="Do lucro de hoje ao lucro novo" nota="Degrau por degrau, até o imposto de renda">
            <Cascata
              titulo="Degraus entre o lucro de hoje e o da regra nova"
              formato={mi}
              degraus={[
                { nome: 'Lucro de hoje', valor: hoje.lucro, tipo: 'total' },
                { nome: 'PIS e Cofins acabam', valor: a.pis_cofins_hoje },
                { nome: 'IBS e CBS sobre o que entrou', valor: -a.tributo },
                { nome: 'Compras com crédito', nota: `${pct(PREMISSAS.fracao_regular, 0)} das compras vêm do regime regular`, valor: a.credito_compras },
                { nome: 'Tributo que espera na provisão', nota: 'Chega ao resultado quando o risco correr', valor: x.nova.tributo_na_provisao },
                ...(c.reajuste
                  ? [
                      { nome: 'Prêmio reajustado', valor: nova.premios_ganhos - hoje.premios_ganhos + a.tributo - x.nova.tributo_na_provisao },
                      { nome: 'Comissão sobre o reajuste', valor: nova.comissoes - hoje.comissoes },
                    ]
                  : []),
                { nome: 'Imposto de renda e contribuição social', valor: nova.ir - hoje.ir },
                { nome: 'Lucro na regra nova', valor: nova.lucro, tipo: 'total' },
              ]}
            />
          </Dobra>
          <Dobra titulo="Demonstração do resultado" nota="Em R$ mil, hoje e na regra nova">
            <p>Na regra nova, IBS e CBS saem do prêmio antes de ele virar receita. Por isso os prêmios ganhos diminuem, e a linha de tributos também.</p>
            <Tabela
              linhas={[...LINHAS_DRE]}
              chave={([k]) => k}
              total={([k]) => k === 'antes_do_ir' || k === 'lucro'}
              colunas={[
                { nome: 'Linha', valor: ([, nome]) => nome },
                { nome: 'Hoje', numero: true, valor: ([k]) => milhares(hoje[k]) },
                { nome: 'Regra nova', numero: true, valor: ([k]) => milhares(nova[k]) },
                { nome: 'Diferença', numero: true, valor: ([k]) => milhares(nova[k] - hoje[k]) },
              ]}
            />
          </Dobra>
          <Dobra titulo="Balanço no fim do ano" nota="Em R$ mil, com o tributo de um mês a recolher">
            <div className="duas">
              {([['Ativo', LINHAS_ATIVO, 'ativo'], ['Passivo e patrimônio', LINHAS_PASSIVO, 'passivo']] as const).map(([titulo, linhas, lado]) => {
                const [h, n] = [x.hoje.balanco[lado] as Record<string, number>, x.nova.balanco[lado] as Record<string, number>];
                return (
                  <Tabela
                    key={lado}
                    titulo={titulo}
                    linhas={[...linhas.map(([k, nome]) => ({ nome: nome as string, h: h[k], n: n[k], total: false })), { nome: 'Total', h: soma(h), n: soma(n), total: true }]}
                    chave={(l) => l.nome}
                    total={(l) => l.total}
                    empilha={false}
                    colunas={[{ nome: 'Conta', valor: (l) => l.nome }, { nome: 'Hoje', numero: true, valor: (l) => milhares(l.h) }, { nome: 'Regra nova', numero: true, valor: (l) => milhares(l.n) }]}
                  />
                );
              })}
            </div>
          </Dobra>
          <Dobra titulo="O crédito nos dois sentidos" nota="O que a companhia toma e o que ela concede">
            <ul className="pontos">
              <li><b>Toma {milhoes(a.credito_compras)}</b> nas compras de serviços, instalações e publicidade. Comissão, indenização e resseguro não dão crédito.</li>
              <li><b>Concede {milhoes(x.carteira.credito_concedido)}</b> às empresas que creditam, sobre {milhoes(comCredito.premio)} de prêmio.</li>
            </ul>
            <p><Ir para="contratos/creditos" abrir={abrir}>Ver gasto por gasto o que reduz a base e o que dá crédito</Ir></p>
          </Dobra>
          <Dobra titulo="Hipóteses desta conta" nota="O que a plataforma supôs">
            <ul className="pontos">
              <li>{AVISO_COMPANHIA}</li>
              <li>As vendas ficam iguais. A conta não supõe cliente novo nem perdido por causa do preço.</li>
              <li>Todo o prêmio paga IOF de {pct(PREMISSAS.iof, 2)} hoje, como no automóvel.</li>
              <li>A comissão é uma porcentagem do prêmio e sobe junto com o reajuste.</li>
              <li>IR e contribuição social levam {pct(PREMISSAS.ir_efetivo, 0)} do lucro. Os fornecedores do regime regular são {pct(PREMISSAS.fracao_regular, 0)} das compras.</li>
              <li>Doze meses completos na regra nova, sem prêmio antigo. Em 2027 a cobrança começa em março, e a DeRE mês a mês mostra essa virada.</li>
            </ul>
            <Regras regras={['companhia-gcs', 'exemplos-ficticios', 'premio-ganho']} />
          </Dobra>
        </Bloco>

        <Aviso titulo="O que esta conta deixa de fora">
          <p>O tributo da comissão. Se a companhia somar os 8,85% a todas as comissões, o gasto sobe até {comissoes} por ano, em parte compensado pela dedução. Também ficam de fora a adaptação de sistemas e as apólices antigas que atravessam março.</p>
          <p>O PIS e a Cofins de importação. Hoje a companhia paga {pct(IMPORTACAO_NO_RESSEGURO, 2)} do prêmio que cede a resseguradora com sede no exterior, e isso acaba em março.</p>
          <Regras regras={['resseguro-ao-exterior-hoje']} />
        </Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'dere/mes', texto: 'Doze balancetes, com a base de cada mês, a CBS e o IBS.' },
          { para: 'executivo/decisoes/seguradora', texto: 'Sete escolhas que mudam estes números, com prazo e responsável.' },
          { para: 'contratos/seguro', nome: 'Um contrato do início ao fim', texto: 'Doze seguros, da proposta ao último sinistro.' },
        ]}
      />
    </Pagina>
  );
}
