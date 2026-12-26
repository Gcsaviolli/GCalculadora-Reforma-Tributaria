import { useState } from 'react';
import { Texto } from '../../componentes/Balao';
import { AntesDepois } from '../../componentes/graficos';
import { DeOndeVem, Secao, Segmento, Selo } from '../../componentes/ui';
import type { Grau } from '../../comum/catalogos';
import { contratoPara } from '../../comum/credito';
import { pct, reais } from '../../comum/formato';
import { lerEndereco, type Abrir } from '../../comum/rotas';
import { calcularCorretor } from '../../motor/corretor';
import { ALIQUOTAS, aliquotaCorretagem, aliquotaFinanceira } from '../../motor/regras';

const SEGURO = pct(aliquotaFinanceira(2027).total, 2);
const CORRETAGEM = pct(aliquotaCorretagem(2027), 2);
const HOJE = ALIQUOTAS.regra_atual;

const NUMEROS: { valor: string; nome: string; texto: string; grau: Grau }[] = [
  { valor: SEGURO, nome: 'Seguro', texto: 'Sobre a margem, e não sobre o prêmio inteiro.', grau: 'norma' },
  { valor: CORRETAGEM, nome: 'Corretagem', texto: 'Sobre a comissão sem o ISS.', grau: 'norma' },
  { valor: 'Zero', nome: 'Resseguro', texto: 'Quem vende mantém o crédito das compras.', grau: 'norma' },
  { valor: pct(ALIQUOTAS.aliquota_geral.total), nome: 'Compras comuns', texto: 'Oficina, sistema, publicidade. Mede o crédito.', grau: 'norma' },
  { valor: '2% a 5%', nome: 'ISS da corretagem', texto: 'Escolhido pelo município. Acaba em 2033.', grau: 'norma' },
];

/** Contrato inventado, com números redondos para acompanhar de cabeça. */
const CONTRATO = { premio: 1000, comissao: 200, resseguro: 100, indenizacao: 500 };

function Caminho() {
  const [cliente, setCliente] = useState<'pf' | 'empresa'>('pf');
  const credita = cliente === 'empresa';
  const x = contratoPara(credita, CONTRATO);
  const semIndenizacao = contratoPara(credita, { ...CONTRATO, indenizacao: 0 });
  const corretora = calcularCorretor({ comissao: CONTRATO.comissao, regime: 'presumido' })!;
  const reduz = semIndenizacao.tributo - x.tributo;
  const passos = [
    { quem: 'O cliente', valor: reais(CONTRATO.premio, 0), nome: 'de prêmio, sem o tributo', texto: `Paga também ${reais(x.tributo)} de IBS e CBS, no lugar do IOF.` },
    { quem: 'A corretora', valor: reais(CONTRATO.comissao, 0), nome: 'de comissão', texto: `Paga ${reais(x.corretagem)} de IBS e CBS e ${reais(corretora.iss)} de ISS, com ISS de 5% e fora do DAS. A comissão reduz a base da companhia.` },
    { quem: 'A resseguradora', valor: reais(CONTRATO.resseguro, 0), nome: 'de prêmio cedido', texto: 'Alíquota zero. A companhia não deduz nem credita esse valor.' },
    { quem: 'A indenização', valor: reais(CONTRATO.indenizacao, 0), nome: 'pagos no sinistro', texto: reduz ? `Reduz a base, porque o cliente não toma crédito. São ${reais(reduz)} a menos de tributo.` : 'Não reduz a base, porque o cliente toma crédito.' },
    { quem: 'A companhia', valor: reais(x.tributo), nome: 'de IBS e CBS', texto: `São ${SEGURO} sobre ${reais(x.base, 0)}, que é o que sobra ${credita ? 'depois da comissão' : 'depois da comissão e da indenização'}.` },
    { quem: 'Volta para o cliente', valor: reais(x.volta), nome: 'de crédito', texto: credita ? 'O tributo do prêmio e o da corretagem. A empresa abate do que deve.' : 'A pessoa física não recupera nada. O tributo fica no custo.', fim: true },
  ];
  return (
    <>
      <div className="controles"><Segmento titulo="Quem contrata o seguro" valor={cliente} mudar={setCliente} opcoes={[['pf', 'Pessoa física'], ['empresa', 'Empresa que toma crédito']]} /></div>
      <ol className="caminho" aria-live="polite">
        {passos.map((p) => (
          <li key={p.quem} className={p.fim ? (credita ? 'chega volta' : 'chega') : undefined}>
            <span className="quem">{p.quem}</span>
            <b>{p.valor}</b>
            <span className="apoio">{p.nome}</span>
            <p>{p.texto}</p>
          </li>
        ))}
      </ol>
      <div className="resposta caminho-total">
        <AntesDepois itens={[{ nome: 'Tributo da companhia neste contrato', antes: x.hoje, depois: x.tributo, piora: x.tributo > x.hoje }]} nota={`Hoje são ${reais(x.iof)} de IOF e ${reais(x.pisCofins)} de PIS e Cofins.${credita ? ` Na regra nova, a empresa recupera os ${reais(x.tributo)}.` : ''}`} />
        <p className="apoio"><Selo grau="exemplo" />Contrato fictício, com regra real de 2027. Sem rendimento das reservas.</p>
      </div>
    </>
  );
}

