import { useRef, useState } from 'react';
import { CampoProduto } from '../../componentes/Produtos';
import { CampoLista, CampoNumero, Guia, Linha, Origem, useNumero } from '../../componentes/ui';
import { r2 } from '../../motor/base';
import { conferirProposta, type Leitura } from '../../motor/proposta';
import { ANOS, aliquotaFinanceira } from '../../motor/regras';
import { produto, ramo } from '../../comum/catalogos';
import { num, opcoesDeAno, pct, reais } from '../../comum/formato';

const TITULOS: Record<Leitura, string> = {
  acima: 'A cobrança passa da alíquota cheia sobre o prêmio.',
  cheio: 'A cobrança é a alíquota cheia sobre o prêmio inteiro.',
  alto: 'A cobrança está acima da margem de exemplo do ramo.',
  baixo: 'A cobrança está abaixo da margem de exemplo do ramo.',
  dentro: 'A cobrança está na faixa do ramo.',
};
const PERIODOS = [['antes', 'Janeiro ou fevereiro de 2027'] as const, ...opcoesDeAno(ANOS)];
const CHEIA = aliquotaFinanceira(2027).total;

function Pedido({ texto }: { texto: string }) {
  const bloco = useRef<HTMLQuoteElement>(null);
  const [rotulo, setRotulo] = useState('Copiar pedido');
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setRotulo('Copiado');
    } catch {
      getSelection()?.selectAllChildren(bloco.current!);
      setRotulo('Selecionado, use Ctrl+C');
    }
  };
  return (
    <>
      <blockquote ref={bloco}>{texto}</blockquote>
      <button type="button" onClick={copiar}>{rotulo}</button>
    </>
  );
}

function Resposta({ codigo, premio, tributo, credito, periodo }: { codigo: string; premio: number; tributo: number; credito: boolean; periodo: string }) {
  const r = ramo(codigo);
  const iof = (premio * r.iof) / 100;
  if (!(premio > 0)) return <h3>Preencha o prêmio e o tributo da proposta.</h3>;
  if (periodo === 'antes')
    return (
      <>
        <h3>{tributo > 0 ? 'Em janeiro e fevereiro o seguro ainda não paga CBS.' : 'Certo: em janeiro e fevereiro não há CBS a cobrar.'}</h3>
        <dl>
          <Linha nome="IBS e CBS na proposta" valor={reais(tributo)} />
          <Linha nome="IOF devido pela regra atual" valor={reais(iof)} nota={`${num(r.iof, 2)}% do prêmio`} />
        </dl>
        <p className="apoio">O adiamento vale desde 21/12/2026 e ainda será julgado no plenário presencial do STF. Nota ou proposta pode trazer IBS e CBS em destaque informativo, sem cobrança.</p>
      </>
    );
  const x = conferirProposta({ premio, tributo, cenarios: r.cenarios, ano: Number(periodo), credito });
  const pedido = `Olá. Na proposta de ${r.nome.toLowerCase()} com prêmio de ${reais(premio)}, o IBS e a CBS somam ${reais(tributo)}.\nIsso equivale a aplicar ${num(x.aliquota * 100, 2)}% sobre ${pct(x.implicita)} do prêmio.\nPeço a memória de cálculo da base, com as deduções do art. 223, II, da LC 214/2025 (comissão${credito ? '' : ', indenizações'} e demais), e o valor do crédito, se houver.`;
  return (
    <>
      <h3>{TITULOS[x.leitura]}</h3>
      <dl>
        <Linha nome="Base usada na proposta" valor={`${pct(x.implicita)} do prêmio`} />
        <Linha nome="Margem de exemplo do ramo" valor={`${pct(x.media)} do prêmio`} graus={['exemplo']} nota={`de ${pct(x.minima)} a ${pct(x.maxima)} nos cinco cenários`} />
        <Linha nome="Tributo pela margem de exemplo" valor={reais(x.esperado)} graus={['estimativa']} />
        <Linha nome="Diferença na proposta" valor={reais(x.diferenca)} />
        <Linha nome="IOF que esse prêmio pagaria até fevereiro" valor={reais(iof)} graus={['norma']} />
        {credito && <Linha nome="Volta como crédito, se destacado" valor={reais(tributo)} />}
      </dl>
      <p className="apoio">A margem do ramo é inventada e mostra como a conferência funciona. O resultado é sinal para perguntar, não prova de erro. A lei apura a margem no total do mês da companhia, e não foi localizada regra que diga como dividir por apólice.</p>
      {['acima', 'cheio', 'alto'].includes(x.leitura) && <Pedido key={pedido} texto={pedido} />}
    </>
  );
}

export function Conferir() {
  const [codigo, setCodigo] = useState('0531');
  const [quem, setQuem] = useState<'pf' | 'pj'>('pf');
  const [periodo, setPeriodo] = useState('2027');
  const premio = useNumero(produto('0531').premio);
  const tributo = useNumero(r2(produto('0531').premio * CHEIA));
  const trocar = (c: string) => {
    setCodigo(c);
    setQuem(ramo(c).publico === 'pj' ? 'pj' : 'pf');
    premio.mudar(String(produto(c).premio));
    tributo.mudar(String(r2(produto(c).premio * CHEIA)));
  };
  return (
    <>
      <h2>Confira a sua proposta de 2027</h2>
      <p>
        A federação dos corretores <a href="https://www.fenacor.org.br/Servicos/ArtigosDetalhes?Slug=faq-reforma-tributaria">já responde dúvidas</a> sobre propostas com 10,85% aplicados ao prêmio inteiro. A alíquota está na lei, mas a base legal é a margem. Digite os valores da proposta e veja se vale pedir explicação.
      </p>
      <Origem id="conferir" />
      <Guia id="conferir" />
      <div className="proposta">
        <form className="formulario" onSubmit={(e) => e.preventDefault()}>
          <div className="inteira"><CampoProduto rotulo="Ramo" dica="Está na proposta ou na apólice." valor={codigo} mudar={trocar} /></div>
          <CampoNumero rotulo="Prêmio sem tributos (R$)" dica="Linha prêmio líquido." campo={premio} min={1} />
          <CampoNumero rotulo="IBS e CBS cobrados (R$)" dica="Some as duas linhas da proposta." campo={tributo} />
          <CampoLista rotulo="Quem é o segurado" dica="Vale a mesma regra das outras abas." valor={quem} mudar={setQuem} opcoes={[['pf', 'Pessoa ou sem crédito'], ['pj', 'Empresa com crédito']]} />
          <CampoLista rotulo="Quando o prêmio é pago" dica="Data do pagamento, não da proposta." valor={periodo} mudar={setPeriodo} opcoes={PERIODOS} />
          <small className="inteira">{ramo(codigo).nome}: {produto(codigo).contexto}. Valores inventados. Nada do que você digita sai desta página.</small>
        </form>
        <div className="resposta" aria-live="polite"><Resposta codigo={codigo} premio={premio.valor} tributo={tributo.valor} credito={quem === 'pj'} periodo={periodo} /></div>
      </div>
    </>
  );
}
