import dados from '@dados/gcs/seguradora.json';
import paginas from '@regras/paginas.json';
import { Lista, Origem, Secao, Selo, Selos } from '../../componentes/ui';
import type { Grau } from '../../comum/catalogos';
import { milhoes, num } from '../../comum/formato';
import { carteira, PADRAO } from '../../comum/ramos';

export function Resumo({ ir }: { ir: (id: string) => void }) {
  const x = carteira(PADRAO);
  const total = x.itens.length;
  const pontos: { titulo: string; texto: string; graus: Grau[]; aba: string; chamada: string }[] = [
    { titulo: 'A base é a margem', texto: 'A alíquota de 10,85% incide sobre o prêmio recebido menos comissão, cosseguro cedido e, se o segurado não toma crédito, sinistro pago. Despesa administrativa não reduz a base.', graus: ['norma'], aba: 'apuracao', chamada: 'Apurar um mês' },
    { titulo: `No exemplo, ${x.menores} de ${total} ramos pagam menos`, texto: `Para quem não toma crédito, o tributo dos ${total} ramos da carteira de exemplo sai de R$ ${num(x.hoje, 1)} mi para R$ ${num(x.novo, 1)} mi por ano. Automóvel puxa a queda. Habitacional e rural, sem IOF, e os ramos de pessoas, com IOF de 0,38%, sobem neste exemplo.`, graus: ['exemplo', 'estimativa'], aba: 'ramos', chamada: 'Ver ramo a ramo' },
    { titulo: 'Comissão deduz ou vira crédito', texto: 'Com nota do corretor, deduz. Se o cliente é empresa com crédito, a companhia precisa também identificá-lo na DeRE. Se o contrato não permite, a comissão gera crédito para a companhia.', graus: ['norma'], aba: 'creditos', chamada: 'Ver qual comissão' },
    { titulo: 'Sinistro depende do segurado', texto: 'Deduz quando o segurado não toma crédito. Quando toma, não deduz. Indenização em dinheiro nunca gera crédito, e o reparo contratado pela companhia está em discussão.', graus: ['norma', 'interpretacao'], aba: 'creditos', chamada: 'Ver qual sinistro' },
    { titulo: 'A DRE perde o tributo', texto: `IBS e CBS passam só pelo balanço. No exemplo da GCS Seguradora, saem ${milhoes(dados.k.pc)} de PIS e Cofins da despesa de 2027. Prêmio e índices deixam de ser comparáveis com 2026.`, graus: ['exemplo', 'projecao'], aba: 'demonstracoes', chamada: 'Ver DRE e balanço' },
    { titulo: 'O cliente empresa refaz a conta', texto: 'Ele paga IBS e CBS na fatura e recupera como crédito. Até fevereiro o IOF é custo definitivo. A comparação entre propostas passa a ser pelo prêmio sem tributo.', graus: ['norma'], aba: 'creditos', chamada: 'Simular um contrato' },
  ];
  return (
    <>
      <p className="aviso">
        <b>Janeiro e fevereiro de 2027 seguem com IOF, PIS e Cofins.</b> O STF homologou em 21/12 o acordo que adia a troca para 1º de março, e a decisão já vale. No mesmo dia o ministro Flávio Dino pediu destaque: o julgamento virtual, que tinha três votos pela confirmação, recomeça no plenário presencial, sem data marcada.{' '}
        <a href="https://www.reformatributaria.com/dino-destaque-adiamento-reforma-tributaria-stf">Portal da Reforma Tributária</a>.
      </p>
      <h2>Seis pontos para a gestão</h2>
      <Origem id="resumo" />
      <div className="colunas seis">
        {pontos.map((p) => (
          <div key={p.titulo}>
            <h3>{p.titulo}</h3>
            <p>{p.texto}</p>
            <p className="selos"><Selos graus={p.graus} /></p>
            <button type="button" className="elo" onClick={() => ir(p.aba)}>{p.chamada}</button>
          </div>
        ))}
      </div>
      <Secao titulo="Decisões antes de março">
        <p className="selos"><Selo grau="interpretacao" /><span className="apoio">Recomendações da página, tiradas das regras acima.</span></p>
        <table className="quadro tres-colunas decisoes">
          <thead><tr><th scope="col">Decisão</th><th scope="col">Área</th><th scope="col">Por que agora</th></tr></thead>
          <tbody>
            {paginas.decisoes.map((d) => (
              <tr key={d.decisao}><th scope="row">{d.decisao}</th><td data-c="Área">{d.area}</td><td className="regra">{d.motivo}</td></tr>
            ))}
          </tbody>
        </table>
      </Secao>
      <Secao titulo="Pontos ainda sem resposta oficial">
        <div className="colunas">
          <Lista itens={paginas.sem_resposta.slice(0, 3)} />
          <Lista itens={paginas.sem_resposta.slice(3)} />
        </div>
      </Secao>
    </>
  );
}
