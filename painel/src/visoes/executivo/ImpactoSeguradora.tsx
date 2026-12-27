import type { ReactNode } from 'react';
import { Controle, Escolher } from '../../componentes/controles';
import { Cascata, Dif, Divergente, Divisao, emMi, mi, milhoes, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Aviso, Bloco, BotaoCompartilhar, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { useCenario } from '../../comum/cenario';
import { AVISO_COMPANHIA, LINHAS_ATIVO, LINHAS_DRE, LINHAS_PASSIVO, NOMES_GRUPO, PREMISSAS } from '../../comum/companhia';
import { custoPor100, DIFERENCA_POR_PRODUTO, IMPORTACAO_NO_RESSEGURO, LIMITES_SEGURADORA, numerosDaSeguradora, SEGURADORA, seguradoraCom } from '../../comum/executivo';
import { comSinal, milhares, pct, reais } from '../../comum/formato';
import { baixarCsv } from '../../comum/levar';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { aliquotaFinanceira, ANOS } from '../../motor/regras';
import { Painel } from '../../componentes/Painel';

const porcento = (v: number) => `${v}%`;
const soma = (l: Record<string, number>) => Object.values(l).reduce((s, v) => s + v, 0);

export function ImpactoSeguradora({ troca, abrir }: { troca: ReactNode; abrir: Abrir }) {
  const { valores: c, mudar, mudou, voltar } = useCenario('seguradora', { visao: 'executivo', aba: 'impacto' }, SEGURADORA, LIMITES_SEGURADORA);
  const r = seguradoraCom(c);
  const x = r.companhia;
  const [hoje, nova] = [x.hoje.dre, x.nova.dre];
  const a = x.apuracao;
  const [pf, , comCredito] = x.carteira.grupos;
  const preco = custoPor100(pf);
  const anos = ANOS.map((ano) => ({ ano, r: ano === c.ano ? r : seguradoraCom({ ...c, ano }) }));
  const direcao = a.a_recolher < a.hoje ? 'cai' : 'sobe';
  const ganho = r.ganho_dos_clientes + r.ganho_da_companhia + r.aumento_do_ir;
  const clientes = x.carteira.grupos.map((g) => ({ ...g, ...custoPor100(g) }));
  const totalPremio = x.carteira.grupos.reduce((s, g) => s + g.premio, 0);
  const comissoes = numerosDaSeguradora(c, r).tributo_das_comissoes.valor;

  const planilha = () =>
    baixarCsv('gcs-seguradora-hoje-e-regra-nova', [
      ['GCS Seguradora, exemplo fictício. Hoje e na regra nova', String(c.ano)],
      ['Linha', 'Hoje', 'Regra nova', 'Diferença'],
      ['Tributo do ano', a.hoje, a.a_recolher, a.a_recolher - a.hoje],
      ['Caixa gerado no ano', x.hoje.caixa_do_ano, x.nova.caixa_do_ano, x.nova.caixa_do_ano - x.hoje.caixa_do_ano],
      ...LINHAS_DRE.map(([k, nome]) => [nome, hoje[k], nova[k], nova[k] - hoje[k]]),
      ...LINHAS_ATIVO.map(([k, nome]) => [`Ativo: ${nome}`, x.hoje.balanco.ativo[k], x.nova.balanco.ativo[k], x.nova.balanco.ativo[k] - x.hoje.balanco.ativo[k]]),
      ...LINHAS_PASSIVO.map(([k, nome]) => [`Passivo: ${nome}`, x.hoje.balanco.passivo[k], x.nova.balanco.passivo[k], x.nova.balanco.passivo[k] - x.hoje.balanco.passivo[k]]),
      ...clientes.map((g) => [`Preço por R$ 100 de prêmio: ${NOMES_GRUPO[g.grupo][0]}`, g.hoje, g.novo, g.novo - g.hoje]),
    ]);

  return (
    <Pagina
      troca={troca}
      titulo={`O tributo do ano ${direcao} de ${reais(a.hoje / 1e6, 1)} para ${milhoes(a.a_recolher)}`}
      guia={`A GCS Seguradora é fictícia e vende ${milhoes(453_030_000, 0)} de seguro por ano. Mude as hipóteses e veja o efeito em tributo, lucro, preço e caixa.`}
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
          { rotulo: 'Tributo do ano', antes: a.hoje, depois: a.a_recolher, formato: emMi, tom: tomDe(a.a_recolher - a.hoje), nota: 'IOF, PIS e Cofins hoje. IBS e CBS na regra nova.' },
          { rotulo: 'Lucro do ano', antes: hoje.lucro, depois: nova.lucro, formato: emMi, tom: tomDe(nova.lucro - hoje.lucro, false), nota: 'Depois do imposto de renda.' },
          { rotulo: 'Preço para quem não credita', antes: preco.hoje, depois: preco.novo, formato: reais, tom: tomDe(preco.novo - preco.hoje), nota: 'Pessoa física, por R$\u00a0100 de prêmio de hoje, com o tributo.' },
          { rotulo: 'Caixa gerado no ano', antes: x.hoje.caixa_do_ano, depois: x.nova.caixa_do_ano, formato: emMi, tom: tomDe(x.nova.caixa_do_ano - x.hoje.caixa_do_ano, false), nota: 'Tudo o que entra menos tudo o que sai.' },
        ]}
      />
      <div className="mesa">
        <Painel mudou={mudou} voltar={voltar} aoVivo={[['Tributo', mi(a.a_recolher)], ['Lucro', mi(nova.lucro)], ['Preço PF', reais(preco.novo)]]}>
          <div>
            <Controle
              rotulo="Parte do ganho que vira desconto" valor={c.repasse} max={100} passo={5} formato={porcento} mudar={(repasse) => mudar({ repasse })}
              dica={c.repasse ? `O prêmio cai ${pct(r.reducao_do_premio)}. Em 100%, o lucro volta ao de hoje.` : `O prêmio não muda. O desconto máximo sem perder lucro é de ${pct(r.reducao_limite)}.`}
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

        <Bloco titulo="Quem fica com o ganho" intro={`São ${milhoes(ganho)} por ano. Vêm do tributo menor e do crédito de ${milhoes(x.carteira.credito_concedido)} que as empresas seguradas recuperam.`}>
          <Divisao
            titulo="Divisão do ganho no cenário escolhido"
            formato={milhoes}
            fatias={[
              { nome: 'Clientes', valor: r.ganho_dos_clientes, nota: 'Pagam menos, já contado o crédito das empresas', cor: 'nova' },
              { nome: 'Companhia', valor: r.ganho_da_companhia, nota: 'Lucro a mais, depois do imposto de renda', cor: 'nova-suave' },
              { nome: 'Imposto de renda e contribuição social', valor: r.aumento_do_ir, nota: 'Lucro maior paga mais IR', cor: 'hoje' },
            ]}
          />
          {r.queda_da_comissao > 0 && <p className="apoio">A comissão é uma porcentagem do prêmio. Com esse desconto, os corretores recebem {milhoes(r.queda_da_comissao)} a menos por ano.</p>}
          <Regras regras={['iof-de-hoje', 'pis-cofins-de-hoje', 'base-e-a-margem', 'aliquota-geral']} />
        </Bloco>

        <Bloco titulo="Do lucro de hoje ao lucro novo" intro="PIS e Cofins saem da despesa e as compras passam a dar crédito. O IOF não aparece aqui, porque hoje ele é cobrado do cliente e não passa pelo resultado.">
          <Cascata
            titulo="Degraus entre o lucro de hoje e o da regra nova"
            formato={mi}
            degraus={[
              { nome: 'Lucro de hoje', valor: hoje.lucro, tipo: 'total' },
              { nome: 'PIS e Cofins acabam', valor: a.pis_cofins_hoje },
              { nome: 'Compras com crédito', nota: `${pct(PREMISSAS.fracao_regular, 0)} das compras vêm do regime regular`, valor: a.credito_compras },
              ...(c.repasse ? [{ nome: 'Desconto no prêmio', valor: nova.premios_ganhos - hoje.premios_ganhos }, { nome: 'Comissão sobre prêmio menor', valor: nova.comissoes - hoje.comissoes }] : []),
              { nome: 'Imposto de renda e contribuição social', valor: nova.ir - hoje.ir },
              { nome: 'Lucro na regra nova', valor: nova.lucro, tipo: 'total' },
            ]}
          />
        </Bloco>

        <Bloco titulo="O preço para cada cliente" intro={`Quanto cada um paga por R$ 100 de prêmio de hoje, com o tributo e já sem o crédito que recupera, em ${c.ano}.`}>
          <Tabela
            linhas={clientes}
            chave={(g) => g.grupo}
            colunas={[
              { nome: 'Cliente', valor: (g) => <>{NOMES_GRUPO[g.grupo][0]}<small>{NOMES_GRUPO[g.grupo][1]}</small></> },
              { nome: 'Parte do prêmio', numero: true, valor: (g) => pct(g.premio / totalPremio, 0) },
              { nome: 'Paga hoje', numero: true, valor: (g) => reais(g.hoje) },
              { nome: 'Regra nova', numero: true, valor: (g) => <b>{reais(g.novo)}</b> },
              { nome: 'Diferença', numero: true, valor: (g) => <Dif valor={g.novo - g.hoje} tom={tomDe(g.novo - g.hoje)} /> },
            ]}
          />
          <Regras regras={['sinistro-conforme-segurado', 'credito-do-segurado', 'regime-regular-credita']} />
        </Bloco>

        <Bloco titulo="O efeito muda com o produto" intro="Diferença no que o cliente paga por R$ 100 de prêmio, já sem o crédito que ele recupera, em 12 contratos completos. Quem paga 7,38% de IOF hoje tende a pagar menos. Quem não paga IOF tende a pagar mais. Toque no nome para ver o contrato.">
          <Divergente
            titulo="Diferença do preço por produto"
            desce="Fica mais barato"
            sobe="Fica mais caro"
            itens={DIFERENCA_POR_PRODUTO.map((p) => ({ id: p.id, nome: <Ir para={telaDoContrato('seguradora', p.id)} abrir={abrir}>{p.nome}</Ir>, nota: p.credita ? 'cliente toma crédito' : undefined, valor: p.diferenca, texto: comSinal(p.diferenca) }))}
          />
        </Bloco>

        <Bloco titulo="Ano a ano até 2033" intro="A alíquota do seguro sobe a partir de 2029. As outras hipóteses ficam iguais.">
          <Tabela
            empilha={false}
            linhas={anos}
            chave={(l) => String(l.ano)}
            total={(l) => l.ano === c.ano}
            colunas={[
              { nome: 'Ano', valor: (l) => l.ano },
              { nome: 'Alíquota', numero: true, valor: (l) => pct(aliquotaFinanceira(l.ano).total, 2) },
              { nome: 'Tributo do ano', numero: true, valor: (l) => mi(l.r.companhia.apuracao.a_recolher) },
              { nome: 'Preço PF', numero: true, valor: (l) => reais(custoPor100(l.r.companhia.carteira.grupos[0]).novo) },
            ]}
          />
        </Bloco>

        <Bloco titulo="As contas por trás">
          <Dobra titulo="Demonstração do resultado" nota="Em R$ mil, hoje e na regra nova">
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
              <li>IR e contribuição social levam {pct(PREMISSAS.ir_efetivo, 0)} do lucro. Os fornecedores do regime regular são {pct(PREMISSAS.fracao_regular, 0)} das compras.</li>
              <li>Doze meses completos na regra nova. Em 2027 a cobrança começa em março.</li>
            </ul>
            <Regras regras={['companhia-gcs', 'exemplos-ficticios']} />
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
          { para: 'executivo/decisoes/seguradora', texto: 'Sete escolhas que mudam estes números, com prazo e responsável.' },
          { para: 'colaborador/seguradora', nome: 'O que cada área precisa fazer', texto: 'Onze áreas, com tarefa, prazo e exemplo resolvido.' },
          { para: 'contratos/seguro', nome: 'Um contrato do início ao fim', texto: 'Doze seguros, da proposta ao último sinistro.' },
        ]}
      />
    </Pagina>
  );
}
