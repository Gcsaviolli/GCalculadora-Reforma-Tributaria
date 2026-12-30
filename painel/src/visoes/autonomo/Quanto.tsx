import { Dif, Divisao, Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Aviso, Bloco, BotaoCompartilhar, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { altaDoInss, caminhoDe, compararMes, ESTIMADO_EM_2027, hojeDe, linhasDoMes, NOMES_CAMINHO, servicoDe } from '../../comum/mes';
import { comSinal, reais, taxa } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { salarioMinimo } from '../../motor/autonomo';
import { r2 } from '../../motor/base';
import { aliquotaDoServico, type Servico } from '../../motor/regras';
import { Hipoteses, hipotesesEmTexto, inteiro, useMes } from './Hipoteses';

const REGRAS_DA_ALIQUOTA: Record<Servico, string[]> = {
  corretagem: ['aliquota-da-corretagem'],
  comum: ['aliquota-geral', 'vistoria-regulacao-e-pericia'],
  com_conselho: ['profissoes-com-reducao', 'aliquota-geral'],
};

export function Quanto({ abrir }: { abrir: Abrir }) {
  const cenario = useMes('quanto');
  const m = cenario.valores;
  const caminho = caminhoDe(m);
  const servico = servicoDe(m);
  const corretagem = servico === 'corretagem';
  const [aliquota] = aliquotaDoServico(servico, 2027);
  const nova = compararMes(m)[caminho]!;
  const hoje = hojeDe(m, caminho);
  const muda = r2(nova.sobra - hoje.sobra);
  const destaca = nova.ibs_cbs > 0;
  const alta = altaDoInss(m, caminho);
  const tributos = (r: typeof nova) => r2(r.comissao - r.sobra - r.contador);
  const linhas = linhasDoMes(nova, m.dentro === 1, corretagem ? undefined : 'Preço combinado').map((l, i) => ({ ...l, hoje: linhasDoMes(hoje, false)[i].valor }));
  const [guiaHoje, guiaNova] = [hoje, nova].map((r) => linhasDoMes(r, m.dentro === 1).find((l) => l.id === 'guia')!.valor);
  const parte = (id: string) => -linhas.find((l) => l.id === id)!.valor;
  const [somado, mantido] = (['fora', 'dentro'] as const).map((modo) => compararMes(m, 2027, modo)[caminho]!);
  const naConta = r2(nova.pago_pela_companhia - (caminho === 'pf' ? nova.inss + nova.ir : 0));

  return (
    <Pagina
      titulo={`Sobram ${reais(nova.sobra)} por mês${Math.abs(muda) < 0.01 ? ', o mesmo de hoje' : `, ${reais(Math.abs(muda))} a ${muda > 0 ? 'mais' : 'menos'}`}`}
      guia={`${corretagem ? 'Comissão' : 'Serviços'} de ${inteiro(m.comissao)}, ${caminho === 'pf' ? 'como pessoa física' : `no ${NOMES_CAMINHO[caminho]}`}${destaca ? `, com a companhia ${m.dentro ? 'mantendo o total que paga hoje' : 'somando o tributo'}` : ''}. Conta com ${hipotesesEmTexto(m)}.`}
      acoes={<>{corretagem ? <Ir para="autonomo/regime" abrir={abrir} className="botao">Comparar com os outros regimes</Ir> : <Ir para="autonomo/caso/prestador" abrir={abrir} className="botao">O que fazer até março</Ir>}<BotaoCompartilhar titulo={corretagem ? 'Quanto sobra da comissão' : 'Quanto sobra do serviço'} /></>}
    >
      <Numeros
        itens={[
          { rotulo: 'Sobra no mês', antes: hoje.sobra, depois: nova.sobra, formato: reais, tom: tomDe(muda, false), diferenca: comSinal(muda), nota: caminho === 'pf' ? 'Depois de ISS, INSS e IR.' : 'Depois dos tributos, do INSS e do contador.' },
          { rotulo: 'Vai para tributos', antes: tributos(hoje), depois: tributos(nova), formato: reais, tom: tomDe(tributos(nova) - tributos(hoje)), nota: 'Com o INSS, que conta para a aposentadoria.' },
          { rotulo: 'A companhia paga', antes: hoje.pago_pela_companhia, depois: nova.pago_pela_companhia, formato: reais, tom: tomDe(nova.pago_pela_companhia - hoje.pago_pela_companhia), nota: destaca && !m.dentro ? `${corretagem ? 'A comissão' : 'O preço'} mais CBS e IBS.` : 'O total da nota.' },
        ]}
      />
      <div className="mesa">
        <Hipoteses cenario={cenario} aoVivo={[['Hoje', inteiro(hoje.sobra)], ['Desde março', inteiro(nova.sobra)]]} abrir={abrir} />
        <Bloco titulo="Para onde vai o que a companhia paga">
          <Divisao
            titulo={`Um mês desde março, de um total de ${reais(nova.pago_pela_companhia)}`}
            formato={reais}
            fatias={[
              { nome: 'Sobra', valor: nova.sobra, cor: 'nova' },
              { nome: 'INSS', nota: caminho === 'pf' ? 'a companhia desconta antes de pagar' : 'sobre o pró-labore', valor: parte('inss'), cor: 'nova-suave' },
              { nome: linhas.find((l) => l.id === 'ir')!.nome, valor: parte('ir'), cor: 'apoio' },
              { nome: 'ISS', valor: parte('iss'), cor: 'hoje' },
              { nome: linhas.find((l) => l.id === 'guia')!.nome, valor: parte('guia'), cor: 'hoje' },
              { nome: 'CBS e IBS', nota: m.dentro ? `saem de dentro ${corretagem ? 'da comissão' : 'do preço'}` : 'somados pela companhia, só passam pela conta', valor: parte('cbs'), cor: 'texto' },
              { nome: 'Contador', valor: parte('contador'), cor: 'hoje-suave' },
            ].filter((f) => f.valor > 0)}
          />
        </Bloco>
        <Bloco titulo="A conta, linha por linha">
          <Tabela
            empilha={false}
            linhas={[...linhas.filter((l) => l.valor || l.hoje), { id: 'sobra', nome: 'Sobra no mês', valor: nova.sobra, hoje: hoje.sobra }]}
            chave={(l) => l.id}
            total={(l) => l.id === 'sobra'}
            colunas={[
              { nome: 'Linha', valor: (l) => l.nome },
              { nome: 'Hoje', numero: true, valor: (l) => (l.hoje ? reais(l.hoje) : '0') },
              { nome: 'Desde março', numero: true, valor: (l) => (l.valor ? reais(l.valor) : '0') },
            ]}
          />
          {alta > 0 && <p className="apoio">O INSS sobe {reais(alta)} porque o salário mínimo passa de {reais(salarioMinimo(2026), 0)} para {reais(salarioMinimo(2027), 0)}. Isso não vem da reforma.</p>}
          {caminho === 'hibrido' && <p className="apoio">O Simples híbrido não existe hoje. A coluna de hoje é a do Simples com tudo no DAS, em que a guia é de {reais(-guiaHoje)}. No híbrido, ela fica em {reais(-guiaNova)}, porque CBS e IBS saem dela.</p>}
          <Regras regras={['conta-do-autonomo', ...(caminho === 'pf' ? ['inss-retido-do-autonomo', 'ir-mensal-2026', 'ir-retido-da-comissao', 'iss-do-municipio'] : caminho === 'presumido' ? ['presumido-ir-e-csll', 'pis-cofins-presumido', 'lucro-sem-ir'] : ['simples-aliquota', 'inss-da-empresa-no-das', 'lucro-sem-ir']), ...(destaca ? [...REGRAS_DA_ALIQUOTA[servico], 'iss-fora-da-base'] : [])]} />
        </Bloco>
        {destaca && (
          <Bloco titulo={corretagem ? 'Quando a comissão cair na conta' : 'Quando o pagamento cair na conta'} intro={`O tributo entra junto com ${corretagem ? 'a comissão' : 'o preço'} e só vence no mês seguinte. Separar na hora evita gastar o que não é de quem recebeu.`}>
            <ul className="contas-lado">
              <li><b className="numero">{reais(naConta)}</b><span>É o que cai na conta em março{caminho === 'pf' ? ', já sem o INSS e o IR que a companhia desconta' : ''}.</span></li>
              <li><b className="numero">{reais(nova.ibs_cbs)}</b><span>É de CBS e IBS. Separar {reais((nova.ibs_cbs / naConta) * 100)} de cada R$&nbsp;100 que entrarem. O de março, pago de uma vez, vence em 30/04/2027.</span></li>
              {nova.iss > 0 && <li><b className="numero">{reais(nova.iss)}</b><span>É de ISS, pago no prazo da prefeitura. Em algumas cidades a companhia já desconta.</span></li>}
              {nova.ir_que_volta > 0 && <li><b className="numero">{reais(nova.ir_que_volta)}</b><span>É o IR que pode voltar na declaração do ano. A companhia desconta sem tirar o ISS, e o livro-caixa corrige isso. Não está na conta acima.</span></li>}
            </ul>
            <Regras regras={['prazo-de-pagamento', 'sem-retencao-na-comissao', ...(nova.ir_que_volta > 0 ? ['ir-retido-da-comissao'] : [])]} />
          </Bloco>
        )}
        {destaca && (
          <Bloco
            titulo="A pergunta que vale dinheiro"
            intro={corretagem ? 'A lei não diz se a comissão combinada já tem o tributo dentro. Quem decide é a conversa com cada companhia.' : 'A lei não diz se o preço combinado já tem o tributo dentro. A companhia recupera o que vier destacado na nota, e esse é o argumento para somar.'}
          >
            <Tabela
              linhas={[['Se ela somar o tributo', somado], ['Se ela mantiver o total de hoje', mantido]] as [string, typeof somado][]}
              chave={([nome]) => nome}
              colunas={[
                { nome: 'A resposta da companhia', valor: ([nome]) => nome },
                { nome: 'Valor da nota', numero: true, valor: ([, r]) => reais(r.pago_pela_companhia) },
                { nome: 'Sobra no mês', numero: true, valor: ([, r]) => <b>{reais(r.sobra)}</b> },
                { nome: 'Comparado com hoje', numero: true, valor: ([, r]) => <Dif valor={r2(r.sobra - hoje.sobra)} tom={tomDe(r2(r.sobra - hoje.sobra), false)} /> },
              ]}
            />
            <p><Ir para="autonomo/cliente/companhia" abrir={abrir} className="elo">Copiar a mensagem para a companhia</Ir></p>
            <Regras regras={['somado-ou-contido', ...(corretagem ? [] : ['vistoria-regulacao-e-pericia'])]} />
          </Bloco>
        )}
        <Aviso titulo="O que esta conta usa de 2026"><p>{ESTIMADO_EM_2027} Um mês comum, sem 13º, férias nem despesa de livro-caixa.</p></Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          ...(corretagem
            ? [
                { para: 'autonomo/regime', texto: 'A comissão em que abrir empresa passa a compensar.' },
                { para: 'autonomo/nota', texto: `Os campos da nota de ${taxa(aliquota)}, preenchidos.` },
                { para: 'autonomo/caso', nome: 'O que fazer até março', texto: 'A lista de tarefas de cada caso, com prazo.' },
              ]
            : [
                { para: 'autonomo/cliente/companhia', nome: 'Mensagem para a companhia', texto: `Pedir por escrito que os ${taxa(aliquota)} entrem além do preço.` },
                { para: 'geral/credito/pf-contribuinte', nome: 'O que dá crédito', texto: 'O que o autônomo recupera nas compras do trabalho.' },
                { para: 'geral/iss', texto: 'A alíquota da cidade, que sai da base de CBS e IBS.' },
              ]),
        ]}
      />
    </Pagina>
  );
}