const QUEM: { nome: string; tela: string; hoje: string; nova: string; iss: string; credito: string; tipo: 'credita' | 'sem_efeito' | 'em_aberto' }[] = [
  { nome: 'Seguradora', tela: 'seguradora/vida', hoje: `IOF de até 7,38% no prêmio, mais ${pct(HOJE.pis_cofins_companhia, 2)} de PIS e Cofins`, nova: `${SEGURO} sobre a margem`, iss: 'Não paga', credito: 'Sim, das compras', tipo: 'credita' },
  { nome: 'Resseguradora local', tela: 'resseguradora/vida', hoje: `${pct(HOJE.pis_cofins_companhia, 2)} de PIS e Cofins`, nova: 'Alíquota zero', iss: 'Não paga', credito: 'Sim, vira saldo a favor', tipo: 'credita' },
  { nome: 'Corretora no Simples', tela: 'corretor/calcular', hoje: 'Tudo no DAS', nova: 'Tudo no DAS', iss: 'Dentro do DAS', credito: 'Não', tipo: 'sem_efeito' },
  { nome: 'Corretora no Simples híbrido', tela: 'corretor/calcular', hoje: 'Tudo no DAS', nova: `DAS menor, mais ${CORRETAGEM}`, iss: 'Dentro do DAS', credito: 'Sim', tipo: 'credita' },
  { nome: 'Corretora no lucro presumido', tela: 'corretor/calcular', hoje: `${pct(HOJE.pis_cofins_presumido, 2)} de PIS e Cofins`, nova: CORRETAGEM, iss: '2% a 5%', credito: 'Sim, é novidade', tipo: 'credita' },
  { nome: 'Corretora no lucro real', tela: 'corretor/calcular', hoje: `${pct(HOJE.pis_cofins_real, 2)} de PIS e Cofins, menos créditos`, nova: CORRETAGEM, iss: '2% a 5%', credito: 'Sim', tipo: 'credita' },
  { nome: 'Corretor pessoa física', tela: 'corretor/calcular', hoje: 'Sem PIS e Cofins', nova: `Nada, com receita baixa. Acima do limite, ${CORRETAGEM}`, iss: '2% a 5%, ou valor fixo', credito: 'Só se for contribuinte', tipo: 'em_aberto' },
];
const COLUNAS = ['Até fevereiro de 2027', 'De março em diante', 'ISS', 'Toma crédito?'];

