import type { ReactNode } from 'react';
import { Controle, Escolher } from '../../componentes/controles';
import { Cascata, Dif, milhoes, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Aviso, Bloco, BotaoCompartilhar, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { useCenario } from '../../comum/cenario';
import { CONTRATOS_DE_RESSEGURO, IMPORTACAO_NO_RESSEGURO, LIMITES_RESSEGURADORA, RESSEGURADORA, resseguradoraCom, TIPOS } from '../../comum/executivo';
import { comSinal, pct, reais } from '../../comum/formato';
import { telaDoContrato, type Abrir } from '../../comum/rotas';
import { TIPOS_RESSEGURADORA } from '../../motor/apuracao';
import { ALIQUOTAS } from '../../motor/regras';
import { Painel } from '../../componentes/Painel';

const porcento = (v: number) => `${v}%`;
const inteiro = (x: number) => reais(x, 0);
const mil = (x: number) => (Math.abs(x) >= 10_000 ? `${reais(x / 1000, 0)}\u00a0mil` : reais(x, 0));
const total = CONTRATOS_DE_RESSEGURO.reduce((s, x) => ({ ...s, hoje: s.hoje + x.hoje, credito: s.credito + x.credito }), { hoje: 0, importacao: 0, credito: 0 });
const PELA_CEDENTE = CONTRATOS_DE_RESSEGURO.filter((l) => l.importacao).length;

export function ImpactoResseguradora({ troca, abrir }: { troca: ReactNode; abrir: Abrir }) {
  const { valores: c, mudar, mudou, voltar } = useCenario('resseguradora', { visao: 'executivo', aba: 'impacto' }, RESSEGURADORA, LIMITES_RESSEGURADORA);
  const x = resseguradoraCom(c);
  const { credito_no_pais: credita, cedente_importa: importa } = TIPOS_RESSEGURADORA[x.tipo];
  const taxa = ALIQUOTAS.regra_atual.pis_cofins_companhia;
  const antes = x.resultado_tecnico - x.hoje - x.compras;
  const depois = x.resultado_tecnico - x.compras + x.credito_compras;
  // A cedente deixa de reduzir a base com o que cedeu, menos o que recebeu de volta.
  const recuperado = 100 * (1 - c.retrocessao / 100) * (c.sinistro / 100);
  const perda = Math.max(0, 100 - recuperado) * taxa;
  const titulo = importa
    ? `O contrato fica sem tributo, e quem cede deixa de pagar ${mil(x.importacao_hoje)} por mês`
    : `O contrato fica sem tributo${credita ? (x.saldo_credor ? `, e as compras devolvem ${mil(x.saldo_credor)} por mês` : '') : ', e as compras não dão crédito'}`;
  return (
    <Pagina
      troca={troca}
      titulo={titulo}
      guia="Resseguro e retrocessão têm alíquota zero. A conta é de um mês da GCS Resseguradora, com valores redondos escolhidos por esta plataforma. Troque pelos seus."
      acoes={<><Ir para="executivo/resumo/resseguradora" abrir={abrir} className="botao">Levar para a reunião</Ir><BotaoCompartilhar titulo="Impacto da reforma na resseguradora" /></>}
    >
      <Numeros
        itens={[
          importa
            ? { rotulo: 'Quem cede paga na importação', antes: x.importacao_hoje, depois: 0, formato: mil, tom: 'bom', nota: 'PIS e Cofins de importação hoje. Alíquota zero de IBS e CBS na regra nova.' }
            : { rotulo: 'Tributo do mês sobre o contrato', antes: x.hoje, depois: 0, formato: mil, tom: tomDe(-x.hoje), nota: 'PIS e Cofins hoje. Alíquota zero de IBS e CBS na regra nova.' },
          { rotulo: 'Saldo de crédito a receber', antes: 0, depois: x.saldo_credor, formato: mil, tom: tomDe(x.saldo_credor, false), diferenca: 'Novo direito', nota: credita ? 'IBS e CBS pagos nas compras do mês.' : 'A conta só dá crédito das compras à resseguradora local.' },
          { rotulo: 'Resultado do mês, antes do IR', antes, depois, formato: (v) => milhoes(v, 2), tom: tomDe(depois - antes, false), nota: 'Prêmio retido menos sinistro, compras e tributo. Sem folha nem rendimento.' },
        ]}
      />
      <div className="mesa">
        <Painel mudou={mudou} voltar={voltar} aoVivo={[['Hoje', mil(x.hoje + x.importacao_hoje)], ['Regra nova', mil(0)], ['Crédito', mil(x.saldo_credor)]]}>
          <div>
            <Controle rotulo="Prêmio aceito no mês" valor={c.premio} min={1000} max={50_000} passo={500} formato={(v) => milhoes(v * 1000)} mudar={(premio) => mudar({ premio })} />
            <Controle rotulo="Retrocessão" valor={c.retrocessao} max={90} passo={5} formato={porcento} mudar={(retrocessao) => mudar({ retrocessao })} dica="Parte do prêmio repassada a outra resseguradora." />
            <Controle rotulo="Sinistro sobre o prêmio retido" valor={c.sinistro} max={150} passo={5} formato={porcento} mudar={(sinistro) => mudar({ sinistro })} />
          </div>
          <div>
            <Controle rotulo="Compras do mês" valor={c.compras} max={5000} passo={100} formato={(v) => mil(v * 1000)} mudar={(compras) => mudar({ compras })} dica="Serviços e sistemas, com o tributo dentro." />
            <Controle rotulo="Fornecedores do regime regular" valor={c.regulares} max={100} passo={5} formato={porcento} mudar={(regulares) => mudar({ regulares })} dica="São os que dão crédito cheio." />
          </div>
          <div><Escolher titulo="Tipo de resseguradora" valor={c.tipo} opcoes={TIPOS.map(([, nome], i) => [i, nome] as const)} mudar={(tipo) => mudar({ tipo })} /></div>
        </Painel>

        {!importa && (
          <Bloco titulo="Do resultado de hoje ao novo" intro={credita ? 'Uma despesa acaba e um crédito aparece. O crédito é dinheiro a receber, e não caixa do mês.' : 'Uma despesa acaba. O crédito das compras fica fora, porque não foi localizada orientação para a admitida.'}>
            <Cascata
              titulo="Degraus entre o resultado de hoje e o da regra nova"
              formato={mil}
              degraus={[
                { nome: 'Resultado de hoje', valor: antes, tipo: 'total' },
                { nome: 'PIS e Cofins acabam', nota: `${pct(taxa, 2)} sobre o prêmio retido menos o sinistro`, valor: x.hoje },
                ...(credita ? [{ nome: 'Crédito das compras', nota: `${c.regulares}% das compras vêm do regime regular`, valor: x.credito_compras }] : []),
                { nome: 'Resultado na regra nova', valor: depois, tipo: 'total' },
              ]}
            />
            <Regras regras={['resseguro-aliquota-zero', ...(credita ? ['resseguro-mantem-credito'] : []), 'pis-cofins-supervisionadas', ...(credita ? [] : ['admitida-paga-como-local']), 'intermediacao-hoje', 'tipos-de-resseguradora']} />
          </Bloco>
        )}

        <Bloco titulo="A companhia que cede vai pedir desconto" intro={`${importa ? 'A cedente perde uma redução e também deixa de pagar um tributo.' : 'O que a resseguradora deixa de pagar é o que a cedente deixa de reduzir.'} Quem chegar à renovação com a conta pronta negocia melhor.`}>
          <ul className="contas-lado">
            <li><b className="numero">{reais(perda)}</b><span>é o que a cedente perde a cada R$&nbsp;100 cedidos, se recuperar {reais(recuperado, 0)} em sinistro. Hoje o prêmio cedido reduz a base de PIS e Cofins dela.</span></li>
            {importa && <li><b className="numero">{reais(100 * IMPORTACAO_NO_RESSEGURO)}</b><span>é o que ela deixa de pagar de PIS e Cofins de importação nos mesmos R$&nbsp;100. Diminui o desconto que ela pode pedir.</span></li>}
            <li><b className="numero">{reais(0)}</b><span>de crédito para a cedente na regra nova. Operação com alíquota zero não dá crédito a quem compra.</span></li>
          </ul>
          <Regras regras={['resseguro-sem-credito-ao-comprador', 'resseguro-cedido', 'pis-cofins-de-hoje', ...(importa ? ['resseguro-ao-exterior-hoje'] : [])]} />
        </Bloco>

        <Bloco titulo="Sete contratos, lado a lado" intro="Cada um tem uma história completa, do prêmio ao último sinistro. Toque no nome para abrir.">
          <Tabela
            linhas={[...CONTRATOS_DE_RESSEGURO, { id: 'total', nome: 'Os sete juntos', quem: '', ...total }]}
            chave={(l) => l.id}
            total={(l) => l.id === 'total'}
            colunas={[
              { nome: 'Contrato', valor: (l) => (l.id === 'total' ? l.nome : <><Ir para={telaDoContrato('resseguradora', l.id)} abrir={abrir}>{l.nome}</Ir><small>{l.quem}</small></>) },
              { nome: 'PIS e Cofins hoje', numero: true, valor: (l) => <>{inteiro(l.hoje)}{l.importacao ? <small>pagos por quem cede</small> : null}</> },
              { nome: 'Regra nova', numero: true, valor: () => inteiro(0) },
              { nome: 'Crédito das compras', numero: true, valor: (l) => (l.credito ? <Dif valor={l.credito} tom="bom">{comSinal(l.credito, inteiro)}</Dif> : 'Sem crédito') },
            ]}
          />
          <p className="apoio">Em {PELA_CEDENTE} contratos a resseguradora opera do exterior. O PIS e a Cofins são os de importação e saem do caixa de quem cede.</p>
          <Regras regras={['admitida-paga-como-local', 'resseguro-ao-exterior-hoje', 'tipos-de-resseguradora']} />
        </Bloco>

        <Aviso titulo="O que esta conta deixa de fora">
          {credita && <p>O prazo para o dinheiro voltar. O primeiro pedido pode levar até 180 dias, e os seguintes tendem a sair em 60.</p>}
          {!importa && <p>A provisão de prêmios. A conta supõe que ela não muda no mês. Se ela aumentar, PIS e Cofins de hoje diminuem, porque o prêmio só conta quando o risco corre.</p>}
          {!importa && <p>A retrocessão ao exterior. Hoje a resseguradora paga {pct(IMPORTACAO_NO_RESSEGURO, 2)} dela em PIS e Cofins de importação, e isso acaba em março.</p>}
          <p>A comissão paga à cedente. Ela entra como parte do contrato, porque não foi localizada regra própria.</p>
          <Regras regras={[...(credita ? ['saldo-credor-da-resseguradora'] : []), ...(importa ? [] : ['premio-ganho', 'resseguro-ao-exterior-hoje']), 'comissao-a-cedente']} />
        </Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'executivo/decisoes/resseguradora', texto: 'O que decidir sobre preço, saldo de crédito e fornecedores.' },
          { para: 'colaborador/resseguradora', nome: 'O que cada área precisa fazer', texto: 'Contratos, fiscal, contabilidade e financeiro.' },
          { para: 'contratos/calcular/resseguradora', nome: 'Calcular um mês real', texto: 'Digite os seus valores e veja os lançamentos.' },
        ]}
      />
    </Pagina>
  );
}
