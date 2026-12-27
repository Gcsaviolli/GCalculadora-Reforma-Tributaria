import corretores from '@regras/verticais/corretores.json';
import { Controle, Escolher } from '../../componentes/controles';
import { Icone } from '../../componentes/Icone';
import { Aviso, Bloco, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { CONTEUDO } from '../../comum/autonomo';
import { caminhoDe, NOMES_CAMINHO } from '../../comum/mes';
import { num, pct, plural, reais } from '../../comum/formato';
import { baixarCsv, copiar } from '../../comum/levar';
import { useMemoria } from '../../comum/memoria';
import type { Abrir } from '../../comum/rotas';
import { escolher as contratoDe, produtosDe } from '../../comum/vidas';
import { CAMINHOS } from '../../motor/autonomo';
import { r2 } from '../../motor/base';
import { calcularCorretor, calcularNota } from '../../motor/corretor';
import { aliquotaCorretagem, aliquotaFinanceira, seis } from '../../motor/regras';
import { inteiro, useMes } from './Hipoteses';

interface Linha {
  id: number;
  nome: string;
  comissao: string;
}
const doContrato = (id: string) => {
  const p = contratoDe(produtosDe('seguradora'), id);
  return { nome: p.nome, comissao: String(p.etapas.flatMap((e) => e.movimentos).find(([c]) => c === 'comissao')![1]) };
};
const INICIAIS: Linha[] = ['automovel', 'residencial', 'responsabilidade', 'viagem'].map((id, i) => ({ id: i, ...doContrato(id) }));
const { nota_fiscal: CODIGOS } = corretores.parametros;
const COLUNAS = [['iss', 'ISS'], ['base', 'Base'], ['cbs', 'CBS'], ['ibs', 'IBS'], ['total', 'Total da nota']] as const;

export function Nota({ abrir }: { abrir: Abrir }) {
  const { valores: m, mudar, mudou, voltar } = useMes('nota');
  const caminho = caminhoDe(m);
  const [linhas, setLinhas] = useMemoria<Linha[]>('extrato', INICIAIS);
  const [aberta, setAberta] = useMemoria<number>('nota-aberta', INICIAIS[0].id);
  const noDas = caminho === 'simples';
  // A receita do mês define a faixa do Simples: a fatia do ISS que sai da base e o crédito que a nota informa.
  const mes = calcularCorretor({ comissao: m.comissao, regime: caminho, ano: 2027, aliquota_iss: m.iss / 100 })!;
  const notaDe = (comissao: number) => calcularNota({ comissao, regime: caminho, modo: m.dentro ? 'dentro' : 'fora', iss_da_base: mes.iss_da_base, destaca: !noDas });
  const notas = linhas.map((l) => ({ ...l, digitado: Math.max(0, Number(l.comissao) || 0), nota: notaDe(Math.max(0, Number(l.comissao) || 0)) }));
  const atual = notas.find((n) => n.id === aberta) ?? notas[0];
  const soma = (k: (typeof COLUNAS)[number][0]) => r2(notas.reduce((s, n) => s + n.nota[k], 0));
  const ibs = aliquotaFinanceira(2027).ibs!;
  const cbs = seis(aliquotaCorretagem(2027) - ibs);
  const credito = r2((atual.nota.valor * mes.credito_cliente) / mes.valor);

  /** O valor de cada campo na nota aberta. Campo sem conta usa o texto do catálogo. */
  const valores: Record<string, string | undefined> = {
    Tomador: 'GCS Seguradora, com o CNPJ dela',
    Destinatário: `Segurado do contrato de ${atual.nome.toLowerCase()}, com CPF ou CNPJ`,
    'Item do serviço': `${CODIGOS.item_lc116}, corretagem de seguros`,
    NBS: CODIGOS.nbs,
    'Classificação tributária': noDas ? 'Informar o crédito, sem destacar tributo' : `${CODIGOS.classificacao_adotada}, serviços financeiros`,
    'Valor do serviço': reais(atual.nota.valor),
    ISS: noDas || caminho === 'hibrido' ? 'Pago no DAS' : `${reais(atual.nota.iss)}, alíquota de ${pct(m.iss / 100, m.iss % 1 ? 1 : 0)}`,
    'CBS e IBS': noDas ? `Nada a somar. Crédito informado: ${reais(credito)}` : `${reais(atual.nota.cbs)} de CBS (${pct(cbs, 2)}) e ${reais(atual.nota.ibs)} de IBS (${pct(ibs, 2)}), sobre ${reais(atual.nota.base)}`,
  };
  const editar = (id: number, parte: Partial<Linha>) => setLinhas(linhas.map((l) => (l.id === id ? { ...l, ...parte } : l)));
  const incluir = () => {
    const id = Math.max(-1, ...linhas.map((l) => l.id)) + 1;
    setLinhas([...linhas, { id, nome: `Negócio ${linhas.length + 1}`, comissao: '' }]);
  };
  const tirar = (id: number) => setLinhas(linhas.filter((l) => l.id !== id));
  const planilha = () => baixarCsv('notas-da-comissao', [['Negócio', 'Comissão digitada', 'Valor do serviço', ...COLUNAS.map(([, nome]) => nome)], ...notas.map((n) => [n.nome, n.digitado, n.nota.valor, ...COLUNAS.map(([k]) => n.nota[k])]), ['Soma', r2(notas.reduce((s, n) => s + n.digitado, 0)), r2(notas.reduce((s, n) => s + n.nota.valor, 0)), ...COLUNAS.map(([k]) => soma(k))]]);

  return (
    <Pagina titulo="A nota da comissão, campo por campo" guia="Cada negócio pede uma nota. A companhia compra o serviço e entra em Tomador. O segurado entra em Destinatário, porque pode ser ele quem recupera o tributo.">
      <div className="mesa da-nota">
        <Painel mudou={mudou} voltar={voltar} aoVivo={[['Comissão', reais(atual.digitado)], ['Total da nota', reais(atual.nota.total)]]}>
          <div><Escolher className="de-dois" titulo="Como recebe" valor={m.como} opcoes={CAMINHOS.map((c, i) => [i, NOMES_CAMINHO[c]] as const)} mudar={(como) => mudar({ como })} /></div>
          {!noDas && <div><Escolher titulo="A companhia" valor={m.dentro} opcoes={[[0, 'Soma o tributo'], [1, 'Mantém o total']]} mudar={(dentro) => mudar({ dentro })} /></div>}
          {(caminho === 'pf' || caminho === 'presumido') && <div><Controle rotulo="ISS da cidade" valor={m.iss} min={2} max={5} passo={0.5} formato={(v) => pct(v / 100, 1)} mudar={(iss) => mudar({ iss })} dica={<Ir para="geral/iss" abrir={abrir}>Procurar a alíquota da cidade</Ir>} /></div>}
          {(noDas || caminho === 'hibrido') && <div><Controle rotulo="Comissão do mês" valor={m.comissao} min={500} max={60_000} passo={500} formato={inteiro} mudar={(comissao) => mudar({ comissao })} dica="A soma de todas as companhias. Ela define a faixa do Simples." /></div>}
        </Painel>
        <Bloco titulo="O extrato do mês" intro="Troque pelos negócios do extrato. Toque em Ver a nota para abrir os campos de cada um." acoes={<button type="button" className="botao leve" onClick={planilha}><Icone nome="baixar" />Baixar as notas</button>}>
          <ul className="extrato">
            {notas.map((n) => (
              <li key={n.id} className={n.id === atual.id ? 'aberta' : undefined}>
                <input aria-label="Negócio" value={n.nome} onChange={(e) => editar(n.id, { nome: e.target.value })} />
                <span className="com-unidade"><span aria-hidden="true">R$</span><input type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Comissão de ${n.nome}, em reais`} value={n.comissao} onChange={(e) => editar(n.id, { comissao: e.target.value })} /></span>
                <span className="total"><small>Total da nota</small>{num(n.nota.total, 2)}</span>
                <button type="button" className="elo" aria-pressed={n.id === atual.id} onClick={() => setAberta(n.id)}>Ver a nota</button>
                {notas.length > 1 && <button type="button" className="icone" aria-label={`Tirar ${n.nome}`} onClick={() => tirar(n.id)}><Icone nome="fechar" /></button>}
              </li>
            ))}
          </ul>
          <div className="soma-do-extrato">
            <button type="button" className="botao leve" onClick={incluir}>Incluir negócio</button>
            <p>{plural(notas.length, 'nota', 'notas')}, total de <b>{reais(soma('total'))}</b>{noDas ? '' : <>, com <b>{reais(r2(soma('cbs') + soma('ibs')))}</b> de CBS e IBS</>}.</p>
          </div>
        </Bloco>
        <Bloco titulo={`A nota: ${atual.nome}`} acoes={<button type="button" className="botao leve" onClick={() => copiar(CONTEUDO.nota.map((c) => `${c.campo}: ${valores[c.campo] ?? c.por}`).join('\n'), 'Campos copiados')}><Icone nome="copiar" />Copiar os campos</button>}>
          <dl className="folha-da-nota">
            {CONTEUDO.nota.map((c) => (
              <div key={c.campo}>
                <dt>{c.campo}</dt>
                <dd><b>{valores[c.campo] ?? c.por}</b><small>{c.por_que}<BaseLegal regras={c.regras} /></small></dd>
              </div>
            ))}
            <div className="total"><dt>Total da nota</dt><dd><b>{reais(atual.nota.total)}</b></dd></div>
          </dl>
          <Regras regras={['documento-da-comissao', 'arredondamento', 'estorno-de-comissao']} />
        </Bloco>
        {!noDas && (
          <Aviso titulo="Duas fontes oficiais, dois códigos">
            <p>A tabela do <a href="https://github.com/ReceitaFederal/calculadora-rtc-regime-regular" target="_blank" rel="noreferrer">código aberto da Receita</a> liga a corretagem ao código {CODIGOS.classificacao_base_receita}, da alíquota geral de 10,5%. O <a href="https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc/anexo_viii-tabela-correlacao-v01-02-00-20261026.xlsx/@@download/file" target="_blank" rel="noreferrer">Anexo VIII da nota nacional</a> indica {CODIGOS.classificacao_adotada}, serviços financeiros.</p>
            <p>A página usa {CODIGOS.classificacao_adotada}, porque a lei põe a corretagem entre os serviços financeiros. Se o sistema trouxer o outro código, a nota sai com tributo a mais.</p>
          </Aviso>
        )}
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/cliente/companhia', nome: 'Falar com a companhia', texto: 'Pedir o CPF ou CNPJ do segurado no extrato e combinar o tributo.' },
          { para: 'geral/credito', texto: 'Quem recupera o tributo da corretagem.' },
          { para: 'colaborador/corretora/emissao', nome: 'Emissão em equipe', texto: 'A rotina de notas de uma corretora com funcionários.' },
        ]}
      />
    </Pagina>
  );
}