const [EM_2029, EM_2032, EM_2033] = [2029, 2032, 2033].map((a) => aliquotaFinanceira(a).total);
const MARCOS = [
  { quando: 'Até 28/02/2027', texto: 'Valem IOF, PIS e Cofins. IBS e CBS aparecem na nota, sem cobrança.' },
  { quando: '1º/03/2027', texto: `Começa a cobrança: ${SEGURO} no seguro e ${CORRETAGEM} na corretagem.` },
  { quando: '2029 a 2032', texto: `O seguro sobe de ${pct(EM_2029, 2)} para ${pct(EM_2032, 2)}. O ISS diminui a cada ano.` },
  { quando: '2033', texto: `O ISS acaba. Seguro e corretagem ficam em ${pct(EM_2033, 2)}.` },
];

const PORTAS: [titulo: string, texto: string, tela: string][] = [
  ['Quem toma crédito', 'Ache o seu caso entre 13 e veja quanto volta.', 'geral/credito'],
  ['ISS por município', 'Procure a sua cidade e use a alíquota na conta.', 'geral/iss'],
  ['Seguradora', '12 seguros, da contratação ao encerramento.', 'seguradora/vida'],
  ['Uma seguradora inteira', 'Clientes PF e PJ, crédito nos dois sentidos, resultado e balanço.', 'seguradora/companhia'],
  ['Resseguradora', '7 contratos, com alíquota zero e crédito mantido.', 'resseguradora/vida'],
  ['Corretora', 'A comissão em cada regime e a nota preenchida.', 'corretor/vida'],
];

export function Resumo({ abrir }: { abrir: Abrir }) {
  return (
    <>
      <h2>Cinco números explicam quase tudo</h2>
      <p>São as alíquotas de março de 2027. O seguro e a corretagem sobem até 2033, e o ISS desaparece no caminho.</p>
      <ul className="numeros">
        {NUMEROS.map((n) => <li key={n.nome}><b>{n.valor}</b><strong>{n.nome}</strong><p>{n.texto}</p><Selo grau={n.grau} /></li>)}
      </ul>
      <Secao titulo="O caminho do dinheiro em um seguro de R$ 1.000" intro={<Texto>Troque quem contrata e acompanhe. O tipo de cliente muda a base da companhia, o valor do tributo e o crédito.</Texto>}>
        <Caminho />
      </Secao>
      <Secao titulo="Quem é quem" intro="Toque em um nome para abrir os exemplos dele.">
        <table className="quadro quem-e-quem">
          <thead><tr><th scope="col">Quem</th>{COLUNAS.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {QUEM.map((q) => (
              <tr key={q.nome}>
                <th scope="row"><button type="button" className="elo" onClick={() => abrir(lerEndereco(q.tela))}>{q.nome}</button></th>
                <td data-c={COLUNAS[0]}><span>{q.hoje}</span></td>
                <td data-c={COLUNAS[1]}><span>{q.nova}</span></td>
                <td data-c={COLUNAS[2]}><span>{q.iss}</span></td>
                <td data-c={COLUNAS[3]}><span className={`destino ${q.tipo}`}>{q.credito}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Secao>
      <Secao titulo="Quando cada coisa muda">
        <ol className="marcos">{MARCOS.map((m) => <li key={m.quando}><b>{m.quando}</b><span>{m.texto}</span></li>)}</ol>
        <button type="button" onClick={() => abrir({ visao: 'newsletter', aba: 'calendario' })}>Ver ano a ano</button>
      </Secao>
      <Secao titulo="Siga por aqui">
        <div className="escolha">
          {PORTAS.map(([titulo, texto, tela]) => <button key={tela} type="button" className="rumo" onClick={() => abrir(lerEndereco(tela))}><b>{titulo}</b><span>{texto}</span></button>)}
        </div>
      </Secao>
      <DeOndeVem ids={['base-e-a-margem', 'aliquota-do-seguro', 'aliquota-da-corretagem', 'resseguro-aliquota-zero', 'aliquota-geral', 'iss-do-municipio', 'iss-diminui', 'iof-de-hoje', 'pis-cofins-de-hoje', 'sinistro-conforme-segurado', 'credito-sobre-corretagem', 'nanoempreendedor', 'pessoa-fisica-hoje', 'inicio-em-marco', 'exemplos-ficticios']} />
    </>
  );
}
